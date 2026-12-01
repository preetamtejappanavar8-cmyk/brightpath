import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { DataProvider } from './context/DataContext.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { LayoutShell } from './components/LayoutShell.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { StudentsPage } from './pages/StudentsPage.tsx';
import { TeachersPage } from './pages/TeachersPage.tsx';
import { AttendancePage } from './pages/AttendancePage.tsx';
import { RiskMonitoringPage } from './pages/RiskMonitoringPage.tsx';
import { FollowUpsPage } from './pages/FollowUpsPage.tsx';
import { ParentPortalPage } from './pages/ParentPortalPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { AboutProjectPage } from './pages/AboutProjectPage.tsx';
import { AppPage } from './types.ts';

function AppRouter() {
  const { firebaseUser, profile, activeRole, authReady } = useAuth();
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');

  useEffect(() => {
    if (activeRole === 'parent') {
      setCurrentPage((prev) =>
        ['parent-portal', 'notifications', 'profile', 'settings', 'about'].includes(prev)
          ? prev
          : 'parent-portal'
      );
    }
  }, [activeRole]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#1E40AF] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading BrightPath workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <AuthPages />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return activeRole === 'parent' ? (
          <ParentPortalPage />
        ) : (
          <DashboardPage onNavigate={setCurrentPage} />
        );
      case 'students':
        return activeRole === 'parent' ? <ParentPortalPage /> : <StudentsPage />;
      case 'teachers':
        return activeRole === 'admin' ? (
          <TeachersPage />
        ) : (
          <DashboardPage onNavigate={setCurrentPage} />
        );
      case 'attendance':
        return activeRole === 'admin' || activeRole === 'teacher' ? (
          <AttendancePage />
        ) : (
          <DashboardPage onNavigate={setCurrentPage} />
        );
      case 'risk-monitoring':
        return activeRole === 'parent' ? (
          <ParentPortalPage />
        ) : (
          <RiskMonitoringPage onNavigate={setCurrentPage} />
        );
      case 'follow-ups':
        return activeRole === 'parent' ? <ParentPortalPage /> : <FollowUpsPage />;
      case 'parent-portal':
        return <ParentPortalPage />;
      case 'reports':
        return activeRole === 'parent' ? <ParentPortalPage /> : <ReportsPage />;
      case 'notifications':
        return <NotificationsPage onNavigate={setCurrentPage} />;
      case 'profile':
        return <ProfilePage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutProjectPage />;
      default:
        return <DashboardPage onNavigate={setCurrentPage} />;
    }
  };

  return (
    <LayoutShell currentPage={currentPage} onNavigate={setCurrentPage}>
      {renderPage()}
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <AppRouter />
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
