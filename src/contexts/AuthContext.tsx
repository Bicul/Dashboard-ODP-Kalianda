import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserRole } from '../types/odp';

const ADMIN_HASH_STORAGE_KEY = 'biznet_odp_admin_hash_v1';
const SESSION_ROLE_STORAGE_KEY = 'biznet_odp_role_session_v1';

interface AuthContextValue {
  isAuthenticated: boolean;
  role: UserRole;
  isAdmin: boolean;
  isAuthReady: boolean;
  hasAdminPassword: boolean;
  authError: string;
  clearAuthError: () => void;
  enterAsKaryawan: () => void;
  setupAdminPassword: (password: string) => Promise<boolean>;
  loginAsAdmin: (password: string) => Promise<boolean>;
  changeAdminPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function hashSecret(secret: string, salt: string): Promise<string> {
  const input = `${salt}:${secret}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `${salt}$${hex}`;
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `${salt}$fallback_${(h1 >>> 0).toString(16)}`;
}

async function verifySecret(secret: string, storedHash: string): Promise<boolean> {
  const idx = storedHash.indexOf('$');
  if (idx === -1) return false;
  const salt = storedHash.slice(0, idx);
  const candidate = await hashSecret(secret, salt);
  return candidate === storedHash;
}

function generateSalt(): string {
  return `adm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminHash, setAdminHash] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ADMIN_HASH_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [sessionRole, setSessionRole] = useState<UserRole | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_ROLE_STORAGE_KEY);
      if (saved === 'admin' || saved === 'karyawan') return saved;
      return null;
    } catch {
      return null;
    }
  });

  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    // Prevent stale admin session if admin hash was cleared
    if (sessionRole === 'admin' && !adminHash) {
      setSessionRole(null);
      try {
        localStorage.removeItem(SESSION_ROLE_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    setIsAuthReady(true);
  }, [sessionRole, adminHash]);

  const saveSessionRole = useCallback((nextRole: UserRole | null) => {
    setSessionRole(nextRole);
    try {
      if (nextRole) {
        localStorage.setItem(SESSION_ROLE_STORAGE_KEY, nextRole);
      } else {
        localStorage.removeItem(SESSION_ROLE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  const enterAsKaryawan = useCallback(() => {
    setAuthError('');
    saveSessionRole('karyawan');
  }, [saveSessionRole]);

  const setupAdminPassword = async (password: string): Promise<boolean> => {
    setAuthError('');
    const clean = password.trim();
    if (clean.length < 4) {
      setAuthError('Sandi Admin minimal 4 karakter.');
      return false;
    }
    const nextHash = await hashSecret(clean, generateSalt());
    setAdminHash(nextHash);
    try {
      localStorage.setItem(ADMIN_HASH_STORAGE_KEY, nextHash);
    } catch {
      // ignore
    }
    saveSessionRole('admin');
    return true;
  };

  const loginAsAdmin = async (password: string): Promise<boolean> => {
    setAuthError('');
    const clean = password.trim();
    if (!clean) {
      setAuthError('Masukkan sandi Admin terlebih dahulu.');
      return false;
    }
    if (!adminHash) {
      return setupAdminPassword(clean);
    }
    const ok = await verifySecret(clean, adminHash);
    if (!ok) {
      setAuthError('Sandi Admin salah. Silakan coba lagi.');
      return false;
    }
    saveSessionRole('admin');
    return true;
  };

  const changeAdminPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (adminHash) {
      const valid = await verifySecret(currentPassword.trim(), adminHash);
      if (!valid) {
        return { ok: false, error: 'Sandi Admin saat ini tidak sesuai.' };
      }
    }
    const cleanNew = newPassword.trim();
    if (cleanNew.length < 4) {
      return { ok: false, error: 'Sandi Admin baru minimal 4 karakter.' };
    }
    const nextHash = await hashSecret(cleanNew, generateSalt());
    setAdminHash(nextHash);
    try {
      localStorage.setItem(ADMIN_HASH_STORAGE_KEY, nextHash);
    } catch {
      // ignore
    }
    return { ok: true };
  };

  const logout = useCallback(() => {
    setAuthError('');
    saveSessionRole(null);
  }, [saveSessionRole]);

  const isAuthenticated = sessionRole !== null;
  const role: UserRole = sessionRole === 'admin' ? 'admin' : 'karyawan';
  const isAdmin = sessionRole === 'admin';

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        role,
        isAdmin,
        isAuthReady,
        hasAdminPassword: Boolean(adminHash),
        authError,
        clearAuthError,
        enterAsKaryawan,
        setupAdminPassword,
        loginAsAdmin,
        changeAdminPassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
