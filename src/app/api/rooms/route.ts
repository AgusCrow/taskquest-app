import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';

function generateRoomCode(): string {
  return randomBytes(3).toString('hex').toUpperCase();
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const { name, maxPlayers, isPrivate } = await request.json();

    // Validar campos requeridos
    if (!name) {
      return NextResponse.json(
        { error: 'El nombre de la sala es requerido' },
        { status: 400 }
      );
    }

    if (!maxPlayers || maxPlayers < 1 || maxPlayers > 5) {
      return NextResponse.json(
        { error: 'El número máximo de jugadores debe estar entre 1 y 5' },
        { status: 400 }
      );
    }

    // Generar código único para la sala
    let roomCode: string;
    let existingRoom = null;
    
    do {
      roomCode = generateRoomCode();
      existingRoom = await db.room.findUnique({
        where: { code: roomCode }
      });
    } while (existingRoom);

    // Crear la sala
    const room = await db.room.create({
      data: {
        name,
        code: roomCode,
        maxPlayers,
        isPrivate: isPrivate || false,
        creatorId: session.user.id
      },
      select: {
        id: true,
        name: true,
        code: true,
        maxPlayers: true,
        isPrivate: true,
        creatorId: true,
        createdAt: true
      }
    });

    // Agregar al creador como miembro de la sala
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
      message: 'Sala creada exitosamente',
      room
    });

  } catch (error) {
    console.error('Error creando sala:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');

    if (code) {
      // Buscar sala por código
      const room = await db.room.findUnique({
        where: { code },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  level: true,
                  experience: true,
                  totalXP: true
                }
              }
            }
          },
          creator: {
            select: {
              id: true,
              username: true
            }
          },
          _count: {
            select: {
              members: true
            }
          }
        }
      });

      if (!room) {
        return NextResponse.json(
          { error: 'Sala no encontrada' },
          { status: 404 }
        );
      }

      return NextResponse.json({ room });
    } else {
      // Obtener salas del usuario
      const userRooms = await db.roomMember.findMany({
        where: { userId: session.user.id },
        include: {
          room: {
            include: {
              creator: {
                select: {
                  id: true,
                  username: true
                }
              },
              _count: {
                select: {
                  members: true
                }
              }
            }
          }
        }
      });

      const rooms = userRooms.map(ur => ur.room);
      return NextResponse.json({ rooms });
    }

  } catch (error) {
    console.error('Error obteniendo salas:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}