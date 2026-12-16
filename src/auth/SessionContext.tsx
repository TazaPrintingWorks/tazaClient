import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient, type SessionUser } from "../lib/api";

interface SessionContextValue {
  user: SessionUser | null;
  isRestoring: boolean;
  restoreError: string | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<SessionUser>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const clearSession = useCallback(() => {
    apiClient.clearAccessToken();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    apiClient.setSessionExpiredHandler(clearSession);

    void apiClient
      .restoreSession()
      .then((restoredUser) => {
        if (active) setUser(restoredUser);
      })
      .catch((error: unknown) => {
        if (active) {
          setRestoreError(
            error instanceof Error
              ? error.message
              : "Could not restore the previous session.",
          );
        }
      })
      .finally(() => {
        if (active) setIsRestoring(false);
      });

    return () => {
      active = false;
      apiClient.setSessionExpiredHandler(null);
    };
  }, [clearSession]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    setRestoreError(null);
    const signedInUser = await apiClient.login(identifier, password);
    setUser(signedInUser);
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await apiClient.request<{ user: SessionUser }>("/auth/me");
    setUser(response.user);
    return response.user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiClient.logout();
    } catch (error) {
      setRestoreError(
        error instanceof Error ? error.message : "Could not complete sign out with the server.",
      );
      throw error;
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, isRestoring, restoreError, signIn, signOut, refreshUser }),
    [user, isRestoring, restoreError, signIn, signOut, refreshUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession must be used inside SessionProvider.");
  }
  return session;
}
