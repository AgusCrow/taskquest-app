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
  Target,
  UserPlus,
  UserCheck,
  Trash2,
  Edit3
} from 'lucide-react';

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
  const [assigningTask, setAssigningTask] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editTaskForm, setEditTaskForm] = useState({
    title: '',
    description: '',
    difficulty: '3',
    category: 'personal',
    isPublic: true
  });

  useEffect(() => {
    if (status === 'loading') return;
    
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated' && roomCode) {
      loadRoomData();
    }
  }, [status, roomCode, router]);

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

  const handleAssignTask = async (taskId: string, userId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId, 
          roomId: room?.id 
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error asignando tarea');
      }

      // Recargar tareas
      const tasksResponse = await fetch(`/api/rooms/${roomCode}/tasks`);
      const tasksData = await tasksResponse.json();
      if (tasksResponse.ok) {
        setTasks(tasksData.tasks);
      }

      setAssigningTask(null);
      setSelectedUser('');
      alert('¡Tarea asignada exitosamente!');
    } catch (error) {
      console.error('Error asignando tarea:', error);
      alert('Error asignando tarea');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('¿Estás seguro de que quieres eliminar esta tarea?')) {
      return;
    }

    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error eliminando tarea');
      }

      // Recargar tareas
      const tasksResponse = await fetch(`/api/rooms/${roomCode}/tasks`);
      const tasksData = await tasksResponse.json();
      if (tasksResponse.ok) {
        setTasks(tasksData.tasks);
      }

      alert('¡Tarea eliminada exitosamente!');
    } catch (error) {
      console.error('Error eliminando tarea:', error);
      alert('Error eliminando tarea');
    }
  };

  const handleEditTask = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editTaskForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error actualizando tarea');
      }

      // Recargar tareas
      const tasksResponse = await fetch(`/api/rooms/${roomCode}/tasks`);
      const tasksData = await tasksResponse.json();
      if (tasksResponse.ok) {
        setTasks(tasksData.tasks);
      }

      setEditingTask(null);
      setEditTaskForm({
        title: '',
        description: '',
        difficulty: '3',
        category: 'personal',
        isPublic: true
      });
      alert('¡Tarea actualizada exitosamente!');
    } catch (error) {
      console.error('Error actualizando tarea:', error);
      alert('Error actualizando tarea');
    }
  };

  const startEditingTask = (task: Task) => {
    setEditingTask(task.id);
    setEditTaskForm({
      title: task.title,
      description: task.description || '',
      difficulty: task.difficulty.toString(),
      category: task.category || 'personal',
      isPublic: task.isPublic
    });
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
              onClick={() => router.push(`/room/${roomCode}/settings`)}
            >
              <Settings className="w-4 h-4 mr-2" />
              Configuración
            </Button>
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
                <TabsTrigger value="manage" className="text-white data-[state=active]:bg-purple-600">
                  <Settings className="w-4 h-4 mr-2" />
                  Gestionar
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
                    <Card key={task.id} className="bg-white/5 border-white/10 opacity-60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm text-white line-through">{task.title}</CardTitle>
                          <Badge className="text-xs bg-green-500/20 text-green-300">
                            Completada
                          </Badge>
                        </div>
                        {task.description && (
                          <CardDescription className="text-blue-200 text-xs">
                            {task.description}
                          </CardDescription>
                        )}
                      </CardHeader>
                      <CardContent>
                        <div className="text-xs text-green-400">
                          Completada el {new Date(task.completedAt!).toLocaleDateString()}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="manage">
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tasks.map((task) => (
                      <Card key={task.id} className="bg-white/5 border-white/10">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-sm text-white">{task.title}</CardTitle>
                            <div className="flex gap-1">
                              <Badge className={`text-xs ${task.isCompleted ? 'bg-green-500/20 text-green-300' : 'bg-purple-500/20 text-purple-300'}`}>
                                {task.isCompleted ? 'Completada' : 'Pendiente'}
                              </Badge>
                              <Badge className="text-xs bg-blue-500/20 text-blue-300">
                                +{task.xpReward} XP
                              </Badge>
                            </div>
                          </div>
                          {task.description && (
                            <CardDescription className="text-blue-200 text-xs">
                              {task.description}
                            </CardDescription>
                          )}
                        </CardHeader>
                        <CardContent className="space-y-3">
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
                            <div className="flex gap-1">
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="h-8 w-8 p-0 border-white/20 text-blue-300 hover:bg-white/10"
                                onClick={() => startEditingTask(task)}
                                disabled={task.isCompleted}
                              >
                                <Edit3 className="w-3 h-3" />
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="h-8 w-8 p-0 border-white/20 text-red-300 hover:bg-white/10"
                                onClick={() => handleDeleteTask(task.id)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                          
                          {!task.isCompleted && (
                            <div className="space-y-2">
                              {assigningTask === task.id ? (
                                <div className="space-y-2">
                                  <select
                                    value={selectedUser}
                                    onChange={(e) => setSelectedUser(e.target.value)}
                                    className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-white text-xs"
                                  >
                                    <option value="">Seleccionar usuario...</option>
                                    {players.map((player) => (
                                      <option key={player.userId} value={player.userId}>
                                        {player.user.username}
                                      </option>
                                    ))}
                                  </select>
                                  <div className="flex gap-1">
                                    <Button 
                                      size="sm" 
                                      className="flex-1 bg-green-600 hover:bg-green-700 text-white text-xs"
                                      onClick={() => selectedUser && handleAssignTask(task.id, selectedUser)}
                                      disabled={!selectedUser}
                                    >
                                      <UserCheck className="w-3 h-3 mr-1" />
                                      Asignar
                                    </Button>
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      className="flex-1 border-white/20 text-white text-xs hover:bg-white/10"
                                      onClick={() => {
                                        setAssigningTask(null);
                                        setSelectedUser('');
                                      }}
                                    >
                                      Cancelar
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="w-full border-white/20 text-purple-300 hover:bg-white/10 text-xs"
                                  onClick={() => setAssigningTask(task.id)}
                                >
                                  <UserPlus className="w-3 h-3 mr-1" />
                                  Asignar a usuario
                                </Button>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="create">
                <form onSubmit={handleCreateTask} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-white mb-2 block">Título de la Tarea</label>
                      <input
                        type="text"
                        placeholder="Estudiar para el examen"
                        value={createTaskForm.title}
                        onChange={(e) => setCreateTaskForm({ ...createTaskForm, title: e.target.value })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200"
                        required
                      />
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
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Descripción (opcional)</label>
                    <textarea
                      placeholder="Describe la tarea..."
                      value={createTaskForm.description}
                      onChange={(e) => setCreateTaskForm({ ...createTaskForm, description: e.target.value })}
                      className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200 h-20 resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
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
                      <label className="text-sm font-medium text-white mb-2 block">Visibilidad</label>
                      <select 
                        value={createTaskForm.isPublic.toString()}
                        onChange={(e) => setCreateTaskForm({ ...createTaskForm, isPublic: e.target.value === 'true' })}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
                      >
                        <option value="true">Pública</option>
                        <option value="false">Privada</option>
                      </select>
                    </div>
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

        {/* Edit Task Modal */}
        {editingTask && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20 w-full max-w-md mx-4">
              <CardHeader>
                <CardTitle className="text-white">Editar Tarea</CardTitle>
                <CardDescription className="text-blue-200">
                  Modifica los detalles de la tarea
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Título de la Tarea</label>
                  <input
                    type="text"
                    value={editTaskForm.title}
                    onChange={(e) => setEditTaskForm({ ...editTaskForm, title: e.target.value })}
                    className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Descripción (opcional)</label>
                  <textarea
                    value={editTaskForm.description}
                    onChange={(e) => setEditTaskForm({ ...editTaskForm, description: e.target.value })}
                    className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200 h-20 resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Dificultad</label>
                    <select 
                      value={editTaskForm.difficulty}
                      onChange={(e) => setEditTaskForm({ ...editTaskForm, difficulty: e.target.value })}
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
                      value={editTaskForm.category}
                      onChange={(e) => setEditTaskForm({ ...editTaskForm, category: e.target.value })}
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
                    checked={editTaskForm.isPublic}
                    onChange={(e) => setEditTaskForm({ ...editTaskForm, isPublic: e.target.checked })}
                    className="rounded"
                  />
                  <label htmlFor="public" className="text-sm text-white">Tarea pública</label>
                </div>
                <div className="flex gap-2">
                  <Button 
                    type="button" 
                    className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                    onClick={() => handleEditTask(editingTask)}
                  >
                    Guardar Cambios
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline"
                    className="flex-1 border-white/20 text-white hover:bg-white/10"
                    onClick={() => {
                      setEditingTask(null);
                      setEditTaskForm({
                        title: '',
                        description: '',
                        difficulty: '3',
                        category: 'personal',
                        isPublic: true
                      });
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}