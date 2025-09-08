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

    // Obtener tareas de la sala
    const tasks = await db.task.findMany({
      where: { 
        OR: [
          { isPublic: true },
          { assignments: { some: { userId: session.user.id } } }
        ]
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('Error obteniendo tareas:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const roomCode = params.code;
    const { title, description, difficulty, category, isPublic } = await request.json();

    if (!title || !difficulty) {
      return NextResponse.json({ error: 'Título y dificultad son requeridos' }, { status: 400 });
    }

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

    return NextResponse.json({ 
      message: 'Tarea creada exitosamente',
      task 
    });
  } catch (error) {
    console.error('Error creando tarea:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}