import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as authService from '../services/authService';
import type { LoginResult } from '../services/authService';

interface AuthContextValue {
  user: string | null;
  mustSetCredentials: boolean;
  login: (username: string, password: string) => Promise<LoginResult>;
  setCredentials: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<string | null>(authService.getCurrentUser());
  const [mustSetCredentials, setMustSetCredentials] = useState(false);

  const login = useCallback(async (username: string, password: string) => {
    const result = await authService.login(username, password);
    if (result === 'SUCCESS' || result === 'MUST_SET_CREDENTIALS') {
      setUser(authService.getCurrentUser());
      setMustSetCredentials(result === 'MUST_SET_CREDENTIALS');
    }
    return result;
  }, []);

  const setCredentials = useCallback(async (username: string, password: string) => {
    await authService.setCredentials(username, password);
    setUser(authService.getCurrentUser());
    setMustSetCredentials(false);
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
    setMustSetCredentials(false);
  }, []);

  const value = useMemo(() => ({ user, mustSetCredentials, login, setCredentials, logout }), [user, mustSetCredentials, login, setCredentials, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
