import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { useRooms } from '../contexts/RoomContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { LogOut, DoorOpen, FileText } from 'lucide-react';
import { toast } from 'sonner';

export function StudentDashboard() {
  const { user, logout } = useAuth();
  const { getRoom } = useRooms();
  const navigate = useNavigate();
  const [roomKey, setRoomKey] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();

    if (!roomKey.trim()) {
      toast.error('Please enter a room key');
      return;
    }

    if (roomKey.length !== 6) {
      toast.error('Room key must be 6 digits');
      return;
    }

    const room = getRoom(roomKey);
    if (!room) {
      toast.error('Room not found. Please check the room key.');
      return;
    }

    navigate(`/student/room/${roomKey}`);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="mb-1">Student Dashboard</h1>
            <p className="text-sm text-muted-foreground">Welcome, {user?.name}</p>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="size-4 mr-2" />
            Logout
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Join Room Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DoorOpen className="size-5" />
                Join a Room
              </CardTitle>
              <CardDescription>
                Enter the 6-digit room key provided by your instructor
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleJoinRoom} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="roomKey">Room Key</Label>
                  <Input
                    id="roomKey"
                    type="text"
                    placeholder="000000"
                    value={roomKey}
                    onChange={(e) => setRoomKey(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    maxLength={6}
                    className="bg-input-background text-2xl tracking-widest text-center"
                  />
                </div>
                <Button type="submit" className="w-full">
                  Join Room
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Instructions Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-5" />
                Instructions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex gap-3">
                <div className="bg-primary text-primary-foreground rounded-full size-6 flex items-center justify-center shrink-0 text-xs">
                  1
                </div>
                <p>Get the 6-digit room key from your instructor</p>
              </div>
              <div className="flex gap-3">
                <div className="bg-primary text-primary-foreground rounded-full size-6 flex items-center justify-center shrink-0 text-xs">
                  2
                </div>
                <p>Enter the room key above and click "Join Room"</p>
              </div>
              <div className="flex gap-3">
                <div className="bg-primary text-primary-foreground rounded-full size-6 flex items-center justify-center shrink-0 text-xs">
                  3
                </div>
                <p>Upload your answers to each question sequentially</p>
              </div>
              <div className="flex gap-3">
                <div className="bg-primary text-primary-foreground rounded-full size-6 flex items-center justify-center shrink-0 text-xs">
                  4
                </div>
                <p>Submit your responses before the deadline</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
