import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    const { username, email, password } = await request.json();

    // Validar campos requeridos
    if (!username || !password) {
      return NextResponse.json(
        { error: 'Usuario y contraseña son requeridos' },
        { status: 400 }
      );
    }

    // Verificar si el usuario ya existe
    const existingUser = await db.user.findFirst({
      where: {
        OR: [
          { username },
          ...(email ? [{ email }] : [])
        ]
      }
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'El usuario o email ya existe' },
        { status: 400 }
      );
    }

    // Hashear la contraseña
    const hashedPassword = await bcrypt.hash(password, 12);

    // Crear el usuario
    const user = await db.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        level: 1,
        experience: 0,
        totalXP: 0,
        wins: 0,
        draws: 0,
        losses: 0
      },
      select: {
        id: true,
        username: true,
        email: true,
        level: true,
        experience: true,
        totalXP: true,
        wins: true,
        draws: true,
        losses: true,
        createdAt: true
      }
    });

    return NextResponse.json({
      message: 'Usuario creado exitosamente',
      user
    });

  } catch (error) {
    console.error('Error en registro:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}