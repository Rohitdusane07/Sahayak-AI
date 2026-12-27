import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  apiRequest,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
  type ApiStartup,
  type ApiUser,
} from '@/lib/api';

interface AuthContextValue {
  user: ApiUser | null;
  startup: ApiStartup | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  register: (input: { name: string; email: string; password: string; companyName: string; industry?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [startup, setStartup] = useState<ApiStartup | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getAccessToken();
    if (!token && !getRefreshToken()) {
      setUser(null);
      setStartup(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ user: ApiUser; startup: ApiStartup | null }>('/auth/me');
      setUser(data.user);
      setStartup(data.startup);
    } catch {
      clearTokens();
      setUser(null);
      setStartup(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string, remember = true) => {
    const data = await apiRequest<{
      user: ApiUser;
      startup: ApiStartup | null;
      accessToken: string;
      refreshToken: string;
    }>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    setTokens(data.accessToken, data.refreshToken, remember);
    setUser(data.user);
    setStartup(data.startup);
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; password: string; companyName: string; industry?: string }) => {
      const data = await apiRequest<{
        user: ApiUser;
        startup: ApiStartup | null;
        accessToken: string;
        refreshToken: string;
      }>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(input),
      });
      setTokens(data.accessToken, data.refreshToken);
      setUser(data.user);
      setStartup(data.startup);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ refreshToken: getRefreshToken() }),
      });
    } catch {
      // ignore network error on logout
    }
    clearTokens();
    setUser(null);
    setStartup(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        startup,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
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
