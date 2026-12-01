import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { resolveAssetPath } from '../lib/assets.ts';
import { UserRole } from '../types.ts';

export function AuthPages() {
  const { signInWithGoogle, signInWithEmail, registerWithEmail, darkMode, toggleDarkMode } =
    useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requestedRole, setRequestedRole] = useState<UserRole>('teacher');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [policySummary, setPolicySummary] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle(mode === 'register' ? requestedRole : undefined);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'your domain';
        setErrorMsg(
          `This domain (${host}) is not authorized for Firebase Google Sign-In yet. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Google sign-in popup was closed or blocked.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckPasswordPolicy = async (pw: string) => {
    setPassword(pw);
    if (mode !== 'register' || pw.length < 3) {
      setPolicySummary(null);
      return;
    }
    const localValid =
      pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw);
    try {
      const resp = await fetch('/api/auth/validate-password-policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setPolicySummary(
          data.valid
            ? 'Strong password verified (server scrypt policy passed)'
            : 'Use 8+ chars with uppercase, lowercase, and a number'
        );
        return;
      }
    } catch {
      // Static host fallback below
    }
    setPolicySummary(
      localValid
        ? 'Strong password verified'
        : 'Use 8+ chars with uppercase, lowercase, and a number'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid institutional or personal email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg('Full name is required for registration.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await signInWithEmail(email, password);
        if (!res.ok) setErrorMsg(res.message || 'Sign-in failed.');
      } else {
        const res = await registerWithEmail({
          fullName,
          email,
          password,
          requestedRole,
          phone,
          department,
        });
        if (!res.ok) setErrorMsg(res.message || 'Registration failed.');
        else setInfoMsg('Account registered and signed in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#1E40AF] text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight">BrightPath</span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${mode === 'login' ? 'text-[#1E40AF] dark:text-blue-400 font-semibold' : 'hover:text-slate-900 dark:hover:text-white'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${mode === 'register' ? 'text-[#1E40AF] dark:text-blue-400 font-semibold' : 'hover:text-slate-900 dark:hover:text-white'}`}
            >
              Register Account
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left editorial campus panel */}
        <section className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[420px] flex flex-col justify-end">
          <img
            src={resolveAssetPath('/src/assets/images/login_campus_hero_1796132500772.jpg')}
            alt="Students and teachers walking across BrightPath secondary school campus"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-900/55 to-slate-900/20" />
          <div className="relative z-10 p-8 text-white space-y-5">
            <p className="text-xs font-medium tracking-wide text-blue-200">
              Student Continuity &amp; Early Intervention Platform
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold leading-tight text-balance">
              Spot attendance decline early. Coordinate care before students fall behind.
            </h1>
            <p className="text-sm text-slate-200 max-w-xl leading-relaxed">
              BrightPath unifies daily attendance tracking, transparent rule-based risk indicators,
              counsellor follow-up workflows, and parent communication in one secure workspace.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15">
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold">4 Roles</p>
                <p className="text-xs text-slate-300">Admin · Teacher · Counsellor · Parent</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold">3 Tiers</p>
                <p className="text-xs text-slate-300">Transparent Attendance Rules</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold">Real-Time</p>
                <p className="text-xs text-slate-300">Firestore Cloud Sync</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right authentication card */}
        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
                  {mode === 'login' ? 'Sign in to BrightPath' : 'Create School Account'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {mode === 'login'
                    ? 'Access your role-based student continuity workspace.'
                    : 'Register for staff or parent portal access (admin-verified roles).'}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="mb-5 p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mb-5 p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {/* Primary Google Sign-In */}
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleAuth}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-[#1E40AF] hover:bg-blue-800 text-white font-medium text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {mode === 'login' ? 'Sign in with Google' : 'Continue with Google Account'}
              </span>
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white dark:bg-slate-900 px-3 text-slate-400">
                  Or use institutional email &amp; password
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Ananya Rao"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Requested Role
                    </label>
                    <select
                      value={requestedRole}
                      onChange={(e) => setRequestedRole(e.target.value as UserRole)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                    >
                      <option value="teacher">Teacher</option>
                      <option value="counsellor">Counsellor</option>
                      <option value="parent">Parent / Guardian</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@school.edu"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => handleCheckPasswordPolicy(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {policySummary && mode === 'register' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{policySummary}</p>
                )}
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 201-4400"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Department / Grade
                      </label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Student Welfare / Grade 9"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 dark:bg-[#7C3AED] hover:bg-slate-800 dark:hover:bg-violet-700 text-white font-medium text-sm transition-colors disabled:opacity-60 cursor-pointer"
              >
                {mode === 'login' ? (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Sign In with Email</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Register Account</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
              <p className="font-medium text-slate-700 dark:text-slate-300">
                Role-Based Access &amp; Demo Walkthrough
              </p>
              <p>
                Sign in with Google as the project administrator to load the seeded 12-student
                school dataset and switch live between Admin, Teacher, Counsellor, and Parent
                portals from the top navigation bar.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
