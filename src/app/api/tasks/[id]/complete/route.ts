import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const taskId = params.id;

    // Buscar la asignación de la tarea
    const assignment = await db.taskAssignment.findFirst({
      where: {
        taskId,
        userId: session.user.id,
        isCompleted: false
      },
      include: {
        task: true
      }
    });

    if (!assignment) {
      return NextResponse.json({ error: 'Tarea no encontrada o ya completada' }, { status: 404 });
    }

    // Calcular experiencia ganada
    const xpGained = assignment.task.xpReward;
    
    // Actualizar el estado del usuario
    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: {
        experience: {
          increment: xpGained
        },
        totalXP: {
          increment: xpGained
        }
      }
    });

    // Verificar si el usuario subió de nivel
    const newLevel = Math.floor(updatedUser.experience / 100) + 1;
    if (newLevel > updatedUser.level) {
      await db.user.update({
        where: { id: session.user.id },
        data: { level: newLevel }
      });
    }

    // Marcar la tarea como completada
    await db.taskAssignment.update({
      where: { id: assignment.id },
      data: {
        isCompleted: true,
        completedAt: new Date()
      }
    });

    // Marcar la tarea como completada en general
    await db.task.update({
      where: { id: taskId },
      data: {
        isCompleted: true,
        completedAt: new Date(),
        completedBy: session.user.id
      }
    });

    return NextResponse.json({ 
      message: 'Tarea completada exitosamente',
      xpGained,
      newLevel: Math.floor(updatedUser.experience / 100) + 1,
      user: {
        level: newLevel > updatedUser.level ? newLevel : updatedUser.level,
        experience: updatedUser.experience + xpGained,
        totalXP: updatedUser.totalXP + xpGained
      }
    });
  } catch (error) {
    console.error('Error completando tarea:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}