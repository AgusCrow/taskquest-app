import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

// GET /api/tasks - Obtener tareas del usuario
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // Obtener tareas asignadas al usuario
    const tasks = await db.taskAssignment.findMany({
      where: { userId: session.user.id },
      include: {
        task: true,
        room: {
          select: { id: true, name: true, code: true }
        }
      },
      orderBy: { assignedAt: 'desc' }
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('Error obteniendo tareas:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

// POST /api/tasks - Crear nueva tarea
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { title, description, difficulty, category, isPublic, roomId } = await request.json();

    if (!title || !difficulty) {
      return NextResponse.json({ error: 'Título y dificultad son requeridos' }, { status: 400 });
    }

    // Calcular recompensa de XP basada en la dificultad
    const xpReward = difficulty * 10;

    // Crear la tarea
    const task = await db.task.create({
      data: {
        title,
        description,
        difficulty: parseInt(difficulty),
        category,
        isPublic: Boolean(isPublic),
        xpReward
      }
    });

    // Si se especifica una sala, asignar la tarea al usuario en esa sala
    if (roomId) {
      await db.taskAssignment.create({
        data: {
          taskId: task.id,
          userId: session.user.id,
          roomId
        }
      });
    }

    return NextResponse.json({ 
      message: 'Tarea creada exitosamente',
      task 
    });
  } catch (error) {
    console.error('Error creando tarea:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}