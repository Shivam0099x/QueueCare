import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  broadcastLogout,
  broadcastToken,
  refreshAccessToken,
  setAccessToken,
  setOnRemoteLogout,
  setOnSessionExpired,
  setOnTokenRefreshed,
} from '../api/client';
import { authApi } from '../api/endpoints';
import type { ResolvedThemeKey, UserProfile } from '../types/api';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: UserProfile | null;
  accessToken: string | null;
  authStatus: AuthStatus;
  initializing: boolean;
  resolvedTheme: ResolvedThemeKey;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  setResolvedTheme: (theme: ResolvedThemeKey) => void;
  loginWithTokens: (user: UserProfile, accessToken: string) => Promise<UserProfile>;
  refreshProfile: () => Promise<UserProfile | null>;
  updateProfile: (patch: Parameters<typeof authApi.updateMe>[0]) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Module-level restore promise prevents React StrictMode double-effects from issuing two refresh rotations.
let initialRestorePromise: Promise<{ user: UserProfile; token: string } | null> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [resolvedTheme, setResolvedThemeState] = useState<ResolvedThemeKey>('soft');
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const applyTheme = useCallback((theme: ResolvedThemeKey) => {
    setResolvedThemeState(theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, []);

  const clearSession = useCallback(
    (showExpiredBanner = false) => {
      setAccessToken(null);
      setToken(null);
      setUser(null);
      setAuthStatus('unauthenticated');
      applyTheme('soft');
      if (showExpiredBanner) {
        setSessionExpiredMessage('Your session ended. Please sign in again.');
      }
    },
    [applyTheme]
  );

  useEffect(() => {
    setOnSessionExpired(() => clearSession(true));
    setOnTokenRefreshed(newToken => setToken(newToken));
    setOnRemoteLogout(() => clearSession(false));
    return () => {
      setOnSessionExpired(null);
      setOnTokenRefreshed(null);
      setOnRemoteLogout(null);
    };
  }, [clearSession]);

  const hydrateUser = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.user);
    setAuthStatus('authenticated');
    if (res.user.role !== 'patient') {
      applyTheme('staff');
    } else if (res.user.themePreference && res.user.themePreference !== 'auto') {
      applyTheme(res.user.themePreference);
    }
    return res.user;
  }, [applyTheme]);

  useEffect(() => {
    let active = true;

    if (!initialRestorePromise) {
      initialRestorePromise = (async () => {
        const refreshed = await refreshAccessToken();
        if (!refreshed) return null;
        try {
          const meRes = await authApi.me();
          return { user: meRes.user, token: refreshed };
        } catch {
          return null;
        }
      })();
    }

    initialRestorePromise
      .then(restored => {
        if (!active) return;
        if (restored) {
          setAccessToken(restored.token);
          setToken(restored.token);
          setUser(restored.user);
          setAuthStatus('authenticated');
          if (restored.user.role !== 'patient') {
            applyTheme('staff');
          } else if (restored.user.themePreference && restored.user.themePreference !== 'auto') {
            applyTheme(restored.user.themePreference);
          }
        } else {
          clearSession(false);
        }
      })
      .catch(() => {
        if (active) clearSession(false);
      });

    return () => {
      active = false;
    };
  }, [applyTheme, clearSession]);

  const loginWithTokens = useCallback(
    async (basicUser: UserProfile, accessToken: string) => {
      initialRestorePromise = null;
      setSessionExpiredMessage(null);
      setAccessToken(accessToken);
      setToken(accessToken);
      broadcastToken(accessToken);
      setUser(basicUser);
      setAuthStatus('authenticated');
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
    initialRestorePromise = null;
    setSessionExpiredMessage(null);
    try {
      await authApi.logout();
    } catch {
      // ignore transport errors; always clear local state
    } finally {
      broadcastLogout();
      clearSession(false);
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken: token,
        authStatus,
        initializing: authStatus === 'loading',
        resolvedTheme,
        sessionExpiredMessage,
        clearSessionExpiredMessage: () => setSessionExpiredMessage(null),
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
