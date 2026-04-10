import { createBrowserRouter, Navigate } from 'react-router';
import { Login } from './pages/Login';
import { StaffDashboard } from './pages/StaffDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import { CreateRoom } from './pages/CreateRoom';
import { StudentRoom } from './pages/StudentRoom';
import { ProtectedRoute } from './components/ProtectedRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Login />,
  },
  {
    path: '/staff',
    element: (
      <ProtectedRoute requiredRole="staff">
        <StaffDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/staff/create-room',
    element: (
      <ProtectedRoute requiredRole="staff">
        <CreateRoom />
      </ProtectedRoute>
    ),
  },
  {
    path: '/student',
    element: (
      <ProtectedRoute requiredRole="student">
        <StudentDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/student/room/:roomKey',
    element: (
      <ProtectedRoute requiredRole="student">
        <StudentRoom />
      </ProtectedRoute>
    ),
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
