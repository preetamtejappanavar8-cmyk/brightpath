import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarCheck2,
  ClipboardList,
  GraduationCap,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings as SettingsIcon,
  Sun,
  User,
  Users,
  UserSquare2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { AppPage, UserRole } from '../types.ts';
import { Avatar } from './Avatar.tsx';

interface LayoutShellProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'teacher', 'counsellor'] },
  { id: 'students', label: 'Students', icon: Users, roles: ['admin', 'teacher', 'counsellor'] },
  { id: 'teachers', label: 'Teachers', icon: UserSquare2, roles: ['admin'] },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck2, roles: ['admin', 'teacher'] },
  { id: 'risk-monitoring', label: 'Dropout Risk', icon: AlertTriangle, roles: ['admin', 'teacher', 'counsellor'] },
  { id: 'follow-ups', label: 'Follow-ups', icon: ClipboardList, roles: ['admin', 'teacher', 'counsellor'] },
  { id: 'parent-portal', label: 'Parent Portal', icon: Home, roles: ['admin', 'teacher', 'counsellor', 'parent'] },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['admin', 'teacher', 'counsellor'] },
  { id: 'notifications', label: 'Notifications', icon: Bell, roles: ['admin', 'teacher', 'counsellor', 'parent'] },
  { id: 'profile', label: 'My Profile', icon: User, roles: ['admin', 'teacher', 'counsellor', 'parent'] },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, roles: ['admin', 'teacher', 'counsellor', 'parent'] },
  { id: 'about', label: 'About Project', icon: Info, roles: ['admin', 'teacher', 'counsellor', 'parent'] },
];

const PAGE_TITLES: Record<AppPage, string> = {
  dashboard: 'Executive Overview',
  students: 'Student Directory',
  teachers: 'Faculty & Teachers',
  attendance: 'Daily Attendance',
  'risk-monitoring': 'Early-Warning Risk Monitor',
  'follow-ups': 'Follow-up & Counselling',
  'parent-portal': 'Parent & Family Portal',
  reports: 'Reports & Analytics',
  notifications: 'Notification Centre',
  profile: 'User Profile',
  settings: 'System Settings',
  about: 'About Project',
};

export function LayoutShell({ currentPage, onNavigate, children }: LayoutShellProps) {
  const { profile, activeRole, setActiveRole, darkMode, toggleDarkMode, logout, isSeeding } =
    useAuth();
  const { notifications } = useSchoolData();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(activeRole));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleRoleChange = (role: UserRole) => {
    setActiveRole(role);
    if (role === 'parent') {
      onNavigate('parent-portal');
    } else if (currentPage === 'teachers' && role !== 'admin') {
      onNavigate('dashboard');
    } else if (currentPage === 'parent-portal') {
      onNavigate('dashboard');
    }
  };

  const renderSidebarLinks = (isMobile: boolean) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active = currentPage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onNavigate(item.id);
              if (isMobile) setMobileOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              active
                ? 'bg-[#1E40AF] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.id === 'notifications' && unreadCount > 0 && (
              <span
                className={`font-mono tabular-nums text-xs px-1.5 py-0.5 rounded ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                }`}
              >
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[256px] lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E40AF] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap">
            BrightPath
          </span>
        </div>

        {renderSidebarLinks(false)}

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1E40AF] text-white flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="font-display font-bold text-lg">BrightPath</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarLinks(true)}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[256px] flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">BrightPath</span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-display font-semibold text-base text-[#0F172A] dark:text-white truncate">
                {PAGE_TITLES[currentPage]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {profile?.role === 'admin' && (
              <div className="hidden md:flex items-center gap-2">
                <label
                  htmlFor="role-view-select"
                  className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap"
                >
                  View as
                </label>
                <select
                  id="role-view-select"
                  value={activeRole}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                >
                  <option value="admin">Admin</option>
                  <option value="teacher">Teacher</option>
                  <option value="counsellor">Counsellor</option>
                  <option value="parent">Parent</option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Avatar
                name={profile?.fullName || 'User'}
                src={profile?.photoUrl || '/src/assets/images/avatar_admin_1796132500179.jpg'}
                size="sm"
              />
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-[#0F172A] dark:text-white leading-none truncate max-w-[120px]">
                  {profile?.fullName || 'School User'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize mt-0.5">
                  {activeRole}
                </p>
              </div>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {isSeeding && (
            <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-sm text-blue-800 dark:text-blue-200">
              Setting up initial fictional school records, classes, and attendance histories in
              Firestore...
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
