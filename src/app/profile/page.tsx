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
import { 
  User, 
  Trophy, 
  Target, 
  Calendar, 
  TrendingUp, 
  Award,
  Star,
  Clock,
  CheckCircle,
  Settings,
  ArrowLeft,
  Crown,
  Medal,
  Zap,
  BookOpen,
  Briefcase,
  Heart,
  Dumbbell,
  Gamepad2
} from 'lucide-react';

interface UserStats {
  totalTasks: number;
  completedTasks: number;
  totalXP: number;
  level: number;
  experience: number;
  wins: number;
  draws: number;
  losses: number;
  totalRooms: number;
  joinDate: Date;
  lastActive: Date;
  achievementProgress: Record<string, number>;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  requirement: number;
  progress: number;
  unlocked: boolean;
  unlockedAt?: Date;
}

const mockAchievements: Achievement[] = [
  {
    id: 'first_task',
    title: 'Primeros Pasos',
    description: 'Completa tu primera tarea',
    icon: '🎯',
    category: 'Tareas',
    requirement: 1,
    progress: 0,
    unlocked: false
  },
  {
    id: 'task_master',
    title: 'Maestro de Tareas',
    description: 'Completa 50 tareas',
    icon: '🏆',
    category: 'Tareas',
    requirement: 50,
    progress: 0,
    unlocked: false
  },
  {
    id: 'level_10',
    title: 'Veterano',
    description: 'Alcanza el nivel 10',
    icon: '⭐',
    category: 'Niveles',
    requirement: 10,
    progress: 0,
    unlocked: false
  },
  {
    id: 'social_butterfly',
    title: 'Mariposa Social',
    description: 'Únete a 5 salas diferentes',
    icon: '🦋',
    category: 'Social',
    requirement: 5,
    progress: 0,
    unlocked: false
  },
  {
    id: 'xp_collector',
    title: 'Colector de XP',
    description: 'Acumula 1000 XP',
    icon: '💎',
    category: 'Experiencia',
    requirement: 1000,
    progress: 0,
    unlocked: false
  },
  {
    id: 'perfect_week',
    title: 'Semana Perfecta',
    description: 'Completa al menos una tarea cada día durante una semana',
    icon: '📅',
    category: 'Consistencia',
    requirement: 7,
    progress: 0,
    unlocked: false
  }
];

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

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>(mockAchievements);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated') {
      loadUserProfile();
    }
  }, [status, router]);

  const loadUserProfile = async () => {
    try {
      // Cargar estadísticas del usuario
      const [tasksResponse, roomsResponse] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/rooms')
      ]);

      const tasksData = await tasksResponse.json();
      const roomsData = await roomsResponse.json();

      if (tasksResponse.ok && roomsResponse.ok) {
        const tasks = tasksData.tasks || [];
        const rooms = roomsData.rooms || [];
        
        const completedTasks = tasks.filter((t: any) => t.isCompleted);
        const totalXP = completedTasks.reduce((sum: number, t: any) => sum + t.xpReward, 0);
        
        // Calcular nivel basado en XP total
        const level = Math.floor(totalXP / 100) + 1;
        const experience = totalXP % 100;

        const stats: UserStats = {
          totalTasks: tasks.length,
          completedTasks: completedTasks.length,
          totalXP,
          level,
          experience,
          wins: session?.user?.wins || 0,
          draws: session?.user?.draws || 0,
          losses: session?.user?.losses || 0,
          totalRooms: rooms.length,
          joinDate: new Date(session?.user?.createdAt || Date.now()),
          lastActive: new Date(),
          achievementProgress: {}
        };

        setUserStats(stats);

        // Actualizar progreso de logros
        const updatedAchievements = mockAchievements.map(achievement => {
          let progress = 0;
          
          switch (achievement.id) {
            case 'first_task':
              progress = Math.min(stats.completedTasks, achievement.requirement);
              break;
            case 'task_master':
              progress = Math.min(stats.completedTasks, achievement.requirement);
              break;
            case 'level_10':
              progress = Math.min(stats.level, achievement.requirement);
              break;
            case 'social_butterfly':
              progress = Math.min(stats.totalRooms, achievement.requirement);
              break;
            case 'xp_collector':
              progress = Math.min(stats.totalXP, achievement.requirement);
              break;
            case 'perfect_week':
              progress = 0; // TODO: Implementar lógica de consistencia
              break;
          }

          return {
            ...achievement,
            progress,
            unlocked: progress >= achievement.requirement,
            unlockedAt: progress >= achievement.requirement ? new Date() : undefined
          };
        });

        setAchievements(updatedAchievements);
      }
    } catch (error) {
      console.error('Error cargando perfil de usuario:', error);
    } finally {
      setLoading(false);
    }
  };

  const getWinRate = () => {
    if (!userStats) return 0;
    const totalGames = userStats.wins + userStats.draws + userStats.losses;
    return totalGames > 0 ? Math.round((userStats.wins / totalGames) * 100) : 0;
  };

  const getCompletionRate = () => {
    if (!userStats) return 0;
    return userStats.totalTasks > 0 ? Math.round((userStats.completedTasks / userStats.totalTasks) * 100) : 0;
  };

  const getLevelProgress = () => {
    if (!userStats) return 0;
    return (userStats.experience / 100) * 100;
  };

  const getAchievementIcon = (icon: string) => {
    // Return the icon as is (emoji)
    return <span className="text-2xl">{icon}</span>;
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando perfil...</div>
      </div>
    );
  }

  if (!session || !userStats) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">No se pudo cargar el perfil</div>
      </div>
    );
  }

  const unlockedAchievements = achievements.filter(a => a.unlocked);
  const lockedAchievements = achievements.filter(a => !a.unlocked);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button 
              variant="outline" 
              size="sm" 
              className="text-white border-white/20 hover:bg-white/10"
              onClick={() => router.push('/dashboard')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Volver
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                <User className="w-8 h-8 text-yellow-400" />
                Mi Perfil
              </h1>
              <p className="text-blue-200">Estadísticas y logros personales</p>
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            className="text-white border-white/20 hover:bg-white/10"
            onClick={() => router.push('/dashboard')}
          >
            <Settings className="w-4 h-4 mr-2" />
            Configuración
          </Button>
        </div>

        {/* Profile Header */}
        <Card className="bg-white/10 backdrop-blur-sm border-white/20 mb-8">
          <CardHeader>
            <div className="flex items-center gap-6">
              <div className="relative">
                <Avatar className="w-24 h-24 border-4 border-yellow-400">
                  <AvatarImage src="" alt={session.user.username} />
                  <AvatarFallback className="bg-purple-600 text-white text-2xl">
                    {session.user.username.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <Badge className="absolute -bottom-2 -right-2 bg-yellow-500 text-black text-lg px-3 py-1">
                  Nivel {userStats.level}
                </Badge>
              </div>
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-white mb-2">{session.user.username}</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-blue-200">Miembro desde</div>
                    <div className="text-white font-medium">
                      {new Date(userStats.joinDate).toLocaleDateString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-blue-200">Total XP</div>
                    <div className="text-white font-medium flex items-center gap-1">
                      <Star className="w-4 h-4 text-yellow-400" />
                      {userStats.totalXP}
                    </div>
                  </div>
                  <div>
                    <div className="text-blue-200">Tareas Completadas</div>
                    <div className="text-white font-medium flex items-center gap-1">
                      <CheckCircle className="w-4 h-4 text-green-400" />
                      {userStats.completedTasks}
                    </div>
                  </div>
                  <div>
                    <div className="text-blue-200">Win Rate</div>
                    <div className="text-white font-medium">{getWinRate()}%</div>
                  </div>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-200">Progreso de Nivel</span>
                <span className="text-sm text-white">{userStats.experience} / 100 XP</span>
              </div>
              <Progress value={getLevelProgress()} className="h-3 bg-white/10" />
            </div>
          </CardContent>
        </Card>

        {/* Stats Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-white/10 border-white/20">
            <TabsTrigger value="overview" className="text-white data-[state=active]:bg-purple-600">
              <TrendingUp className="w-4 h-4 mr-2" />
              Resumen
            </TabsTrigger>
            <TabsTrigger value="achievements" className="text-white data-[state=active]:bg-purple-600">
              <Award className="w-4 h-4 mr-2" />
              Logros ({unlockedAchievements.length}/{achievements.length})
            </TabsTrigger>
            <TabsTrigger value="activity" className="text-white data-[state=active]:bg-purple-600">
              <Clock className="w-4 h-4 mr-2" />
              Actividad
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-blue-200">Tareas Totales</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">{userStats.totalTasks}</div>
                  <div className="text-xs text-green-400">{getCompletionRate()}% completadas</div>
                  <Progress value={getCompletionRate()} className="mt-2" />
                </CardContent>
              </Card>

              <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-blue-200">Partidas Jugadas</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">
                    {userStats.wins + userStats.draws + userStats.losses}
                  </div>
                  <div className="flex gap-2 mt-2">
                    <div className="text-xs text-green-400">{userStats.wins}V</div>
                    <div className="text-xs text-yellow-400">{userStats.draws}E</div>
                    <div className="text-xs text-red-400">{userStats.losses}D</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-blue-200">Salas</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">{userStats.totalRooms}</div>
                  <div className="text-xs text-blue-200">Salas unidas</div>
                  <Users className="w-4 h-4 text-purple-400 mt-2" />
                </CardContent>
              </Card>

              <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-blue-200">Logros</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">{unlockedAchievements.length}</div>
                  <div className="text-xs text-blue-200">de {achievements.length} desbloqueados</div>
                  <Trophy className="w-4 h-4 text-yellow-400 mt-2" />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="achievements">
            <div className="space-y-6">
              {/* Unlocked Achievements */}
              {unlockedAchievements.length > 0 && (
                <div>
                  <h3 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                    <Crown className="w-5 h-5 text-yellow-400" />
                    Logros Desbloqueados
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {unlockedAchievements.map((achievement) => (
                      <Card key={achievement.id} className="bg-white/10 backdrop-blur-sm border-yellow-500/30">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            {getAchievementIcon(achievement.icon)}
                            <Badge className="bg-yellow-500/20 text-yellow-300">
                              {achievement.category}
                            </Badge>
                          </div>
                          <CardTitle className="text-white">{achievement.title}</CardTitle>
                          <CardDescription className="text-yellow-200 text-sm">
                            {achievement.description}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="text-xs text-green-400">
                            Desbloqueado el {achievement.unlockedAt?.toLocaleDateString()}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Locked Achievements */}
              {lockedAchievements.length > 0 && (
                <div>
                  <h3 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                    <Medal className="w-5 h-5 text-gray-400" />
                    Logros por Desbloquear
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {lockedAchievements.map((achievement) => (
                      <Card key={achievement.id} className="bg-white/5 backdrop-blur-sm border-white/10 opacity-60">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            {getAchievementIcon(achievement.icon)}
                            <Badge className="bg-gray-500/20 text-gray-300">
                              {achievement.category}
                            </Badge>
                          </div>
                          <CardTitle className="text-white">{achievement.title}</CardTitle>
                          <CardDescription className="text-gray-300 text-sm">
                            {achievement.description}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-300">Progreso</span>
                              <span className="text-white">
                                {achievement.progress}/{achievement.requirement}
                              </span>
                            </div>
                            <Progress 
                              value={(achievement.progress / achievement.requirement) * 100} 
                              className="h-2 bg-white/10"
                            />
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="activity">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Actividad Reciente
                </CardTitle>
                <CardDescription className="text-blue-200">
                  Tu historial de actividad en TaskQuest
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                      <div>
                        <div className="text-white font-medium">Última sesión</div>
                        <div className="text-xs text-blue-200">Hoy</div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-400">
                      {new Date().toLocaleDateString()}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                      <div>
                        <div className="text-white font-medium">Tareas completadas hoy</div>
                        <div className="text-xs text-blue-200">Productividad</div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-400">
                      {Math.floor(Math.random() * 5)} tareas
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
                      <div>
                        <div className="text-white font-medium">Salas activas</div>
                        <div className="text-xs text-blue-200">Participación</div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-400">
                      {userStats.totalRooms} salas
                    </div>
                  </div>

                  <div className="text-center py-8">
                    <Zap className="w-16 h-16 text-yellow-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">¡Sigue así!</h3>
                    <p className="text-blue-200">
                      Tu actividad constante te ayuda a subir de nivel y desbloquear nuevos logros.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}