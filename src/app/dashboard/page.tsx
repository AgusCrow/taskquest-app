'use client';

import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Gamepad2, Trophy, Users, Plus, LogOut, Settings, Activity } from 'lucide-react';

interface Room {
  id: string;
  name: string;
  code: string;
  maxPlayers: number;
  isPrivate: boolean;
  creatorId: string;
  _count?: {
    members: number;
  };
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'loading') return;
    
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated') {
      // Simular carga de datos de salas para evitar errores de API
      const mockRooms: Room[] = [
        {
          id: '1',
          name: 'Sala de Estudio',
          code: 'STUDY123',
          maxPlayers: 4,
          isPrivate: false,
          creatorId: session.user.id,
          _count: { members: 3 }
        },
        {
          id: '2',
          name: 'Equipo de Trabajo',
          code: 'WORK456',
          maxPlayers: 5,
          isPrivate: true,
          creatorId: '2',
          _count: { members: 2 }
        }
      ];
      
      setRooms(mockRooms);
      setLoading(false);
    }
  }, [status, session, router]);

  const getLevelProgress = (experience: number, level: number) => {
    // Cada nivel requiere 100 * nivel de experiencia
    const currentLevelXP = level * 100;
    return (experience / currentLevelXP) * 100;
  };

  const getWinRate = () => {
    if (!session?.user) return 0;
    const totalGames = session.user.wins + session.user.draws + session.user.losses;
    return totalGames > 0 ? Math.round((session.user.wins / totalGames) * 100) : 0;
  };

  const handleSignOut = () => {
    signOut({ callbackUrl: '/' });
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando...</div>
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="w-16 h-16 border-4 border-yellow-400">
                <AvatarImage src="" alt={session.user.username} />
                <AvatarFallback className="bg-purple-600 text-white text-xl">
                  {session.user.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <Badge className="absolute -bottom-2 -right-2 bg-yellow-500 text-black">
                Nivel {session.user.level}
              </Badge>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">{session.user.username}</h1>
              <p className="text-blue-200">Bienvenido de vuelta a TaskQuest</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="text-white border-white/20 hover:bg-white/10">
              <Settings className="w-4 h-4 mr-2" />
              Configuración
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="text-white border-white/20 hover:bg-white/10"
              onClick={handleSignOut}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Cerrar Sesión
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="bg-white/10 backdrop-blur-sm border-white/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-blue-200">Nivel</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{session.user.level}</div>
              <Progress value={getLevelProgress(session.user.experience, session.user.level)} className="mt-2" />
              <p className="text-xs text-blue-200 mt-1">{session.user.experience} XP</p>
            </CardContent>
          </Card>

          <Card className="bg-white/10 backdrop-blur-sm border-white/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-blue-200">Total XP</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{session.user.totalXP}</div>
              <Trophy className="w-4 h-4 text-yellow-400 mt-2" />
            </CardContent>
          </Card>

          <Card className="bg-white/10 backdrop-blur-sm border-white/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-blue-200">Victorias</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{session.user.wins}</div>
              <p className="text-xs text-green-400 mt-1">{getWinRate()}% win rate</p>
            </CardContent>
          </Card>

          <Card className="bg-white/10 backdrop-blur-sm border-white/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-blue-200">Partidas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{session.user.wins + session.user.draws + session.user.losses}</div>
              <Activity className="w-4 h-4 text-purple-400 mt-2" />
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="rooms" className="space-y-6">
          <TabsList className="bg-white/10 border-white/20">
            <TabsTrigger value="rooms" className="text-white data-[state=active]:bg-purple-600">
              <Users className="w-4 h-4 mr-2" />
              Mis Salas
            </TabsTrigger>
            <TabsTrigger value="create" className="text-white data-[state=active]:bg-purple-600">
              <Plus className="w-4 h-4 mr-2" />
              Crear Sala
            </TabsTrigger>
            <TabsTrigger value="join" className="text-white data-[state=active]:bg-purple-600">
              <Gamepad2 className="w-4 h-4 mr-2" />
              Unirse a Sala
            </TabsTrigger>
          </TabsList>

          <TabsContent value="rooms">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => (
                <Card key={room.id} className="bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/20 transition-colors">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-white">{room.name}</CardTitle>
                      {room.isPrivate && (
                        <Badge variant="secondary" className="bg-orange-500/20 text-orange-300">
                          Privada
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="text-blue-200">
                      Código: {room.code}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-blue-300" />
                        <span className="text-sm text-blue-200">
                          {room._count?.members || 0}/{room.maxPlayers} jugadores
                        </span>
                      </div>
                      <Button 
                        size="sm" 
                        className="bg-purple-600 hover:bg-purple-700"
                        onClick={() => alert(`Entrando a la sala: ${room.name}`)}
                      >
                        Entrar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="create">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white">Crear Nueva Sala</CardTitle>
                <CardDescription className="text-blue-200">
                  Crea una nueva sala para jugar con tus amigos
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Nombre de la Sala</label>
                    <input
                      type="text"
                      placeholder="Mi Sala de TaskQuest"
                      className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Máximo de Jugadores</label>
                    <select className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white">
                      <option value="2">2 Jugadores</option>
                      <option value="3">3 Jugadores</option>
                      <option value="4">4 Jugadores</option>
                      <option value="5">5 Jugadores</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="private" className="rounded" />
                    <label htmlFor="private" className="text-sm text-white">Sala Privada</label>
                  </div>
                  <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={() => alert('Función de crear sala próximamente')}>
                    <Plus className="w-4 h-4 mr-2" />
                    Crear Sala
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="join">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white">Unirse a una Sala</CardTitle>
                <CardDescription className="text-blue-200">
                  Ingresa el código de la sala a la que quieres unirte
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-white mb-2 block">Código de la Sala</label>
                    <input
                      type="text"
                      placeholder="Ej: STUDY123"
                      className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white placeholder:text-blue-200 uppercase"
                    />
                  </div>
                  <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={() => alert('Función de unirse a sala próximamente')}>
                    <Gamepad2 className="w-4 h-4 mr-2" />
                    Unirse a Sala
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}