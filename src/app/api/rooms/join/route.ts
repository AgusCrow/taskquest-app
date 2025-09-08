import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { code } = await request.json();

    if (!code) {
      return NextResponse.json({ error: 'Código de sala es requerido' }, { status: 400 });
    }

    // Buscar la sala por código
    const room = await db.room.findUnique({
      where: { code: code.toUpperCase() },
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

    // Verificar si la sala está llena
    if (room._count.members >= room.maxPlayers) {
      return NextResponse.json({ error: 'La sala está llena' }, { status: 400 });
    }

    // Verificar si el usuario ya es miembro
    const existingMember = await db.roomMember.findUnique({
      where: {
        userId_roomId: {
          userId: session.user.id,
          roomId: room.id
        }
      }
    });

    if (existingMember) {
      return NextResponse.json({ error: 'Ya eres miembro de esta sala' }, { status: 400 });
    }

    // Añadir usuario como miembro
    await db.roomMember.create({
      data: {
        userId: session.user.id,
        roomId: room.id
      }
    });

    // Crear estado del jugador en la sala
    await db.playerState.create({
      data: {
        userId: session.user.id,
        roomId: room.id,
        mood: 'neutral',
        socialBattery: 100,
        isOnline: true
      }
    });

    return NextResponse.json({ 
      message: 'Te has unido a la sala exitosamente',
      room 
    });
  } catch (error) {
    console.error('Error uniéndose a sala:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}