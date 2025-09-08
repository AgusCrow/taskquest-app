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

    // Buscar la sala para verificar que existe y el usuario es miembro
    const room = await db.room.findUnique({
      where: { code: roomCode.toUpperCase() },
      include: {
        members: {
          where: { userId: session.user.id }
        }
      }
    });

    if (!room) {
      return NextResponse.json({ error: 'Sala no encontrada' }, { status: 404 });
    }

    // Verificar si el usuario es miembro de la sala
    const isMember = room.members.length > 0 || room.creatorId === session.user.id;

    if (!isMember) {
      return NextResponse.json({ error: 'No eres miembro de esta sala' }, { status: 403 });
    }

    // Obtener estados de los jugadores en la sala
    const players = await db.playerState.findMany({
      where: { roomId: room.id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            level: true,
            experience: true,
            totalXP: true,
            wins: true,
            draws: true,
            losses: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    return NextResponse.json({ players });
  } catch (error) {
    console.error('Error obteniendo jugadores:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}