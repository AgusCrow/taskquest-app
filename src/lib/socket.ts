import { Server } from 'socket.io';
import { db } from '@/lib/db';

interface PlayerStateUpdate {
  playerId: string;
  updates: {
    activity?: string;
    mood?: string;
    socialBattery?: number;
    isOnline?: boolean;
    currentTaskId?: string;
  };
}

interface TaskEvent {
  taskId: string;
  task?: any;
  userId?: string;
  xpReward?: number;
  newLevel?: number;
}

interface RoomEvent {
  roomId: string;
  userId: string;
  player?: any;
}

export const setupSocket = (io: Server) => {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    // Handle joining a room
    socket.on('join-room', async (data: { roomId: string; userId: string }) => {
      try {
        const { roomId, userId } = data;
        
        // Join the socket room
        socket.join(`room-${roomId}`);
        
        // Update player online status
        await db.playerState.updateMany({
          where: { userId, roomId },
          data: { isOnline: true, lastSeen: new Date() }
        });
        
        // Get updated player data
        const playerState = await db.playerState.findFirst({
          where: { userId, roomId },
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
                losses: true
              }
            }
          }
        });
        
        // Notify other players in the room
        socket.to(`room-${roomId}`).emit('player-joined', {
          playerId: userId,
          player: playerState
        });
        
        // Send current room state to the joining player
        const roomPlayers = await db.playerState.findMany({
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
                losses: true
              }
            }
          }
        });
        
        socket.emit('room-players', { players: roomPlayers });
        
        console.log(`User ${userId} joined room ${roomId}`);
      } catch (error) {
        console.error('Error joining room:', error);
        socket.emit('error', { message: 'Error joining room' });
      }
    });
    
    // Handle player state updates
    socket.on('player-state-update', async (data: PlayerStateUpdate) => {
      try {
        const { playerId, updates } = data;
        
        // Find the player state to get the room ID
        const playerState = await db.playerState.findFirst({
          where: { userId: playerId }
        });
        
        if (!playerState) {
          socket.emit('error', { message: 'Player not found' });
          return;
        }
        
        // Update player state in database
        const updatedState = await db.playerState.update({
          where: { id: playerState.id },
          data: { ...updates, lastSeen: new Date() },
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
                losses: true
              }
            }
          }
        });
        
        // Broadcast update to all players in the room
        io.to(`room-${playerState.roomId}`).emit('player-updated', {
          playerId,
          updates,
          player: updatedState
        });
        
        console.log(`Player ${playerId} updated state in room ${playerState.roomId}`);
      } catch (error) {
        console.error('Error updating player state:', error);
        socket.emit('error', { message: 'Error updating player state' });
      }
    });
    
    // Handle task creation
    socket.on('task-created', async (data: TaskEvent) => {
      try {
        const { taskId, task } = data;
        
        // Find the room ID from the task
        const taskAssignment = await db.taskAssignment.findFirst({
          where: { taskId },
          include: { room: true }
        });
        
        if (taskAssignment?.room) {
          // Broadcast task creation to room
          io.to(`room-${taskAssignment.room.id}`).emit('task-created', {
            taskId,
            task
          });
          
          console.log(`Task ${taskId} created in room ${taskAssignment.room.id}`);
        }
      } catch (error) {
        console.error('Error broadcasting task creation:', error);
      }
    });
    
    // Handle task completion
    socket.on('task-completed', async (data: TaskEvent) => {
      try {
        const { taskId, userId, xpReward, newLevel } = data;
        
        // Find the room ID from the task assignment
        const taskAssignment = await db.taskAssignment.findFirst({
          where: { taskId },
          include: { room: true }
        });
        
        if (taskAssignment?.room) {
          // Broadcast task completion to room
          io.to(`room-${taskAssignment.room.id}`).emit('task-completed', {
            taskId,
            userId,
            xpReward,
            newLevel
          });
          
          console.log(`Task ${taskId} completed by user ${userId} in room ${taskAssignment.room.id}`);
        }
      } catch (error) {
        console.error('Error broadcasting task completion:', error);
      }
    });
    
    // Handle leaving a room
    socket.on('leave-room', async (data: { roomId: string; userId: string }) => {
      try {
        const { roomId, userId } = data;
        
        // Leave the socket room
        socket.leave(`room-${roomId}`);
        
        // Update player online status
        await db.playerState.updateMany({
          where: { userId, roomId },
          data: { isOnline: false, lastSeen: new Date() }
        });
        
        // Notify other players in the room
        socket.to(`room-${roomId}`).emit('player-left', {
          playerId: userId
        });
        
        console.log(`User ${userId} left room ${roomId}`);
      } catch (error) {
        console.error('Error leaving room:', error);
      }
    });
    
    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log('Client disconnected:', socket.id);
      
      // Find all rooms the user was in and mark them as offline
      try {
        // This is a simplified approach - in a real app, you'd track which rooms each socket is in
        const activePlayerStates = await db.playerState.findMany({
          where: { isOnline: true }
        });
        
        for (const playerState of activePlayerStates) {
          await db.playerState.update({
            where: { id: playerState.id },
            data: { isOnline: false, lastSeen: new Date() }
          });
          
          // Notify room that player went offline
          io.to(`room-${playerState.roomId}`).emit('player-offline', {
            playerId: playerState.userId
          });
        }
      } catch (error) {
        console.error('Error handling disconnect:', error);
      }
    });
    
    // Send welcome message
    socket.emit('connected', {
      message: 'Connected to TaskQuest real-time server!',
      timestamp: new Date().toISOString(),
    });
  });
};