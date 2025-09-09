import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const roomCode = params.code;

    // Buscar la sala por código
    const room = await db.room.findUnique({
      where: { code: roomCode.toUpperCase() },
      include: {
        creator: {
          select: { id: true, username: true }
        },
        members: {
          include: {
            user: {
              select: { id: true, username: true }
            }
          }
        },
        _count: {
          select: { members: true }
        }
      }
    });

    if (!room) {
      return NextResponse.json({ error: 'Sala no encontrada' }, { status: 404 });
    }

    // Verificar si el usuario es miembro de la sala
    const isMember = room.members.some(member => member.userId === session.user.id) || 
                    room.creatorId === session.user.id;

    if (!isMember) {
      return NextResponse.json({ error: 'No eres miembro de esta sala' }, { status: 403 });
    }

    return NextResponse.json({ room });
  } catch (error) {
    console.error('Error obteniendo sala:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const roomCode = params.code;
    const { name, maxPlayers, isPrivate } = await request.json();

    // Buscar la sala por código
    const room = await db.room.findUnique({
      where: { code: roomCode.toUpperCase() }
    });

    if (!room) {
      return NextResponse.json({ error: 'Sala no encontrada' }, { status: 404 });
    }

    // Solo el creador puede modificar la sala
    if (room.creatorId !== session.user.id) {
      return NextResponse.json({ error: 'No tienes permiso para modificar esta sala' }, { status: 403 });
    }

    // Validar maxPlayers
    if (maxPlayers && (maxPlayers < 2 || maxPlayers > 5)) {
      return NextResponse.json({ error: 'El máximo de jugadores debe estar entre 2 y 5' }, { status: 400 });
    }

    // Actualizar la sala
    const updatedRoom = await db.room.update({
      where: { code: roomCode.toUpperCase() },
      data: {
        ...(name && { name }),
        ...(maxPlayers && { maxPlayers: parseInt(maxPlayers) }),
        ...(isPrivate !== undefined && { isPrivate: Boolean(isPrivate) })
      },
      include: {
        creator: {
          select: { id: true, username: true }
        },
        members: {
          include: {
            user: {
              select: { id: true, username: true }
            }
          }
        },
        _count: {
          select: { members: true }
        }
      }
    });

    return NextResponse.json({ 
      message: 'Sala actualizada exitosamente',
      room: updatedRoom 
    });
  } catch (error) {
    console.error('Error actualizando sala:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const roomCode = params.code;

    // Buscar la sala por código
    const room = await db.room.findUnique({
      where: { code: roomCode.toUpperCase() }
    });

    if (!room) {
      return NextResponse.json({ error: 'Sala no encontrada' }, { status: 404 });
    }

    // Solo el creador puede eliminar la sala
    if (room.creatorId !== session.user.id) {
      return NextResponse.json({ error: 'No tienes permiso para eliminar esta sala' }, { status: 403 });
    }

    // Eliminar miembros de la sala
    await db.roomMember.deleteMany({
      where: { roomId: room.id }
    });

    // Eliminar asignaciones de tareas de la sala
    await db.taskAssignment.deleteMany({
      where: { roomId: room.id }
    });

    // Eliminar la sala
    await db.room.delete({
      where: { code: roomCode.toUpperCase() }
    });

    return NextResponse.json({ 
      message: 'Sala eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error eliminando sala:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}