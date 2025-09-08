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
  Trophy, 
  Users, 
  TrendingUp, 
  Target, 
  Clock,
  Star,
  Crown,
  Medal,
  Award,
  Search,
  Filter
} from 'lucide-react';

interface PlayerStats {
  id: string;
  username: string;
  level: number;
  experience: number;
  totalXP: number;
  wins: number;
  draws: number;
  losses: number;
  completedTasks?: number;
  totalTasks?: number;
  completionRate?: number;
  totalRooms?: number;
  winRate?: number;
  joinDate?: Date;
  createdAt: Date;
}

export default function LeaderboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [globalLeaderboard, setGlobalLeaderboard] = useState<PlayerStats[]>([]);
  const [roomLeaderboard, setRoomLeaderboard] = useState<PlayerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [userRooms, setUserRooms] = useState<any[]>([]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (status === 'authenticated') {
      loadLeaderboardData();
    }
  }, [status, router]);

  const loadLeaderboardData = async () => {
    try {
      // Cargar ranking global
      const globalResponse = await fetch('/api/leaderboard?limit=50');
      const globalData = await globalResponse.json();

      if (globalResponse.ok) {
        setGlobalLeaderboard(globalData.leaderboard);
      }

      // Cargar salas del usuario
      const roomsResponse = await fetch('/api/rooms');
      const roomsData = await roomsResponse.json();

      if (roomsResponse.ok) {
        setUserRooms(roomsData.rooms);
      }
    } catch (error) {
      console.error('Error cargando datos del leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRoomLeaderboard = async (roomId: string) => {
    try {
      const response = await fetch(`/api/leaderboard?roomId=${roomId}`);
      const data = await response.json();

      if (response.ok) {
        setRoomLeaderboard(data.leaderboard);
      }
    } catch (error) {
      console.error('Error cargando ranking de la sala:', error);
    }
  };

  const getRankIcon = (rank: number) => {
    if (rank === 0) return <Crown className="w-6 h-6 text-yellow-400" />;
    if (rank === 1) return <Medal className="w-5 h-5 text-gray-400" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-orange-400" />;
    return <span className="text-lg font-bold text-gray-400">#{rank + 1}</span>;
  };

  const getRankBadgeColor = (rank: number) => {
    if (rank === 0) return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30';
    if (rank === 1) return 'bg-gray-500/20 text-gray-300 border-gray-500/30';
    if (rank === 2) return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
    if (rank < 10) return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
    return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
  };

  const filterPlayers = (players: PlayerStats[]) => {
    return players.filter(player =>
      player.username.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando ranking...</div>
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

  const filteredGlobal = filterPlayers(globalLeaderboard);
  const filteredRoom = filterPlayers(roomLeaderboard);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <Trophy className="w-8 h-8 text-yellow-400" />
              Ranking de TaskQuest
            </h1>
            <p className="text-blue-200">Los mejores jugadores de la comunidad</p>
          </div>
          <Button 
            variant="outline" 
            className="text-white border-white/20 hover:bg-white/10"
            onClick={() => router.push('/dashboard')}
          >
            Volver al Dashboard
          </Button>
        </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Buscar jugador..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-blue-200"
            />
          </div>
        </div>

        {/* Leaderboard Tabs */}
        <Tabs defaultValue="global" className="space-y-6">
          <TabsList className="bg-white/10 border-white/20">
            <TabsTrigger value="global" className="text-white data-[state=active]:bg-purple-600">
              <Trophy className="w-4 h-4 mr-2" />
              Ranking Global
            </TabsTrigger>
            {userRooms.length > 0 && (
              <TabsTrigger value="rooms" className="text-white data-[state=active]:bg-purple-600">
                <Users className="w-4 h-4 mr-2" />
                Mis Salas
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="global">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Crown className="w-5 h-5 text-yellow-400" />
                  Ranking Global
                </CardTitle>
                <CardDescription className="text-blue-200">
                  Los jugadores con más experiencia en toda la plataforma
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {filteredGlobal.slice(0, 20).map((player, index) => (
                    <div
                      key={player.id}
                      className={`flex items-center gap-4 p-4 rounded-lg border ${
                        player.id === session.user.id
                          ? 'bg-yellow-500/10 border-yellow-500/30'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {getRankIcon(index)}
                        <Avatar className="w-10 h-10">
                          <AvatarImage src="" alt={player.username} />
                          <AvatarFallback className="bg-purple-600 text-white">
                            {player.username.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium text-white">
                            {player.username}
                            {player.id === session.user.id && (
                              <Badge className="bg-blue-500/20 text-blue-300">Tú</Badge>
                            )}
                          </h3>
                          <Badge className={`text-xs ${getRankBadgeColor(index)}`}>
                            Nivel {player.level}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 mt-1 text-sm text-blue-200">
                          <span className="flex items-center gap-1">
                            <Star className="w-3 h-3 text-yellow-400" />
                            {player.totalXP} XP
                          </span>
                          <span className="flex items-center gap-1">
                            <Target className="w-3 h-3 text-green-400" />
                            {player.completedTasks} tareas
                          </span>
                          <span className="flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-purple-400" />
                            {player.winRate}% win rate
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-bold text-yellow-400">
                          #{index + 1}
                        </div>
                        <div className="text-xs text-blue-200">
                          {new Date(player.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {userRooms.length > 0 && (
            <TabsContent value="rooms">
              <div className="space-y-6">
                {/* Room Selector */}
                <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                  <CardHeader>
                    <CardTitle className="text-white">Selecciona una Sala</CardTitle>
                    <CardDescription className="text-blue-200">
                      Elige una sala para ver su ranking interno
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {userRooms.map((room) => (
                        <Button
                          key={room.id}
                          variant="outline"
                          className="text-white border-white/20 hover:bg-white/10 justify-start"
                          onClick={() => loadRoomLeaderboard(room.id)}
                        >
                          <Users className="w-4 h-4 mr-2" />
                          {room.name}
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Room Leaderboard */}
                {roomLeaderboard.length > 0 && (
                  <Card className="bg-white/10 backdrop-blur-sm border-white/20">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center gap-2">
                        <Award className="w-5 h-5 text-purple-400" />
                        Ranking de la Sala
                      </CardTitle>
                      <CardDescription className="text-blue-200">
                        Ranking de jugadores dentro de la sala seleccionada
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {filteredRoom.map((player, index) => (
                          <div
                            key={player.id}
                            className={`flex items-center gap-4 p-4 rounded-lg border ${
                              player.id === session.user.id
                                ? 'bg-yellow-500/10 border-yellow-500/30'
                                : 'bg-white/5 border-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {getRankIcon(index)}
                              <Avatar className="w-10 h-10">
                                <AvatarImage src="" alt={player.username} />
                                <AvatarFallback className="bg-purple-600 text-white">
                                  {player.username.charAt(0).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                            </div>
                            
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-medium text-white">
                                  {player.username}
                                  {player.id === session.user.id && (
                                    <Badge className="bg-blue-500/20 text-blue-300">Tú</Badge>
                                  )}
                                </h3>
                                <Badge className={`text-xs ${getRankBadgeColor(index)}`}>
                                  Nivel {player.level}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-4 mt-1 text-sm text-blue-200">
                                <span className="flex items-center gap-1">
                                  <Star className="w-3 h-3 text-yellow-400" />
                                  {player.totalXP} XP
                                </span>
                                <span className="flex items-center gap-1">
                                  <Target className="w-3 h-3 text-green-400" />
                                  {player.completedTasks}/{player.totalTasks} tareas
                                </span>
                                {player.completionRate !== undefined && (
                                  <span className="flex items-center gap-1">
                                    <TrendingUp className="w-3 h-3 text-purple-400" />
                                    {player.completionRate}% completado
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-lg font-bold text-yellow-400">
                                #{index + 1}
                              </div>
                              <div className="text-xs text-blue-200">
                                {player.joinDate && new Date(player.joinDate).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}