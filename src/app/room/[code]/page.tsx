'use client';

import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Coffee,
  BookOpen,
  Dumbbell,
  Music,
  Heart,
  Target
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';

interface PlayerState {
  id: string;
  userId: string;
  roomId: string;
  activity?: string;
  mood: string;
  socialBattery: number;
  isOnline: boolean;
  lastSeen: string;
  user: {
    id: string;
    username: string;
    level: number;
    experience: number;
    totalXP: number;
    wins: number;
    draws: number;
    losses: number;
  };
}

interface Room {
  id: string;
  name: string;
  code: string;
  maxPlayers: number;
  isPrivate: boolean;
  creatorId: string;
  creator: {
    id: string;
    username: string;
  };
  members: Array<{
    id: string;
    userId: string;
    user: {
      id: string;
      username: string;
    };
  }>;
  _count: {
    members: number;
  };
}

interface Task {
  id: string;
  title: string;
  description?: string;
  difficulty: number;
  xpReward: number;
  category?: string;
  isPublic: boolean;
  isCompleted: boolean;
  createdAt: string;
  completedAt?: string;
  completedBy?: string;
}

const moodIcons = {
  happy: Smile,
  sad: Frown,
  neutral: Meh,
  tired: Coffee,
  energetic: Zap
};

const moodColors = {
  happy: 'text-yellow-400',
  sad: 'text-blue-400',
  neutral: 'text-gray-400',
  tired: 'text-purple-400',
  energetic: 'text-green-400'
};

const activityIcons = {
  trabajando: BookOpen,
  descansando: Coffee,
  jugando: Gamepad2,
  ejercitando: Dumbbell,
  estudiando: BookOpen,
  escuchando_musica: Music,
  socializando: Heart,
  enfocado: Target
};

