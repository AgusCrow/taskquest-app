import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get('roomId');
    const limit = parseInt(searchParams.get('limit') || '10');

    let players;

    if (roomId) {
      // Obtener ranking de una sala específica
      players = await db.roomMember.findMany({
        where: { roomId },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              level: true,
              experience: true,
              totalXP: true,
              wins: true,
              draws: true,
              losses: true,
              createdAt: true
            }
          }
        }
      });

      // Calcular estadísticas adicionales para cada jugador en la sala
      const playersWithStats = await Promise.all(
        players.map(async (member) => {
          const completedTasks = await db.taskAssignment.count({
            where: {
              userId: member.userId,
              roomId,
              isCompleted: true
            }
          });

          const totalTasks = await db.taskAssignment.count({
            where: {
              userId: member.userId,
              roomId
            }
          });

          const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

          return {
            ...member.user,
            completedTasks,
            totalTasks,
            completionRate: Math.round(completionRate),
            joinDate: member.joinedAt
          };
        })
      );

      // Ordenar por XP total
      playersWithStats.sort((a, b) => b.totalXP - a.totalXP);

      return NextResponse.json({
        leaderboard: playersWithStats.slice(0, limit),
        type: 'room'
      });
    } else {
      // Obtener ranking global
      players = await db.user.findMany({
        select: {
          id: true,
          username: true,
          level: true,
          experience: true,
          totalXP: true,
          wins: true,
          draws: true,
          losses: true,
          createdAt: true
        },
        orderBy: {
          totalXP: 'desc'
        },
        take: limit
      });

      // Calcular estadísticas adicionales
      const playersWithStats = await Promise.all(
        players.map(async (player) => {
          const completedTasks = await db.taskAssignment.count({
            where: {
              userId: player.id,
              isCompleted: true
            }
          });

          const totalRooms = await db.roomMember.count({
            where: {
              userId: player.id
            }
          });

          const winRate = player.wins + player.draws + player.losses > 0 
            ? Math.round((player.wins / (player.wins + player.draws + player.losses)) * 100)
            : 0;

          return {
            ...player,
            completedTasks,
            totalRooms,
            winRate
          };
        })
      );

      return NextResponse.json({
        leaderboard: playersWithStats,
        type: 'global'
      });
    }

  } catch (error) {
    console.error('Error obteniendo leaderboard:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}