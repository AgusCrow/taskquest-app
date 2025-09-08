import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const { activity, mood, socialBattery } = await request.json();
    const roomId = params.id;

    // Verificar que el usuario es miembro de la sala
    const roomMember = await db.roomMember.findUnique({
      where: {
        userId_roomId: {
          userId: session.user.id,
          roomId
        }
      }
    });

    if (!roomMember) {
      return NextResponse.json(
        { error: 'No eres miembro de esta sala' },
        { status: 403 }
      );
    }

    // Actualizar el estado del jugador
    const updatedPlayerState = await db.playerState.update({
      where: {
        userId_roomId: {
          userId: session.user.id,
          roomId
        }
      },
      data: {
        ...(activity !== undefined && { activity }),
        ...(mood && { mood }),
        ...(socialBattery !== undefined && { socialBattery }),
        lastSeen: new Date()
      },
      select: {
        id: true,
        activity: true,
        mood: true,
        socialBattery: true,
        lastSeen: true
      }
    });

    return NextResponse.json({
      message: 'Estado actualizado exitosamente',
      playerState: updatedPlayerState
    });

  } catch (error) {
    console.error('Error actualizando estado del jugador:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}