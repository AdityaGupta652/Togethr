import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { configureApiAuth } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { userService } from '@/services/userService';
import type { AuthUser } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  initializing: boolean;
  register: (input: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }) => Promise<{ emailVerificationSent?: boolean }>;
  login: (input: { email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const HAS_SESSION_HINT_KEY = 'togethr_has_session';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = accessToken;

  const attemptRefresh = useCallback(async (): Promise<string | null> => {
    try {
      const result = await authService.refresh();
      tokenRef.current = result.accessToken;
      setAccessToken(result.accessToken);
      setUser(result.user);
      localStorage.setItem(HAS_SESSION_HINT_KEY, '1');
      return result.accessToken;
    } catch {
      tokenRef.current = null;
      setAccessToken(null);
      setUser(null);
      localStorage.removeItem(HAS_SESSION_HINT_KEY);
      return null;
    }
  }, []);

  useEffect(() => {
    configureApiAuth(() => tokenRef.current, attemptRefresh);

    const hasHint = localStorage.getItem(HAS_SESSION_HINT_KEY) === '1';
    if (!hasHint) {
      setInitializing(false);
      return;
    }

    attemptRefresh().finally(() => setInitializing(false));
  }, [attemptRefresh]);

  const register = useCallback(
    async (input: { email: string; password: string; username: string; displayName: string }) => {
      const res = await authService.register(input);
      tokenRef.current = res.accessToken;
      setAccessToken(res.accessToken);
      setUser(res.user);
      localStorage.setItem(HAS_SESSION_HINT_KEY, '1');
      return { emailVerificationSent: res.emailVerificationSent };
    },
    [],
  );

  const login = useCallback(async (input: { email: string; password: string }) => {
    const res = await authService.login({
      ...input,
      deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Browser' : 'Web Browser',
    });
    tokenRef.current = res.accessToken;
    setAccessToken(res.accessToken);
    setUser(res.user);
    localStorage.setItem(HAS_SESSION_HINT_KEY, '1');
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session state even if network request fails
    } finally {
      tokenRef.current = null;
      setAccessToken(null);
      setUser(null);
      localStorage.removeItem(HAS_SESSION_HINT_KEY);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!tokenRef.current) return;
    const { user: fresh } = await userService.getMe();
    setUser(fresh);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        initializing,
        register,
        login,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
