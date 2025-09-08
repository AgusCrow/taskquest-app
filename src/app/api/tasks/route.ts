import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/config';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const { title, description, difficulty, xpReward, category, roomId, isPublic } = await request.json();

    // Validar campos requeridos
    if (!title) {
      return NextResponse.json(
        { error: 'El título es requerido' },
        { status: 400 }
      );
    }

    // Si se proporciona roomId, verificar que el usuario sea miembro de la sala
    if (roomId) {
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
    }

    // Crear la tarea
    const task = await db.task.create({
      data: {
        title,
        description,
        difficulty: difficulty || 1,
        xpReward: xpReward || 10,
        category: category || 'personal',
        isPublic: isPublic !== false,
        isCompleted: false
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
        createdAt: true
      }
    });

    // Si se proporcionó roomId, asignar la tarea a la sala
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
    const roomId = searchParams.get('roomId');
    const userId = searchParams.get('userId') || session.user.id;

    // Construir la consulta base
    let whereClause: any = {};
    
    if (roomId) {
      // Obtener tareas de una sala específica
      const taskAssignments = await db.taskAssignment.findMany({
        where: { roomId },
        include: {
          task: true
        }
      });
      
      const tasks = taskAssignments.map(ta => ta.task);
      return NextResponse.json({ tasks });
    } else if (userId) {
      // Obtener tareas personales del usuario
      const taskAssignments = await db.taskAssignment.findMany({
        where: { userId },
        include: {
          task: true
        }
      });
      
      const tasks = taskAssignments.map(ta => ta.task);
      return NextResponse.json({ tasks });
    } else {
      // Obtener tareas públicas
      whereClause.isPublic = true;
    }

    const tasks = await db.task.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        description: true,
        difficulty: true,
        xpReward: true,
        category: true,
        isPublic: true,
        isCompleted: true,
        createdAt: true
      }
    });

    return NextResponse.json({ tasks });

  } catch (error) {
    console.error('Error obteniendo tareas:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}