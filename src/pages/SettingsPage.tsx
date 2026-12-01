import { useState } from 'react';
import { CheckCircle2, Database, Moon, RefreshCw, Shield, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSchoolData } from '../context/DataContext.tsx';
import { updateUserRoleByAdmin } from '../lib/firestoreService.ts';
import { UserRole } from '../types.ts';

export function SettingsPage() {
  const { profile, activeRole, setActiveRole, darkMode, toggleDarkMode, reseedDemoData, isSeeding } =
    useAuth();
  const { users } = useSchoolData();
  const [statusMsg, setStatusMsg] = useState('');

  const handleReseed = async () => {
    setStatusMsg('');
    await reseedDemoData();
    setStatusMsg('Demo school records refreshed in Firestore.');
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Appearance */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">Appearance &amp; Theme</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Switch between bright light surface mode and high-contrast dark mode.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleDarkMode}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-[#1E40AF]" />}
          {darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        </button>
      </section>

      {/* Role View Switcher for Admins */}
      {profile?.role === 'admin' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#7C3AED]" />
            <h2 className="font-display text-base font-semibold">
              Role Perspective Switcher (Demo &amp; Verification)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Preview the application interface as any of the four system roles using live Firestore
            data.
          </p>
          <div className="flex flex-wrap gap-2">
            {(['admin', 'teacher', 'counsellor', 'parent'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setActiveRole(r)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                  activeRole === r
                    ? 'bg-[#1E40AF] text-white border-[#1E40AF]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {r} View
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Admin User Role Management */}
      {profile?.role === 'admin' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Registered User Access Control</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Requested Role</th>
                  <th className="py-2.5">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 pr-4 font-medium">{u.fullName}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{u.email}</td>
                    <td className="py-3 pr-4 text-xs capitalize">{u.requestedRole || u.role}</td>
                    <td className="py-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          updateUserRoleByAdmin(u.uid, e.target.value as UserRole, 'active')
                        }
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="admin">admin</option>
                        <option value="teacher">teacher</option>
                        <option value="counsellor">counsellor</option>
                        <option value="parent">parent</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Database Demo Data Seeder */}
      {profile?.role === 'admin' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#1E40AF]" />
                <h2 className="font-display text-base font-semibold">
                  Fictional School Dataset Control
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Seed or restore the 12 fictional students, 6 classes, 5 teachers, 14-day
                attendance histories, risk assessments, follow-up cases, and counselling records.
              </p>
            </div>
            <button
              type="button"
              disabled={isSeeding}
              onClick={handleReseed}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isSeeding ? 'animate-spin' : ''}`} />
              {isSeeding ? 'Seeding...' : 'Restore Demo Data'}
            </button>
          </div>
          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{statusMsg}</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
