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
    const { userId, roomId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: 'ID de usuario es requerido' }, { status: 400 });
    }

    // Verificar que la tarea existe
    const task = await db.task.findUnique({
      where: { id: taskId }
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 });
    }

    // Verificar si ya existe una asignación
    const existingAssignment = await db.taskAssignment.findUnique({
      where: {
        taskId_userId: {
          taskId,
          userId
        }
      }
    });

    if (existingAssignment) {
      return NextResponse.json({ error: 'La tarea ya está asignada a este usuario' }, { status: 400 });
    }

    // Crear la asignación
    const assignment = await db.taskAssignment.create({
      data: {
        taskId,
        userId,
        roomId: roomId || null
      },
      include: {
        task: true,
        user: {
          select: {
            id: true,
            username: true
          }
        }
      }
    });

    return NextResponse.json({ 
      message: 'Tarea asignada exitosamente',
      assignment 
    });
  } catch (error) {
    console.error('Error asignando tarea:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}