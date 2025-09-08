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