export default function RoomPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const roomCode = params.code as string;
  
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createTaskForm, setCreateTaskForm] = useState({
    title: '',
    description: '',
    difficulty: '3',
    category: 'personal',
    isPublic: true
  });
  const [socket, setSocket] = useState<Socket | null>(null);
  const [playerState, setPlayerState] = useState({
    activity: '',
    mood: 'neutral' as const,
    socialBattery: 100
  });

  useEffect(() => {
    if (status === 'loading') return;
    
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated' && roomCode) {
      loadRoomData();
      setupSocketConnection();
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [status, roomCode, router]);

  const setupSocketConnection = () => {
    if (!session?.user) return;

    const socketInstance = io({
      path: '/api/socketio',
    });

    setSocket(socketInstance);

    // Connect and join room
    socketInstance.on('connect', () => {
      console.log('Connected to socket server');
      
      // First get the room data to find the room ID
      fetch(`/api/rooms/${roomCode}`)
        .then(res => res.json())
        .then(data => {
          if (data.room) {
            // Join the room with both room ID and user ID
            socketInstance.emit('join-room', {
              roomId: data.room.id,
              userId: session.user.id
            });
          }
        })
        .catch(err => console.error('Error getting room for socket:', err));
    });

    // Listen for real-time events
    socketInstance.on('player-joined', (data: any) => {
      console.log('Player joined:', data);
      if (data.player) {
        setPlayers(prev => {
          const existing = prev.find(p => p.userId === data.playerId);
          if (existing) {
            return prev.map(p => p.userId === data.playerId ? data.player : p);
          } else {
            return [...prev, data.player];
          }
        });
      }
    });

    socketInstance.on('player-updated', (data: any) => {
      console.log('Player updated:', data);
      setPlayers(prev => 
        prev.map(p => 
          p.userId === data.playerId 
            ? { ...p, ...data.updates, user: data.player?.user || p.user }
            : p
        )
      );
    });

    socketInstance.on('player-left', (data: any) => {
      console.log('Player left:', data);
      setPlayers(prev => 
        prev.map(p => 
          p.userId === data.playerId 
            ? { ...p, isOnline: false }
            : p
        )
      );
    });

    socketInstance.on('player-offline', (data: any) => {
      console.log('Player offline:', data);
      setPlayers(prev => 
        prev.map(p => 
          p.userId === data.playerId 
            ? { ...p, isOnline: false }
            : p
        )
      );
    });

    socketInstance.on('task-created', (data: any) => {
      console.log('Task created:', data);
      if (data.task) {
        setTasks(prev => [...prev, data.task]);
      }
    });

    socketInstance.on('task-completed', (data: any) => {
      console.log('Task completed:', data);
      setTasks(prev => 
        prev.map(t => 
          t.id === data.taskId 
            ? { ...t, isCompleted: true, completedAt: new Date().toISOString() }
            : t
        )
      );
      
      // Show notification for current user
      if (data.userId === session?.user?.id) {
        alert(`¡Tarea completada! +${data.xpReward} XP`);
        if (data.newLevel > (session?.user?.level || 1)) {
          alert(`¡Felicidades! Has subido al nivel ${data.newLevel}`);
        }
      }
    });

    socketInstance.on('error', (data: any) => {
      console.error('Socket error:', data);
      setError(data.message || 'Error de conexión');
    });

    socketInstance.on('connected', (data: any) => {
      console.log('Socket connected:', data);
    });
  };

  const loadRoomData = async () => {
    try {
      // Cargar datos de la sala
      const roomResponse = await fetch(`/api/rooms/${roomCode}`);
      if (roomResponse.ok) {
        const roomData = await roomResponse.json();
        setRoom(roomData.room);
      }

      // Cargar estados de los jugadores
      const playersResponse = await fetch(`/api/rooms/${roomCode}/players`);
      if (playersResponse.ok) {
        const playersData = await playersResponse.json();
        setPlayers(playersData.players);
      }

      // Cargar tareas de la sala
      const tasksResponse = await fetch(`/api/rooms/${roomCode}/tasks`);
      if (tasksResponse.ok) {
        const tasksData = await tasksResponse.json();
        setTasks(tasksData.tasks);
      }
    } catch (error) {
      console.error('Error cargando datos de la sala:', error);
      setError('Error cargando datos de la sala');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!createTaskForm.title.trim()) {
      alert('El título de la tarea es requerido');
      return;
    }

    try {
      const response = await fetch(`/api/rooms/${roomCode}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createTaskForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error creando tarea');
      }

      // Emit socket event for real-time update
      if (socket && data.task) {
        socket.emit('task-created', { taskId: data.task.id, task: data.task });
      }

      // Recargar tareas
      const tasksResponse = await fetch(`/api/rooms/${roomCode}/tasks`);
      const tasksData = await tasksResponse.json();
      if (tasksResponse.ok) {
        setTasks(tasksData.tasks);
      }

      // Limpiar formulario
      setCreateTaskForm({
        title: '',
        description: '',
        difficulty: '3',
        category: 'personal',
        isPublic: true
      });

      alert('¡Tarea creada exitosamente!');
    } catch (error) {
      console.error('Error creando tarea:', error);
      alert('Error creando tarea');
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}/complete`, {
        method: 'POST'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error completando tarea');
      }

      // Emit socket event for real-time update
      if (socket) {
        socket.emit('task-completed', { 
          taskId, 
          userId: session?.user?.id,
          xpReward: data.xpGained,
          newLevel: data.newLevel
        });
      }

      // Recargar tareas
      const tasksResponse = await fetch(`/api/rooms/${roomCode}/tasks`);
      const tasksData = await tasksResponse.json();
      if (tasksResponse.ok) {
        setTasks(tasksData.tasks);
      }

      alert(`¡Tarea completada! +${data.xpGained} XP`);
      if (data.newLevel > (session?.user?.level || 1)) {
        alert(`¡Felicidades! Has subido al nivel ${data.newLevel}`);
      }
    } catch (error) {
      console.error('Error completando tarea:', error);
      alert('Error completando tarea');
    }
  };

  const updatePlayerState = async (updates: Partial<typeof playerState>) => {
    if (!session?.user || !room) return;

    try {
      const updatedState = { ...playerState, ...updates };
      setPlayerState(updatedState);

      // Update via API
      const response = await fetch(`/api/player-state/${room.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedState)
      });

      if (!response.ok) {
        throw new Error('Error actualizando estado');
      }

      // Emit socket event for real-time update
      if (socket) {
        socket.emit('player-state-update', {
          playerId: session.user.id,
          updates: updatedState
        });
      }
    } catch (error) {
      console.error('Error updating player state:', error);
      alert('Error actualizando estado');
    }
  };

  const getMoodIcon = (mood: string) => {
    const IconComponent = moodIcons[mood as keyof typeof moodIcons] || Meh;
    return <IconComponent className="w-5 h-5" />;
  };

  const getActivityIcon = (activity?: string) => {
    if (!activity) return null;
    const IconComponent = activityIcons[activity as keyof typeof activityIcons] || Activity;
    return <IconComponent className="w-4 h-4" />;
  };

  const getBatteryColor = (battery: number) => {
    if (battery >= 70) return 'text-green-400';
    if (battery >= 40) return 'text-yellow-400';
    return 'text-red-400';
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando sala...</div>
      </div>
    );
  }

  if (!session || !room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">{error || 'No se encontró la sala'}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white">{room.name}</h1>
              <p className="text-blue-200">Código: {room.code}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="text-white border-white/20 hover:bg-white/10"
              onClick={() => router.push('/dashboard')}
            >
              Volver al Dashboard
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="text-white border-white/20 hover:bg-white/10"
              onClick={() => signOut({ callbackUrl: '/' })}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Cerrar Sesión
            </Button>
          </div>
        </div>

        {/* Player State Controls */}
        <Card className="bg-white/10 backdrop-blur-sm border-white/20 mb-8">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Tu Estado
            </CardTitle>
            <CardDescription className="text-blue-200">
              Actualiza tu estado en tiempo real para que otros jugadores te vean
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Actividad</label>
                <select 
                  value={playerState.activity}
                  onChange={(e) => updatePlayerState({ activity: e.target.value })}
                  className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
                >
                  <option value="">Ninguna</option>
                  <option value="trabajando">Trabajando</option>
                  <option value="descansando">Descansando</option>
                  <option value="estudiando">Estudiando</option>
                  <option value="ejercitando">Ejercitando</option>
                  <option value="escuchando_musica">Escuchando música</option>
                  <option value="socializando">Socializando</option>
                  <option value="enfocado">Enfocado</option>
                </select>
              </div>
              
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Estado de Ánimo</label>
                <select 
                  value={playerState.mood}
                  onChange={(e) => updatePlayerState({ mood: e.target.value as any })}
                  className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
                >
                  <option value="neutral">Neutral</option>
                  <option value="happy">Feliz</option>
                  <option value="sad">Triste</option>
                  <option value="tired">Cansado</option>
                  <option value="energetic">Energético</option>
                </select>
              </div>
              
              <div>
                <label className="text-sm font-medium text-white mb-2 block">
                  Batería Social: {playerState.socialBattery}%
                </label>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  value={playerState.socialBattery}
                  onChange={(e) => updatePlayerState({ socialBattery: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Players Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 mb-8">
          {players.map((player) => (
            <Card key={player.id} className="bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/20 transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src="" alt={player.user.username} />
                      <AvatarFallback className="bg-purple-600 text-white text-sm">
                        {player.user.username.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <CardTitle className="text-sm text-white">{player.user.username}</CardTitle>
                      <div className="flex items-center gap-1">
                        <Badge className="text-xs bg-yellow-500/20 text-yellow-300">
                          Nivel {player.user.level}
                        </Badge>
                        {player.isOnline && (
                          <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className={moodColors[player.mood as keyof typeof moodColors]}>
                    {getMoodIcon(player.mood)}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Activity */}
                {player.activity && (
                  <div className="flex items-center gap-2 text-blue-200">
                    {getActivityIcon(player.activity)}
                    <span className="text-xs capitalize">{player.activity.replace('_', ' ')}</span>
                  </div>
                )}

                {/* Social Battery */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-blue-200">Batería Social</span>
                    <div className="flex items-center gap-1">
                      <Battery className={`w-3 h-3 ${getBatteryColor(player.socialBattery)}`} />
                      <span className="text-xs text-white">{player.socialBattery}%</span>
                    </div>
                  </div>
                  <Progress 
                    value={player.socialBattery} 
                    className="h-1 bg-white/10"
                  />
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-1 text-xs">
                  <div className="text-center">
                    <div className="text-green-400 font-medium">{player.user.wins}</div>
                    <div className="text-blue-200">V</div>
                  </div>
                  <div className="text-center">
                    <div className="text-yellow-400 font-medium">{player.user.draws}</div>
                    <div className="text-blue-200">E</div>
                  </div>
                  <div className="text-center">
                    <div className="text-red-400 font-medium">{player.user.losses}</div>
                    <div className="text-blue-200">D</div>
                  </div>
                </div>

                {/* XP Progress */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-blue-200">Nivel {player.user.level}</span>
                    <span className="text-xs text-white">{player.user.experience} XP</span>
                  </div>
                  <Progress 
                    value={(player.user.experience / (player.user.level * 100)) * 100} 
                    className="h-1 bg-white/10"
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tasks Section */}
        <Card className="bg-white/10 backdrop-blur-sm border-white/20">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Target className="w-5 h-5" />
              Tareas de la Sala
            </CardTitle>
            <CardDescription className="text-blue-200">
              Completa tareas para ganar experiencia y subir de nivel
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="available" className="space-y-4">
              <TabsList className="bg-white/10 border-white/20">
                <TabsTrigger value="available" className="text-white data-[state=active]:bg-purple-600">
                  Disponibles
                </TabsTrigger>
                <TabsTrigger value="completed" className="text-white data-[state=active]:bg-purple-600">
                  Completadas
                </TabsTrigger>
                <TabsTrigger value="create" className="text-white data-[state=active]:bg-purple-600">
                  Crear Tarea
                </TabsTrigger>
              </TabsList>

              <TabsContent value="available">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tasks.filter(task => !task.isCompleted).map((task) => (
                    <Card key={task.id} className="bg-white/5 border-white/10">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm text-white">{task.title}</CardTitle>
                          <Badge className="text-xs bg-purple-500/20 text-purple-300">
                            +{task.xpReward} XP
                          </Badge>
                        </div>
                        {task.description && (
                          <CardDescription className="text-blue-200 text-xs">
                            {task.description}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs border-white/20 text-blue-200">
                              Dificultad {task.difficulty}
                            </Badge>
                            {task.category && (
                              <Badge variant="outline" className="text-xs border-white/20 text-green-200">
                                {task.category}
                              </Badge>
                            )}
                          </div>
                          <Button 
                            size="sm" 
                            className="bg-green-600 hover:bg-green-700"
                            onClick={() => handleCompleteTask(task.id)}
                          >
                            Completar
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="completed">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tasks.filter(task => task.isCompleted).map((task) => (
                    <Card key={task.id} className="bg-white/5 border-white/10 opacity-75">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm text-white line-through">{task.title}</CardTitle>
                          <Badge className="text-xs bg-green-500/20 text-green-300">
                            +{task.xpReward} XP
                          </Badge>
                        </div>
                        {task.description && (
                          <CardDescription className="text-blue-200 text-xs">
                            {task.description}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs border-white/20 text-blue-200">
                              Dificultad {task.difficulty}
                            </Badge>
                            {task.category && (
                              <Badge variant="outline" className="text-xs border-white/20 text-green-200">
                                {task.category}
                              </Badge>
                            )}
                          </div>
                          <Badge className="text-xs bg-green-600 text-white">
                            Completada
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="create">
                <form onSubmit={handleCreateTask} className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Título de la Tarea</label>
                    <input
                      type="text"
                      placeholder="Nueva tarea..."
                      value={createTaskForm.title}
                      onChange={(e) => setCreateTaskForm({ ...createTaskForm, title: e.target.value })}
                      className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Descripción (opcional)</label>
                    <textarea
                      placeholder="Descripción de la tarea..."
                      value={createTaskForm.description}
                      onChange={(e) => setCreateTaskForm({ ...createTaskForm, description: e.target.value })}
                      className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200 h-20 resize-none"
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-white mb-2 block">Dificultad</label>
                      <select 
                        value={createTaskForm.difficulty}
                        onChange={(e) => setCreateTaskForm({ ...createTaskForm, difficulty: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
                      >
                        <option value="1">Muy Fácil (10 XP)</option>
                        <option value="2">Fácil (20 XP)</option>
                        <option value="3">Normal (30 XP)</option>
                        <option value="4">Difícil (40 XP)</option>
                        <option value="5">Muy Difícil (50 XP)</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium text-white mb-2 block">Categoría</label>
                      <select 
                        value={createTaskForm.category}
                        onChange={(e) => setCreateTaskForm({ ...createTaskForm, category: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
                      >
                        <option value="personal">Personal</option>
                        <option value="trabajo">Trabajo</option>
                        <option value="estudio">Estudio</option>
                        <option value="salud">Salud</option>
                        <option value="hobby">Hobby</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id="public" 
                      checked={createTaskForm.isPublic}
                      onChange={(e) => setCreateTaskForm({ ...createTaskForm, isPublic: e.target.checked })}
                      className="rounded"
                    />
                    <label htmlFor="public" className="text-sm text-white">Tarea pública (visible para todos)</label>
                  </div>
                  
                  <Button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
                    <Plus className="w-4 h-4 mr-2" />
                    Crear Tarea
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}