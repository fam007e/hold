import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Plus, LayoutDashboard, LogOut, Lock } from 'lucide-react';
import { AuthProvider } from '@/lib/AuthProvider';
import { isFirebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/hooks/useAuth';
import { HoldsProvider } from '@/lib/HoldsProvider';
import { NotificationProvider } from '@/lib/NotificationProvider';
import { useOverdueCheck } from '@/hooks/useOverdueCheck';
import { Dashboard, HoldDetail, NewHold, Login, Signup } from '@/pages';
import { ProjectSite } from '@/pages/ProjectSite';
import { BrandLogo } from '@/components';
import './App.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-loading">
        <div className="app-loading__spinner" />
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function Navigation() {
  const location = useLocation();
  const { user, isLocked, lockVault, logout } = useAuth();

  if (!user) return null;

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <nav className="nav">
      <div className="nav__inner">
        <Link to="/" className="nav__logo">
          <BrandLogo size={26} className="nav__logo-icon" />
          <span className="nav__logo-text">HOLD</span>
        </Link>

        <div className="nav__links">
          <Link
            to="/"
            className={`nav__link ${location.pathname === '/' ? 'nav__link--active' : ''}`}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </Link>
        </div>

        <div className="nav__right">
          <Link to="/new" className="nav__add">
            <Plus size={20} />
            <span>New Hold</span>
          </Link>

          {!isLocked && (
            <button onClick={lockVault} className="nav__logout" title="Lock vault" aria-label="Lock vault">
              <Lock size={18} />
            </button>
          )}

          <button onClick={handleLogout} className="nav__logout" title="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </nav>
  );
}


function AppRoutes() {
  // Activate background overdue check
  useOverdueCheck();
  const location = useLocation();

  return (
    <div className="app-layout">
      <Navigation />
      <main className="app-content">
        <div key={location.pathname} className="page-transition">
          <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Protected routes */}
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/hold/:id" element={
            <ProtectedRoute>
              <HoldDetail />
            </ProtectedRoute>
          } />
          <Route path="/new" element={
            <ProtectedRoute>
              <NewHold />
            </ProtectedRoute>
          } />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function App() {
  if (!isFirebaseConfigured) {
    return <ProjectSite />;
  }

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <NotificationProvider>
          <HoldsProvider>
            <AppRoutes />
          </HoldsProvider>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
