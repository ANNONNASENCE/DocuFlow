import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, loadToken, saveToken, setUnauthorizedHandler } from './api/client';
import type { Role, User } from './api/types';

type Ctx = {
  user: User | null; booting: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (v: { name: string; email: string; password: string; dept: string }) => Promise<void>;
  logout: () => Promise<void>;
  can: (...roles: Role[]) => boolean;
};
const AuthCtx = createContext<Ctx>(null as never);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);

  const logout = useCallback(async () => { await saveToken(null); setUser(null); qc.clear(); }, [qc]);
  useEffect(() => setUnauthorizedHandler(() => void logout()), [logout]);
  useEffect(() => {
    (async () => {
      try { if (await loadToken()) setUser((await api<{ user: User }>('GET', '/auth/me')).user); }
      catch { await saveToken(null); }
      finally { setBooting(false); }
    })();
  }, []);

  const enter = async (r: { token: string; user: User }) => { await saveToken(r.token); setUser(r.user); };
  const value = useMemo<Ctx>(() => ({
    user, booting, logout,
    login: async (email, password) => enter(await api('POST', '/auth/login', { email, password })),
    register: async (v) => enter(await api('POST', '/auth/register', v)),
    can: (...roles) => !!user && roles.includes(user.role),
  }), [user, booting, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
