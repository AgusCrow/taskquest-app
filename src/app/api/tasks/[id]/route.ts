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

    const { isCompleted } = await request.json();
    const taskId = params.id;

    // Verificar que la tarea existe y el usuario tiene acceso
    const taskAssignment = await db.taskAssignment.findFirst({
      where: {
        taskId,
        userId: session.user.id
      }
    });

    if (!taskAssignment) {
      return NextResponse.json(
        { error: 'No tienes acceso a esta tarea' },
        { status: 403 }
      );
    }

    // Actualizar la tarea
    const updatedTask = await db.task.update({
      where: { id: taskId },
      data: {
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
        completedBy: isCompleted ? session.user.id : null
      },
      select: {
        id: true,
        title: true,
        description: true,
        difficulty: true,
        xpReward: true,
        category: true,
        isPublic: true,
        isCompleted: true,
        completedAt: true,
        createdAt: true
      }
    });

    // Si la tarea se completó, actualizar la experiencia del usuario
    if (isCompleted) {
      const user = await db.user.findUnique({
        where: { id: session.user.id }
      });

      if (user) {
        const newExperience = user.experience + updatedTask.xpReward;
        const newTotalXP = user.totalXP + updatedTask.xpReward;
        
        // Calcular nuevo nivel (cada nivel requiere 100 * nivel de experiencia)
        let newLevel = user.level;
        const requiredXPForNextLevel = newLevel * 100;
        
        if (newExperience >= requiredXPForNextLevel) {
          newLevel++;
        }

        await db.user.update({
          where: { id: session.user.id },
          data: {
            experience: newExperience % requiredXPForNextLevel,
            totalXP: newTotalXP,
            level: newLevel
          }
        });
      }
    }

    return NextResponse.json({
      message: 'Tarea actualizada exitosamente',
      task: updatedTask
    });

  } catch (error) {
    console.error('Error actualizando tarea:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    const taskId = params.id;

    // Verificar que la tarea existe y el usuario tiene acceso
    const taskAssignment = await db.taskAssignment.findFirst({
      where: {
        taskId,
        userId: session.user.id
      }
    });

    if (!taskAssignment) {
      return NextResponse.json(
        { error: 'No tienes acceso a esta tarea' },
        { status: 403 }
      );
    }

    // Eliminar la asignación y la tarea
    await db.taskAssignment.delete({
      where: { id: taskAssignment.id }
    });

    await db.task.delete({
      where: { id: taskId }
    });

    return NextResponse.json({
      message: 'Tarea eliminada exitosamente'
    });

  } catch (error) {
    console.error('Error eliminando tarea:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}