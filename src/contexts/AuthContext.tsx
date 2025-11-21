import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { message } from "antd";
import type { User } from "../types";
import { fetchUserProfile, login as loginService } from "../services/authService";
import { onUnauthorized, setAuthToken } from "../services/apiClient";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  loading: boolean;
  bootstrapping: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = "cm_auth";

type StoredAuth = {
  token: string;
  user: User;
};

const readStoredAuth = (): StoredAuth | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const stored = readStoredAuth();
  const [user, setUser] = useState<User | null>(stored?.user ?? null);
  const [token, setToken] = useState<string | null>(stored?.token ?? null);
  const [loading, setLoading] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);

  const persistAuth = useCallback((nextToken: string | null, nextUser: User | null) => {
    if (typeof window === "undefined") return;
    if (nextToken && nextUser) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ token: nextToken, user: nextUser })
      );
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const handleLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    persistAuth(null, null);
    setAuthToken(null);
  }, [persistAuth]);

  useEffect(() => {
    setAuthToken(token);
    onUnauthorized(token ? handleLogout : null);
  }, [token, handleLogout]);

  useEffect(() => {
    let isMounted = true;
    const bootstrap = async () => {
      if (token && !user) {
        try {
          setBootstrapping(true);
          const storedAuth = readStoredAuth();
          const userId = storedAuth?.user?.id;
          if (!userId) {
            handleLogout();
            return;
          }
          const profile = await fetchUserProfile(userId);
          if (!isMounted) return;
          setUser(profile);
          persistAuth(token, profile);
        } catch (error) {
          if (!isMounted) return;
          message.error((error as Error).message);
          handleLogout();
        } finally {
          if (isMounted) {
            setBootstrapping(false);
          }
        }
      } else {
        setBootstrapping(false);
      }
    };
    bootstrap();
    return () => {
      isMounted = false;
    };
  }, [token, user, persistAuth, handleLogout]);

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        const response = await loginService({ email, password });
        if (!response.success || !response.token || !response.user) {
          throw new Error(response.message ?? "Đăng nhập thất bại");
        }
        setToken(response.token);
        setUser(response.user);
        setAuthToken(response.token);
        persistAuth(response.token, response.user);
        message.success("Đăng nhập thành công");
      } catch (error) {
        const err = error as Error;
        message.error(err.message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [persistAuth]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      bootstrapping,
      isAuthenticated: Boolean(token),
      login,
      logout: handleLogout,
    }),
    [user, token, loading, bootstrapping, login, handleLogout]
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
};

