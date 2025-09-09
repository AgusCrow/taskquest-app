import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { code: string; memberId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const roomCode = params.code;
    const memberId = params.memberId;

    // Buscar la sala por código
    const room = await db.room.findUnique({
      where: { code: roomCode.toUpperCase() }
    });

    if (!room) {
      return NextResponse.json({ error: 'Sala no encontrada' }, { status: 404 });
    }

    // Buscar el miembro
    const member = await db.roomMember.findUnique({
      where: { id: memberId },
      include: {
        user: true
      }
    });

    if (!member) {
      return NextResponse.json({ error: 'Miembro no encontrado' }, { status: 404 });
    }

    // Verificar que el miembro pertenece a la sala
    if (member.roomId !== room.id) {
      return NextResponse.json({ error: 'El miembro no pertenece a esta sala' }, { status: 400 });
    }

    // Solo el creador puede eliminar miembros, o el usuario puede abandonar la sala
    const isCreator = room.creatorId === session.user.id;
    const isSelf = member.userId === session.user.id;

    if (!isCreator && !isSelf) {
      return NextResponse.json({ error: 'No tienes permiso para realizar esta acción' }, { status: 403 });
    }

    // El creador no puede eliminarse a sí mismo
    if (isCreator && isSelf) {
      return NextResponse.json({ error: 'El creador no puede abandonar la sala. Elimina la sala o transfiere la propiedad.' }, { status: 400 });
    }

    // Eliminar asignaciones de tareas del miembro en esta sala
    await db.taskAssignment.deleteMany({
      where: {
        userId: member.userId,
        roomId: room.id
      }
    });

    // Eliminar el estado del jugador en la sala
    await db.playerState.deleteMany({
      where: {
        userId: member.userId,
        roomId: room.id
      }
    });

    // Eliminar al miembro de la sala
    await db.roomMember.delete({
      where: { id: memberId }
    });

    return NextResponse.json({ 
      message: isSelf ? 'Has abandonado la sala exitosamente' : 'Miembro eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error eliminando miembro:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}