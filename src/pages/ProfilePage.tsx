import React, { useState } from 'react';
import { CheckCircle2, Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { UserRole } from '../types.ts';

export function ProfilePage() {
  const { profile, activeRole, refreshProfileUpdate } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [requestedRole, setRequestedRole] = useState<UserRole>(
    profile?.requestedRole || profile?.role || 'parent'
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    setSavedMsg('');
    try {
      await refreshProfileUpdate({
        fullName: fullName.trim(),
        phone: phone.trim(),
        department: department.trim(),
        requestedRole,
      });
      setSavedMsg('Profile settings saved to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <Avatar
          name={profile?.fullName || 'User'}
          src={profile?.photoUrl || '/src/assets/images/avatar_admin_1796132500179.jpg'}
          size="xl"
        />
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            {profile?.fullName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{profile?.email}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-blue-400 capitalize">
              <ShieldCheck className="w-3.5 h-3.5" />
              Account Role: {profile?.role}
            </span>
            <span>·</span>
            <span className="capitalize">Active View: {activeRole}</span>
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <h3 className="font-display text-base font-semibold mb-4">Personal Details</h3>
        {savedMsg && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 201-4400"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Department / Grade</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Academic Administration"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Requested Role</label>
              <select
                value={requestedRole}
                onChange={(e) => setRequestedRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="admin">Admin</option>
                <option value="teacher">Teacher</option>
                <option value="counsellor">Counsellor</option>
                <option value="parent">Parent</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </section>
    </div>
  );
}
