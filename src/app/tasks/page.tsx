'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { 
  CheckCircle, 
  Clock, 
  Target, 
  Trophy, 
  Users, 
  Search,
  Filter,
  Calendar,
  Star,
  TrendingUp,
  BookOpen,
  Briefcase,
  Heart,
  Dumbbell,
  Gamepad2
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description?: string;
  difficulty: number;
  xpReward: number;
  category?: string;
  isCompleted: boolean;
  isPublic: boolean;
  createdAt: string;
  completedAt?: string;
  room?: {
    id: string;
    name: string;
    code: string;
  };
}

interface TaskStats {
  total: number;
  completed: number;
  pending: number;
  totalXP: number;
  completionRate: number;
  byCategory: Record<string, { total: number; completed: number }>;
  byDifficulty: Record<string, { total: number; completed: number }>;
}

const categoryIcons = {
  personal: Heart,
  trabajo: Briefcase,
  estudio: BookOpen,
  salud: Dumbbell,
  hobby: Gamepad2
};

const categoryColors = {
  personal: 'text-pink-400',
  trabajo: 'text-blue-400',
  estudio: 'text-green-400',
  salud: 'text-red-400',
  hobby: 'text-purple-400'
};

export default function TasksPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [taskStats, setTaskStats] = useState<TaskStats | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated') {
      loadTasks();
    }
  }, [status, router]);

  const loadTasks = async () => {
    try {
      const response = await fetch('/api/tasks');
      const data = await response.json();

      if (response.ok) {
        setTasks(data.tasks);
        calculateTaskStats(data.tasks);
      }
    } catch (error) {
      console.error('Error cargando tareas:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateTaskStats = (tasksList: Task[]) => {
    const stats: TaskStats = {
      total: tasksList.length,
      completed: tasksList.filter(t => t.isCompleted).length,
      pending: tasksList.filter(t => !t.isCompleted).length,
      totalXP: tasksList.reduce((sum, t) => t.isCompleted ? sum + t.xpReward : sum, 0),
      completionRate: tasksList.length > 0 ? (tasksList.filter(t => t.isCompleted).length / tasksList.length) * 100 : 0,
      byCategory: {},
      byDifficulty: {}
    };

    // Calculate by category
    tasksList.forEach(task => {
      const category = task.category || 'personal';
      if (!stats.byCategory[category]) {
        stats.byCategory[category] = { total: 0, completed: 0 };
      }
      stats.byCategory[category].total++;
      if (task.isCompleted) {
        stats.byCategory[category].completed++;
      }
    });

    // Calculate by difficulty
    tasksList.forEach(task => {
      const difficulty = task.difficulty.toString();
      if (!stats.byDifficulty[difficulty]) {
        stats.byDifficulty[difficulty] = { total: 0, completed: 0 };
      }
      stats.byDifficulty[difficulty].total++;
      if (task.isCompleted) {
        stats.byDifficulty[difficulty].completed++;
      }
    });

    setTaskStats(stats);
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
      const tasksResponse = await fetch('/api/tasks');
      const tasksData = await tasksResponse.json();
      if (tasksResponse.ok) {
        setTasks(tasksData.tasks);
        calculateTaskStats(tasksData.tasks);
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

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (task.description?.toLowerCase().includes(searchTerm.toLowerCase()) || false);
    const matchesCategory = selectedCategory === 'all' || task.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const getCategoryIcon = (category?: string) => {
    const IconComponent = categoryIcons[category as keyof typeof categoryIcons] || Heart;
    return <IconComponent className="w-4 h-4" />;
  };

  const getDifficultyColor = (difficulty: number) => {
    const colors = ['bg-green-500', 'bg-yellow-500', 'bg-orange-500', 'bg-red-500', 'bg-purple-500'];
    return colors[difficulty - 1] || 'bg-gray-500';
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando tareas...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">No has iniciado sesión</div>
      </div>
    );
  }

  const pendingTasks = filteredTasks.filter(task => !task.isCompleted);
  const completedTasks = filteredTasks.filter(task => task.isCompleted);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <Target className="w-8 h-8 text-yellow-400" />
              Mis Tareas
            </h1>
            <p className="text-blue-200">Gestiona todas tus tareas asignadas</p>
          </div>
          <Button 
            variant="outline" 
            className="text-white border-white/20 hover:bg-white/10"
            onClick={() => router.push('/dashboard')}
          >
            Volver al Dashboard
          </Button>
        </div>

        {/* Stats Cards */}
        {taskStats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-200">Total Tareas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-white">{taskStats.total}</div>
                <div className="flex items-center gap-2 mt-2">
                  <div className="text-xs text-green-400">{taskStats.completed} completadas</div>
                  <div className="text-xs text-yellow-400">{taskStats.pending} pendientes</div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-200">Tasa de Completión</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-white">{Math.round(taskStats.completionRate)}%</div>
                <Progress value={taskStats.completionRate} className="mt-2" />
              </CardContent>
            </Card>

            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-200">Total XP Ganado</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-white">{taskStats.totalXP}</div>
                <Star className="w-4 h-4 text-yellow-400 mt-2" />
              </CardContent>
            </Card>

            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-200">Categorías</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-white">{Object.keys(taskStats.byCategory).length}</div>
                <div className="flex gap-1 mt-2">
                  {Object.entries(taskStats.byCategory).slice(0, 3).map(([category]) => (
                    <div key={category} className={`w-2 h-2 rounded-full ${categoryColors[category as keyof typeof categoryColors]}`}></div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Search and Filter */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Buscar tareas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-blue-200"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white"
            >
              <option value="all">Todas las categorías</option>
              <option value="personal">Personal</option>
              <option value="trabajo">Trabajo</option>
              <option value="estudio">Estudio</option>
              <option value="salud">Salud</option>
              <option value="hobby">Hobby</option>
            </select>
          </div>
        </div>

        {/* Tasks Tabs */}
        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList className="bg-white/10 border-white/20">
            <TabsTrigger value="pending" className="text-white data-[state=active]:bg-purple-600">
              <Clock className="w-4 h-4 mr-2" />
              Pendientes ({pendingTasks.length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="text-white data-[state=active]:bg-purple-600">
              <CheckCircle className="w-4 h-4 mr-2" />
              Completadas ({completedTasks.length})
            </TabsTrigger>
            <TabsTrigger value="stats" className="text-white data-[state=active]:bg-purple-600">
              <TrendingUp className="w-4 h-4 mr-2" />
              Estadísticas
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pendingTasks.map((task) => (
                <Card key={task.id} className="bg-white/5 border-white/10 hover:bg-white/10 transition-colors">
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
                    {task.room && (
                      <div className="flex items-center gap-1 text-xs text-blue-300">
                        <Users className="w-3 h-3" />
                        {task.room.name}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs border-white/20 text-blue-200">
                          Dificultad {task.difficulty}
                        </Badge>
                        {task.category && (
                          <div className={`flex items-center gap-1 ${categoryColors[task.category as keyof typeof categoryColors]}`}>
                            {getCategoryIcon(task.category)}
                            <span className="text-xs capitalize">{task.category}</span>
                          </div>
                        )}
                      </div>
                      <div className={`w-2 h-2 rounded-full ${getDifficultyColor(task.difficulty)}`}></div>
                    </div>
                    <Button 
                      size="sm" 
                      className="w-full bg-green-600 hover:bg-green-700"
                      onClick={() => handleCompleteTask(task.id)}
                    >
                      <CheckCircle className="w-3 h-3 mr-2" />
                      Completar
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            {pendingTasks.length === 0 && (
              <div className="text-center py-12">
                <Clock className="w-16 h-16 text-blue-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No hay tareas pendientes</h3>
                <p className="text-blue-200">¡Felicidades! Has completado todas tus tareas.</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {completedTasks.map((task) => (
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
                    {task.room && (
                      <div className="flex items-center gap-1 text-xs text-blue-300">
                        <Users className="w-3 h-3" />
                        {task.room.name}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs border-white/20 text-green-200">
                          +{task.xpReward} XP
                        </Badge>
                        {task.category && (
                          <div className={`flex items-center gap-1 ${categoryColors[task.category as keyof typeof categoryColors]}`}>
                            {getCategoryIcon(task.category)}
                            <span className="text-xs capitalize">{task.category}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-green-400">
                      Completada el {task.completedAt ? new Date(task.completedAt).toLocaleDateString() : 'N/A'}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {completedTasks.length === 0 && (
              <div className="text-center py-12">
                <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No hay tareas completadas</h3>
                <p className="text-blue-200">Aún no has completado ninguna tarea.</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="stats">
            {taskStats && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* By Category */}
                <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <BookOpen className="w-5 h-5" />
                      Por Categoría
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {Object.entries(taskStats.byCategory).map(([category, stats]) => (
                        <div key={category} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {getCategoryIcon(category)}
                              <span className="text-white capitalize">{category}</span>
                            </div>
                            <span className="text-sm text-blue-200">
                              {stats.completed}/{stats.total}
                            </span>
                          </div>
                          <Progress 
                            value={stats.total > 0 ? (stats.completed / stats.total) * 100 : 0} 
                            className="h-2 bg-white/10"
                          />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* By Difficulty */}
                <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Target className="w-5 h-5" />
                      Por Dificultad
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {Object.entries(taskStats.byDifficulty).map(([difficulty, stats]) => (
                        <div key={difficulty} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`w-3 h-3 rounded-full ${getDifficultyColor(parseInt(difficulty))}`}></div>
                              <span className="text-white">
                                {difficulty === '1' ? 'Muy Fácil' : 
                                 difficulty === '2' ? 'Fácil' :
                                 difficulty === '3' ? 'Normal' :
                                 difficulty === '4' ? 'Difícil' : 'Muy Difícil'}
                              </span>
                            </div>
                            <span className="text-sm text-blue-200">
                              {stats.completed}/{stats.total}
                            </span>
                          </div>
                          <Progress 
                            value={stats.total > 0 ? (stats.completed / stats.total) * 100 : 0} 
                            className="h-2 bg-white/10"
                          />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}