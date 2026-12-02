import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { refreshAccessToken, setAccessToken, setOnSessionExpired } from '../api/client';
import { authApi } from '../api/endpoints';
import type { ResolvedThemeKey, UserProfile } from '../types/api';

interface AuthContextValue {
  user: UserProfile | null;
  accessToken: string | null;
  initializing: boolean;
  resolvedTheme: ResolvedThemeKey;
  setResolvedTheme: (theme: ResolvedThemeKey) => void;
  loginWithTokens: (user: UserProfile, accessToken: string) => Promise<UserProfile>;
  refreshProfile: () => Promise<UserProfile | null>;
  updateProfile: (patch: Parameters<typeof authApi.updateMe>[0]) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [resolvedTheme, setResolvedThemeState] = useState<ResolvedThemeKey>('soft');

  const applyTheme = useCallback((theme: ResolvedThemeKey) => {
    setResolvedThemeState(theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setUser(null);
    applyTheme('soft');
  }, [applyTheme]);

  useEffect(() => {
    setOnSessionExpired(clearSession);
    return () => setOnSessionExpired(null);
  }, [clearSession]);

  const hydrateUser = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.user);
    if (res.user.role !== 'patient') {
      applyTheme('staff');
    } else if (res.user.themePreference && res.user.themePreference !== 'auto') {
      applyTheme(res.user.themePreference);
    }
    return res.user;
  }, [applyTheme]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const refreshed = await refreshAccessToken();
        if (!cancelled && refreshed) {
          setToken(refreshed);
          await hydrateUser();
        }
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clearSession, hydrateUser]);

  const loginWithTokens = useCallback(
    async (basicUser: UserProfile, accessToken: string) => {
      setAccessToken(accessToken);
      setToken(accessToken);
      setUser(basicUser);
      try {
        return await hydrateUser();
      } catch {
        return basicUser;
      }
    },
    [hydrateUser]
  );

  const refreshProfile = useCallback(async () => {
    try {
      return await hydrateUser();
    } catch {
      return null;
    }
  }, [hydrateUser]);

  const updateProfile = useCallback(
    async (patch: Parameters<typeof authApi.updateMe>[0]) => {
      const res = await authApi.updateMe(patch);
      setUser(prev => ({ ...prev, ...res.user }));
      if (res.user.themePreference && res.user.themePreference !== 'auto') {
        applyTheme(res.user.themePreference);
      } else if (res.user.themePreference === 'auto') {
        applyTheme('soft');
      }
      return res.user;
    },
    [applyTheme]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore logout transport error; always clear local state
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken: token,
        initializing,
        resolvedTheme,
        setResolvedTheme: applyTheme,
        loginWithTokens,
        refreshProfile,
        updateProfile,
        logout,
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
