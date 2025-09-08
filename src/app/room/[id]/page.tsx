'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Gamepad2, 
  Trophy, 
  Users, 
  Plus, 
  LogOut, 
  Settings, 
  Activity,
  Battery,
  Smile,
  Frown,
  Meh,
  Zap,
  Target,
  CheckCircle,
  Clock,
  Star
} from 'lucide-react';
import { io } from 'socket.io-client';

interface Player {
  id: string;
  username: string;
  level: number;
  experience: number;
  totalXP: number;
  activity?: string;
  mood: string;
  socialBattery: number;
  isOnline: boolean;
  currentTask?: {
    id: string;
    title: string;
    difficulty: number;
    xpReward: number;
  };
}

interface Task {
  id: string;
  title: string;
  description?: string;
  difficulty: number;
  xpReward: number;
  category?: string;
  isCompleted: boolean;
  isPublic: boolean;
}

interface Room {
  id: string;
  name: string;
  code: string;
  maxPlayers: number;
  isPrivate: boolean;
  creatorId: string;
  players: Player[];
}

const moodIcons = {
  happy: Smile,
  sad: Frown,
  neutral: Meh,
  tired: '😴',
  energetic: Zap
};

const moodColors = {
  happy: 'text-yellow-400',
  sad: 'text-blue-400',
  neutral: 'text-gray-400',
  tired: 'text-purple-400',
  energetic: 'text-green-400'
};

