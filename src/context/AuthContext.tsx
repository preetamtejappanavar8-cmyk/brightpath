import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../lib/firebase.ts';
import { ensureUserProfile, updateUserProfileRecord } from '../lib/firestoreService.ts';
import { checkIfDatabaseSeeded, seedSchoolDatabase } from '../lib/seedData.ts';
import { UserProfile, UserRole } from '../types.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  authReady: boolean;
  isSeeding: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  signInWithGoogle: (requestedRole?: UserRole) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  registerWithEmail: (params: {
    fullName: string;
    email: string;
    password: string;
    requestedRole: UserRole;
    phone?: string;
    department?: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshProfileUpdate: (
    updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'department' | 'photoUrl' | 'requestedRole'>>
  ) => Promise<void>;
  reseedDemoData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('admin');
  const [authReady, setAuthReady] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('bp_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('bp_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures in restricted iframes
    }
  }, [darkMode]);

  useEffect(() => {
    let pendingRequestedRole: UserRole | undefined;
    try {
      const saved = window.sessionStorage.getItem('bp_requested_role') as UserRole | null;
      if (saved) pendingRequestedRole = saved;
    } catch {
      // ignore
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const prof = await ensureUserProfile({
          uid: user.uid,
          email: user.email || '',
          fullName: user.displayName || user.email?.split('@')[0] || 'User',
          photoUrl: user.photoURL || '/src/assets/images/avatar_admin_1796132500179.jpg',
          requestedRole: pendingRequestedRole,
        });
        setProfile(prof);
        setActiveRole(prof.role);

        // Auto-seed demo school dataset on initial admin sign-in if database is empty
        if (
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ||
          prof.role === 'admin'
        ) {
          const alreadySeeded = await checkIfDatabaseSeeded();
          if (!alreadySeeded) {
            setIsSeeding(true);
            await seedSchoolDatabase(user.uid, prof.fullName);
            setIsSeeding(false);
          }
        }
      } catch (err) {
        console.error('Profile initialization error:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const signInWithGoogle = async (requestedRole?: UserRole) => {
    if (requestedRole) {
      try {
        window.sessionStorage.setItem('bp_requested_role', requestedRole);
      } catch {
        // ignore
      }
    }
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return { ok: true };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          message:
            'Email/Password sign-in is not enabled in Firebase Console yet. Please use "Sign in with Google" below (active now), or enable Email/Password under Firebase Console → Authentication → Sign-in method.',
        };
      }
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to sign in.',
      };
    }
  };

  const registerWithEmail = async (params: {
    fullName: string;
    email: string;
    password: string;
    requestedRole: UserRole;
    phone?: string;
    department?: string;
  }) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, { displayName: params.fullName.trim() });
      const prof = await ensureUserProfile({
        uid: cred.user.uid,
        email: params.email.trim(),
        fullName: params.fullName.trim(),
        requestedRole: params.requestedRole,
        phone: params.phone,
        department: params.department,
      });
      setProfile(prof);
      setActiveRole(prof.role);
      return { ok: true };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          message:
            'Email/Password registration is not enabled in Firebase Console yet. Click "Continue with Google" to create your profile immediately, or enable Email/Password in Firebase Console → Authentication.',
        };
      }
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to register account.',
      };
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  const refreshProfileUpdate = async (
    updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'department' | 'photoUrl' | 'requestedRole'>>
  ) => {
    if (!firebaseUser || !profile) return;
    await updateUserProfileRecord(firebaseUser.uid, updates);
    setProfile({ ...profile, ...updates });
  };

  const reseedDemoData = async () => {
    if (!firebaseUser || !profile) return;
    setIsSeeding(true);
    try {
      await seedSchoolDatabase(firebaseUser.uid, profile.fullName);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        activeRole,
        setActiveRole,
        authReady,
        isSeeding,
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        logout,
        refreshProfileUpdate,
        reseedDemoData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
