import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CnaLayout } from './designs/CnaLayout';
import { DesignSwitcherShell } from './designs/DesignSwitcherShell';
import { EventEnrollPage } from './pages/EventEnrollPage';
import { EventManagePage } from './pages/EventManagePage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Cargando sesión...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EventsPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/events/:eventId/enroll" element={<EventEnrollPage />} />
      <Route
        path="/my-registrations"
        element={
          <ProtectedRoute>
            <MyRegistrationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/events/:eventId/manage"
        element={
          <ProtectedRoute>
            <EventManagePage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <DesignSwitcherShell
          classicApp={
            <CnaLayout>
              <AppRoutes />
            </CnaLayout>
          }
        />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