export default function RoomPage() {
  const { data: session, status } = useSession();
  const params = useParams();
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState({ title: '', description: '', category: 'personal' });
  const [playerState, setPlayerState] = useState({
    activity: '',
    mood: 'neutral' as const,
    socialBattery: 100
  });
  const [success, setSuccess] = useState('');
  const [socket, setSocket] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated' && params.id) {
      // Cargar datos reales de la sala
      const loadRoomData = async () => {
        try {
          // Cargar información de la sala
          const roomResponse = await fetch(`/api/rooms?code=${params.id}`);
          const roomData = await roomResponse.json();

          if (!roomResponse.ok) {
            throw new Error(roomData.error || 'Error cargando sala');
          }

          // Cargar tareas de la sala
          const tasksResponse = await fetch(`/api/tasks?roomId=${params.id}`);
          const tasksData = await tasksResponse.json();

          if (!tasksResponse.ok) {
            throw new Error(tasksData.error || 'Error cargando tareas');
          }

          setRoom(roomData.room);
          setTasks(tasksData.tasks);
        } catch (error) {
          console.error('Error cargando datos de la sala:', error);
          alert(error instanceof Error ? error.message : 'Error cargando datos de la sala');
        } finally {
          setLoading(false);
        }
      };

      loadRoomData();

      // Conectar a Socket.IO
      const socketInstance = io({
        path: '/api/socketio',
      });

      setSocket(socketInstance);

      // Unirse a la sala
      socketInstance.emit('join-room', {
        roomId: params.id,
        userId: session.user.id
      });

      // Escuchar eventos de la sala
      socketInstance.on('player-joined', (data: any) => {
        console.log('Player joined:', data);
        // Recargar datos de la sala para mostrar el nuevo jugador
        const loadRoomData = async () => {
          try {
            const roomResponse = await fetch(`/api/rooms?code=${params.id}`);
            const roomData = await roomResponse.json();
            if (roomResponse.ok) {
              setRoom(roomData.room);
            }
          } catch (error) {
            console.error('Error reloading room data:', error);
          }
        };
        loadRoomData();
      });

      socketInstance.on('player-updated', (data: any) => {
        console.log('Player updated:', data);
        if (room) {
          setRoom({
            ...room,
            players: room.players.map(p => 
              p.id === data.playerId ? { ...p, ...data.updates } : p
            )
          });
        }
      });

      socketInstance.on('task-created', (data: any) => {
        console.log('Task created:', data);
        setTasks(prev => [...prev, data.task]);
      });

      socketInstance.on('task-completed', (data: any) => {
        console.log('Task completed:', data);
        setTasks(prev => prev.map(t => 
          t.id === data.taskId ? { ...t, isCompleted: true } : t
        ));
        
        // Mostrar notificación de XP ganada
        if (data.userId === session.user.id) {
          alert(`¡Has ganado ${data.xpReward} XP por completar la tarea!`);
        }
      });

      socketInstance.on('room-players', (data: any) => {
        console.log('Room players:', data);
        // Actualizar la lista de jugadores si es necesario
      });

      socketInstance.on('error', (data: any) => {
        console.error('Socket error:', data);
        alert(data.message || 'Error de conexión');
      });

      return () => {
        socketInstance.disconnect();
      };
    }
  }, [status, params.id, router]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newTask,
          roomId: params.id,
          difficulty: 1,
          xpReward: 10
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error creando tarea');
      }

      setTasks(prev => [...prev, data.task]);
      setNewTask({ title: '', description: '', category: 'personal' });

      // Emitir evento a través de Socket.IO
      if (socket) {
        socket.emit('task-created', { taskId: data.task.id, task: data.task });
      }
    } catch (error) {
      console.error('Error creando tarea:', error);
      alert(error instanceof Error ? error.message : 'Error creando tarea');
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isCompleted: true })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error completando tarea');
      }

      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, isCompleted: true } : t
      ));

      // Emitir evento a través de Socket.IO
      if (socket) {
        socket.emit('task-completed', { taskId });
      }
    } catch (error) {
      console.error('Error completando tarea:', error);
      alert(error instanceof Error ? error.message : 'Error completando tarea');
    }
  };

  const updatePlayerState = (updates: Partial<Player>) => {
    if (socket && session?.user) {
      socket.emit('player-state-update', {
        playerId: session.user.id,
        updates
      });
    }
  };

  const handlePlayerStateUpdate = async () => {
    try {
      const response = await fetch(`/api/player-state/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(playerState)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error actualizando estado');
      }

      // Actualizar el estado local
      if (room) {
        setRoom({
          ...room,
          players: room.players.map(p => 
            p.id === session?.user?.id 
              ? { ...p, ...playerState }
              : p
          )
        });
      }

      // Emitir evento a través de Socket.IO
      if (socket) {
        socket.emit('player-state-update', {
          playerId: session?.user?.id,
          updates: playerState
        });
      }

      setSuccess('Estado actualizado exitosamente');
    } catch (error) {
      console.error('Error actualizando estado:', error);
      alert(error instanceof Error ? error.message : 'Error actualizando estado');
    }
  };

  const getMoodIcon = (mood: string) => {
    const IconComponent = moodIcons[mood as keyof typeof moodIcons] || Meh;
    return <IconComponent className={`w-5 h-5 ${moodColors[mood as keyof typeof moodColors]}`} />;
  };

  const getDifficultyColor = (difficulty: number) => {
    const colors = ['bg-green-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-500', 'bg-purple-500'];
    return colors[difficulty - 1] || 'bg-gray-500';
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando sala...</div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Sala no encontrada</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <Gamepad2 className="w-8 h-8 text-yellow-400" />
              {room.name}
            </h1>
            <p className="text-blue-200">Código: {room.code}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="text-white border-white/20 hover:bg-white/10">
              <Settings className="w-4 h-4 mr-2" />
              Configuración
            </Button>
            <Button variant="outline" size="sm" className="text-white border-white/20 hover:bg-white/10">
              <LogOut className="w-4 h-4 mr-2" />
              Salir de la Sala
            </Button>
          </div>
        </div>

        {/* Players Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {room.players.map((player) => (
            <Card key={player.id} className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="w-12 h-12 border-2 border-yellow-400">
                        <AvatarImage src="" alt={player.username} />
                        <AvatarFallback className="bg-purple-600 text-white">
                          {player.username.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {player.isOnline && (
                        <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white/20"></div>
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-white text-lg">{player.username}</CardTitle>
                      <div className="flex items-center gap-2">
                        <Badge className="bg-yellow-500 text-black text-xs">
                          Nivel {player.level}
                        </Badge>
                        {getMoodIcon(player.mood)}
                      </div>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Social Battery */}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Battery className="w-4 h-4 text-blue-300" />
                    <span className="text-sm text-blue-200">Batería Social</span>
                  </div>
                  <Progress value={player.socialBattery} className="h-2" />
                  <span className="text-xs text-blue-200">{player.socialBattery}%</span>
                </div>

                {/* Current Activity */}
                {player.activity && (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Activity className="w-4 h-4 text-purple-300" />
                      <span className="text-sm text-blue-200">Actividad</span>
                    </div>
                    <p className="text-sm text-white">{player.activity}</p>
                  </div>
                )}

                {/* Current Task */}
                {player.currentTask && (
                  <div className="bg-white/5 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="w-4 h-4 text-green-300" />
                      <span className="text-sm text-blue-200">Tarea Actual</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-white font-medium">{player.currentTask.title}</p>
                      <div className="flex items-center gap-1">
                        <div className={`w-2 h-2 rounded-full ${getDifficultyColor(player.currentTask.difficulty)}`}></div>
                        <span className="text-xs text-yellow-400">+{player.currentTask.xpReward} XP</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* XP Progress */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-blue-200">Progreso de Nivel</span>
                    <span className="text-xs text-yellow-400">{player.experience} XP</span>
                  </div>
                  <Progress value={(player.experience / (player.level * 100)) * 100} className="h-2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tasks and Chat Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tasks */}
          <Card className="bg-white/10 backdrop-blur-sm border-white/20">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                Tareas de la Sala
              </CardTitle>
              <CardDescription className="text-blue-200">
                Gestiona las tareas y gana experiencia
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Create Task Form */}
              <form onSubmit={handleCreateTask} className="space-y-3">
                <Input
                  placeholder="Nueva tarea..."
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className="bg-white/10 border-white/20 text-white placeholder:text-blue-200"
                />
                <Textarea
                  placeholder="Descripción (opcional)"
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  className="bg-white/10 border-white/20 text-white placeholder:text-blue-200"
                  rows={2}
                />
                <div className="flex gap-2">
                  <select
                    value={newTask.category}
                    onChange={(e) => setNewTask({ ...newTask, category: e.target.value })}
                    className="flex-1 px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
                  >
                    <option value="personal">Personal</option>
                    <option value="trabajo">Trabajo</option>
                    <option value="estudio">Estudio</option>
                    <option value="salud">Salud</option>
                  </select>
                  <Button type="submit" className="bg-purple-600 hover:bg-purple-700">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </form>

              {/* Tasks List */}
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`p-3 rounded-lg border ${
                      task.isCompleted 
                        ? 'bg-green-500/10 border-green-500/30' 
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className={`text-sm font-medium ${task.isCompleted ? 'text-green-300 line-through' : 'text-white'}`}>
                            {task.title}
                          </h4>
                          <div className={`w-2 h-2 rounded-full ${getDifficultyColor(task.difficulty)}`}></div>
                        </div>
                        {task.description && (
                          <p className="text-xs text-blue-200 mt-1">{task.description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="secondary" className="text-xs bg-blue-500/20 text-blue-300">
                            {task.category}
                          </Badge>
                          <span className="text-xs text-yellow-400">+{task.xpReward} XP</span>
                        </div>
                      </div>
                      {!task.isCompleted && (
                        <Button
                          size="sm"
                          onClick={() => handleCompleteTask(task.id)}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Player Status Update */}
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Settings className="w-5 h-5 text-blue-400" />
                  Mi Estado
                </CardTitle>
                <CardDescription className="text-blue-200">
                  Actualiza tu estado para que otros jugadores sepan cómo estás
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Actividad Actual</label>
                  <Input
                    placeholder="¿Qué estás haciendo?"
                    value={playerState.activity}
                    onChange={(e) => setPlayerState({ ...playerState, activity: e.target.value })}
                    className="bg-white/10 border-white/20 text-white placeholder:text-blue-200"
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Estado de Ánimo</label>
                  <div className="grid grid-cols-5 gap-2">
                    {Object.entries(moodIcons).map(([mood, Icon]) => {
                      if (typeof Icon === 'string') {
                        return (
                          <button
                            key={mood}
                            onClick={() => setPlayerState({ ...playerState, mood: mood as any })}
                            className={`p-3 rounded-lg border-2 text-center transition-colors ${
                              playerState.mood === mood
                                ? 'border-yellow-400 bg-yellow-400/20'
                                : 'border-white/20 hover:border-white/40'
                            }`}
                          >
                            <span className="text-lg">{Icon}</span>
                            <p className="text-xs mt-1 text-white capitalize">{mood}</p>
                          </button>
                        );
                      }
                      const IconComponent = Icon;
                      return (
                        <button
                          key={mood}
                          onClick={() => setPlayerState({ ...playerState, mood: mood as any })}
                          className={`p-3 rounded-lg border-2 text-center transition-colors ${
                            playerState.mood === mood
                              ? 'border-yellow-400 bg-yellow-400/20'
                              : 'border-white/20 hover:border-white/40'
                          }`}
                        >
                          <IconComponent className={`w-6 h-6 mx-auto ${moodColors[mood as keyof typeof moodColors]}`} />
                          <p className="text-xs mt-1 text-white capitalize">{mood}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-white mb-2 block">
                    Batería Social: {playerState.socialBattery}%
                  </label>
                  <div className="flex items-center gap-3">
                    <Battery className="w-5 h-5 text-blue-300" />
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={playerState.socialBattery}
                      onChange={(e) => setPlayerState({ ...playerState, socialBattery: parseInt(e.target.value) })}
                      className="flex-1"
                    />
                    <span className="text-sm text-white w-12 text-right">{playerState.socialBattery}%</span>
                  </div>
                </div>

                <Button 
                  onClick={handlePlayerStateUpdate}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  Actualizar Estado
                </Button>

                {success && (
                  <div className="text-center text-green-400 text-sm">
                    {success}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Room Stats */}
          <Card className="bg-white/10 backdrop-blur-sm border-white/20">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-400" />
                Estadísticas de la Sala
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-white">{room.players.length}</div>
                  <div className="text-sm text-blue-200">Jugadores</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-white">
                    {tasks.filter(t => t.isCompleted).length}
                  </div>
                  <div className="text-sm text-blue-200">Tareas Completadas</div>
                </div>
              </div>
              
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-white">Top Players</h4>
                {room.players
                  .sort((a, b) => b.totalXP - a.totalXP)
                  .slice(0, 3)
                  .map((player, index) => (
                    <div key={player.id} className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        {index === 0 && <Star className="w-4 h-4 text-yellow-400" />}
                        {index === 1 && <Star className="w-4 h-4 text-gray-400" />}
                        {index === 2 && <Star className="w-4 h-4 text-orange-400" />}
                        <Avatar className="w-6 h-6">
                          <AvatarFallback className="text-xs">
                            {player.username.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="flex-1">
                        <div className="text-sm text-white">{player.username}</div>
                        <div className="text-xs text-blue-200">{player.totalXP} XP</div>
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}