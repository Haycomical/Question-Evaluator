import { RouterProvider } from 'react-router';
import { AuthProvider } from './contexts/AuthContext';
import { RoomProvider } from './contexts/RoomContext';
import { router } from './routes';
import { Toaster } from './components/ui/sonner';

export default function App() {
  return (
    <div className="dark">
      <AuthProvider>
        <RoomProvider>
          <RouterProvider router={router} />
          <Toaster />
        </RoomProvider>
      </AuthProvider>
    </div>
  );
}
