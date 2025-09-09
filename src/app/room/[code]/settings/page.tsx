'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Settings, 
  Users, 
  Shield, 
  LogOut, 
  ArrowLeft,
  Save,
  Trash2,
  Crown,
  UserPlus,
  UserMinus,
  AlertTriangle
} from 'lucide-react';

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
    joinedAt: string;
  }>;
  _count: {
    members: number;
  };
}

export default function RoomSettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const roomCode = params.code as string;
  
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  
  const [roomSettings, setRoomSettings] = useState({
    name: '',
    maxPlayers: '4',
    isPrivate: false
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
      const response = await fetch(`/api/rooms/${roomCode}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error cargando sala');
      }

      setRoom(data.room);
      setRoomSettings({
        name: data.room.name,
        maxPlayers: data.room.maxPlayers.toString(),
        isPrivate: data.room.isPrivate
      });
    } catch (error) {
      console.error('Error cargando datos de la sala:', error);
      setError('Error cargando datos de la sala');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!room) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/rooms/${roomCode}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roomSettings)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error actualizando configuración');
      }

      setRoom(data.room);
      setSuccess('Configuración actualizada exitosamente');
    } catch (error) {
      console.error('Error actualizando configuración:', error);
      setError(error instanceof Error ? error.message : 'Error actualizando configuración');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async (memberId: string, userId: string) => {
    if (!confirm('¿Estás seguro de que quieres eliminar a este miembro de la sala?')) {
      return;
    }

    try {
      const response = await fetch(`/api/rooms/${roomCode}/members/${memberId}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error eliminando miembro');
      }

      // Recargar datos de la sala
      await loadRoomData();
      setSuccess('Miembro eliminado exitosamente');
    } catch (error) {
      console.error('Error eliminando miembro:', error);
      setError(error instanceof Error ? error.message : 'Error eliminando miembro');
    }
  };

  const handleDeleteRoom = async () => {
    if (!confirm('¿Estás seguro de que quieres eliminar esta sala? Esta acción no se puede deshacer.')) {
      return;
    }

    try {
      const response = await fetch(`/api/rooms/${roomCode}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error eliminando sala');
      }

      alert('Sala eliminada exitosamente');
      router.push('/dashboard');
    } catch (error) {
      console.error('Error eliminando sala:', error);
      setError(error instanceof Error ? error.message : 'Error eliminando sala');
    }
  };

  const handleLeaveRoom = async () => {
    if (!confirm('¿Estás seguro de que quieres abandonar esta sala?')) {
      return;
    }

    try {
      // Find the current user's membership
      const membership = room?.members.find(m => m.userId === session?.user?.id);
      if (!membership) {
        throw new Error('No eres miembro de esta sala');
      }

      const response = await fetch(`/api/rooms/${roomCode}/members/${membership.id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error abandonando sala');
      }

      alert('Has abandonado la sala exitosamente');
      router.push('/dashboard');
    } catch (error) {
      console.error('Error abandonando sala:', error);
      setError(error instanceof Error ? error.message : 'Error abandonando sala');
    }
  };

  const isCreator = room?.creatorId === session?.user?.id;

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Cargando configuración...</div>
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
            <Button 
              variant="outline" 
              size="sm" 
              className="text-white border-white/20 hover:bg-white/10"
              onClick={() => router.push(`/room/${roomCode}`)}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Volver
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                <Settings className="w-8 h-8 text-yellow-400" />
                Configuración de Sala
              </h1>
              <p className="text-blue-200">{room.name} - Código: {room.code}</p>
            </div>
          </div>
          <div className="flex gap-2">
            {isCreator ? (
              <Button 
                variant="outline" 
                size="sm" 
                className="text-red-300 border-red-500/30 hover:bg-red-500/20"
                onClick={handleDeleteRoom}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Eliminar Sala
              </Button>
            ) : (
              <Button 
                variant="outline" 
                size="sm" 
                className="text-orange-300 border-orange-500/30 hover:bg-orange-500/20"
                onClick={handleLeaveRoom}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Abandonar Sala
              </Button>
            )}
          </div>
        </div>

        {/* Error and Success Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/20 border border-red-500/30 rounded-lg">
            <div className="flex items-center gap-2 text-red-200">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-green-500/20 border border-green-500/30 rounded-lg">
            <div className="text-green-200">{success}</div>
          </div>
        )}

        {/* Settings Tabs */}
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="bg-white/10 border-white/20">
            <TabsTrigger value="general" className="text-white data-[state=active]:bg-purple-600">
              <Settings className="w-4 h-4 mr-2" />
              General
            </TabsTrigger>
            <TabsTrigger value="members" className="text-white data-[state=active]:bg-purple-600">
              <Users className="w-4 h-4 mr-2" />
              Miembros
            </TabsTrigger>
            {isCreator && (
              <TabsTrigger value="danger" className="text-white data-[state=active]:bg-red-600">
                <AlertTriangle className="w-4 h-4 mr-2" />
                Peligro
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="general">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white">Configuración General</CardTitle>
                <CardDescription className="text-blue-200">
                  Modifica la configuración básica de la sala
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Nombre de la Sala</label>
                  <Input
                    type="text"
                    value={roomSettings.name}
                    onChange={(e) => setRoomSettings({ ...roomSettings, name: e.target.value })}
                    className="bg-white/10 border-white/20 text-white placeholder:text-blue-200"
                    disabled={!isCreator}
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Máximo de Jugadores</label>
                  <select 
                    value={roomSettings.maxPlayers}
                    onChange={(e) => setRoomSettings({ ...roomSettings, maxPlayers: e.target.value })}
                    className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-md text-white disabled:opacity-50"
                    disabled={!isCreator}
                  >
                    <option value="2">2 Jugadores</option>
                    <option value="3">3 Jugadores</option>
                    <option value="4">4 Jugadores</option>
                    <option value="5">5 Jugadores</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="private" 
                    checked={roomSettings.isPrivate}
                    onChange={(e) => setRoomSettings({ ...roomSettings, isPrivate: e.target.checked })}
                    className="rounded"
                    disabled={!isCreator}
                  />
                  <label htmlFor="private" className="text-sm text-white">Sala Privada</label>
                </div>

                {isCreator && (
                  <Button 
                    onClick={handleSaveSettings}
                    disabled={saving}
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? 'Guardando...' : 'Guardar Cambios'}
                  </Button>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="members">
            <Card className="bg-white/10 backdrop-blur-sm border-white/20">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Miembros de la Sala
                </CardTitle>
                <CardDescription className="text-blue-200">
                  {room.members.length} de {room.maxPlayers} miembros
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {room.members.map((member) => (
                    <div key={member.id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <Avatar className="w-10 h-10">
                            <AvatarImage src="" alt={member.user.username} />
                            <AvatarFallback className="bg-purple-600 text-white">
                              {member.user.username.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          {member.userId === room.creatorId && (
                            <Crown className="absolute -bottom-1 -right-1 w-4 h-4 text-yellow-400" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium text-white">{member.user.username}</h3>
                            {member.userId === room.creatorId && (
                              <Badge className="text-xs bg-yellow-500/20 text-yellow-300">
                                Creador
                              </Badge>
                            )}
                            {member.userId === session.user.id && (
                              <Badge className="text-xs bg-blue-500/20 text-blue-300">
                                Tú
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-blue-200">
                            Miembro desde {new Date(member.joinedAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      
                      {isCreator && member.userId !== session.user.id && (
                        <Button 
                          variant="outline"
                          size="sm"
                          className="text-red-300 border-red-500/30 hover:bg-red-500/20"
                          onClick={() => handleRemoveMember(member.id, member.userId)}
                        >
                          <UserMinus className="w-3 h-3 mr-1" />
                          Eliminar
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {isCreator && (
            <TabsContent value="danger">
              <Card className="bg-white/10 backdrop-blur-sm border-red-500/30">
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                    Zona de Peligro
                  </CardTitle>
                  <CardDescription className="text-red-200">
                    Estas acciones son permanentes y no se pueden deshacer
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                    <h3 className="font-medium text-white mb-2">Eliminar Sala</h3>
                    <p className="text-sm text-red-200 mb-4">
                      Esto eliminará permanentemente la sala y todas las tareas asociadas. 
                      Todos los miembros perderán acceso a la sala.
                    </p>
                    <Button 
                      variant="destructive"
                      onClick={handleDeleteRoom}
                      className="bg-red-600 hover:bg-red-700 text-white"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Eliminar Sala Permanentemente
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}