import { Server } from 'socket.io';
import { db } from '@/lib/db';

interface PlayerStateUpdate {
  playerId: string;
  updates: {
    activity?: string;
    mood?: string;
    socialBattery?: number;
    isOnline?: boolean;
  };
}

interface TaskUpdate {
  taskId: string;
  updates: {
    isCompleted?: boolean;
    title?: string;
    description?: string;
  };
}

export const setupSocket = (io: Server) => {
  // Mapa para跟踪 los jugadores en cada sala
  const roomPlayers = new Map<string, Set<string>>();
  
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Unirse a una sala
    socket.on('join-room', async ({ roomId, userId }) => {
      try {
        // Verificar que el usuario es miembro de la sala
        const roomMember = await db.roomMember.findUnique({
          where: {
            userId_roomId: {
              userId,
              roomId
            }
          }
        });

        if (!roomMember) {
          socket.emit('error', { message: 'No eres miembro de esta sala' });
          return;
        }

        // Unirse a la sala de Socket.IO
        socket.join(roomId);
        
        // Agregar al mapa de jugadores
        if (!roomPlayers.has(roomId)) {
          roomPlayers.set(roomId, new Set());
        }
        roomPlayers.get(roomId)?.add(userId);

        // Actualizar estado del jugador como online
        await db.playerState.update({
          where: {
            userId_roomId: {
              userId,
              roomId
            }
          },
          data: {
            isOnline: true,
            lastSeen: new Date()
          }
        });

        // Notificar a otros jugadores
        socket.to(roomId).emit('player-joined', {
          playerId: userId,
          message: 'Un jugador se ha unido a la sala'
        });

        // Enviar lista de jugadores actuales
        const players = await db.playerState.findMany({
          where: { roomId, isOnline: true },
          include: {
            user: {
              select: {
                id: true,
                username: true,
                level: true,
                experience: true,
                totalXP: true
              }
            }
          }
        });

        socket.emit('room-players', { players });

        console.log(`User ${userId} joined room ${roomId}`);
      } catch (error) {
        console.error('Error joining room:', error);
        socket.emit('error', { message: 'Error al unirse a la sala' });
      }
    });

    // Actualizar estado del jugador
    socket.on('player-state-update', async (data: PlayerStateUpdate) => {
      try {
        const { playerId, updates } = data;
        
        // Encontrar la sala del jugador
        const playerState = await db.playerState.findFirst({
          where: { userId: playerId },
          select: { roomId: true }
        });

        if (!playerState) {
          socket.emit('error', { message: 'Jugador no encontrado' });
          return;
        }

        const roomId = playerState.roomId;

        // Actualizar en la base de datos
        await db.playerState.updateMany({
          where: { userId: playerId, roomId },
          data: {
            ...updates,
            lastSeen: new Date()
          }
        });

        // Notificar a todos en la sala
        io.to(roomId).emit('player-updated', {
          playerId,
          updates,
          timestamp: new Date().toISOString()
        });

        console.log(`Player ${playerId} updated state in room ${roomId}`, updates);
      } catch (error) {
        console.error('Error updating player state:', error);
        socket.emit('error', { message: 'Error actualizando estado' });
      }
    });

    // Crear tarea
    socket.on('task-created', async (data: { taskId: string; task: any }) => {
      try {
        const { taskId, task } = data;
        
        // Encontrar la sala (asumiendo que la tarea tiene roomId)
        const taskAssignment = await db.taskAssignment.findUnique({
          where: { taskId },
          select: { roomId: true }
        });

        if (!taskAssignment) {
          socket.emit('error', { message: 'Tarea no encontrada' });
          return;
        }

        const roomId = taskAssignment.roomId;

        // Notificar a todos en la sala
        io.to(roomId).emit('task-created', {
          taskId,
          task,
          timestamp: new Date().toISOString()
        });

        console.log(`Task ${taskId} created in room ${roomId}`);
      } catch (error) {
        console.error('Error creating task:', error);
        socket.emit('error', { message: 'Error creando tarea' });
      }
    });

    // Completar tarea
    socket.on('task-completed', async (data: { taskId: string }) => {
      try {
        const { taskId } = data;
        
        // Encontrar la sala y el usuario
        const taskAssignment = await db.taskAssignment.findUnique({
          where: { taskId },
          include: {
            user: true,
            task: true
          }
        });

        if (!taskAssignment) {
          socket.emit('error', { message: 'Tarea no encontrada' });
          return;
        }

        const roomId = taskAssignment.roomId;
        const userId = taskAssignment.userId;
        const xpReward = taskAssignment.task.xpReward;

        // Notificar a todos en la sala
        io.to(roomId).emit('task-completed', {
          taskId,
          userId,
          xpReward,
          timestamp: new Date().toISOString()
        });

        console.log(`Task ${taskId} completed by user ${userId} in room ${roomId}`);
      } catch (error) {
        console.error('Error completing task:', error);
        socket.emit('error', { message: 'Error completando tarea' });
      }
    });

    // Manejar desconexión
    socket.on('disconnect', async () => {
      console.log('Client disconnected:', socket.id);
      
      // Encontrar y marcar como offline al jugador
      // Esto es simplificado - en una implementación real, necesitarías 
      // rastrear qué usuario estaba conectado a este socket
      try {
        // Actualizar todos los estados del jugador como offline
        await db.playerState.updateMany({
          where: { isOnline: true },
          data: {
            isOnline: false,
            lastSeen: new Date()
          }
        });
      } catch (error) {
        console.error('Error updating player offline status:', error);
      }
    });

    // Enviar mensaje de bienvenida
    socket.emit('connected', {
      message: 'Conectado a TaskQuest',
      timestamp: new Date().toISOString()
    });
  });
};