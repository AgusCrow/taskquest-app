import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

// GET /api/rooms - Obtener salas del usuario
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener salas donde el usuario es miembro
    const rooms = await db.room.findMany({
      where: {
        OR: [
          { creatorId: session.user.id },
          { members: { some: { userId: session.user.id } } }
        ]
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
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ rooms });
  } catch (error) {
    console.error('Error obteniendo salas:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

// POST /api/rooms - Crear nueva sala
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { name, maxPlayers, isPrivate } = await request.json();

    if (!name || !maxPlayers) {
      return NextResponse.json({ error: 'Nombre y máximo de jugadores son requeridos' }, { status: 400 });
    }

    if (maxPlayers < 2 || maxPlayers > 5) {
      return NextResponse.json({ error: 'El máximo de jugadores debe estar entre 2 y 5' }, { status: 400 });
    }

    // Generar código único para la sala
    const generateRoomCode = () => {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return code;
    };

    let roomCode = generateRoomCode();
    
    // Asegurar que el código sea único
    while (await db.room.findUnique({ where: { code: roomCode } })) {
      roomCode = generateRoomCode();
    }

    // Crear la sala
    const room = await db.room.create({
      data: {
        name,
        code: roomCode,
        maxPlayers: parseInt(maxPlayers),
        isPrivate: Boolean(isPrivate),
        creatorId: session.user.id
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

    // Añadir al creador como miembro de la sala
    await db.roomMember.create({
      data: {
        userId: session.user.id,
        roomId: room.id
      }
    });

    return NextResponse.json({ 
      message: 'Sala creada exitosamente',
      room 
    });
  } catch (error) {
    console.error('Error creando sala:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}