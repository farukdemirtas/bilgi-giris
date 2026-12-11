import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from "react";
import { hubApi, setHubToken, getHubToken } from "./api";

type AuthContextValue = {
  user: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(() => (getHubToken() ? sessionStorage.getItem("tekgiris-user") : null));

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      async login(username, password) {
        const r = await hubApi<{ token: string; user: string }>("/auth/login", {
          method: "POST",
          json: { username: username.trim(), password },
        });
        setHubToken(r.token);
        sessionStorage.setItem("tekgiris-user", r.user);
        setUser(r.user);
      },
      logout() {
        setHubToken(null);
        sessionStorage.removeItem("tekgiris-user");
        setUser(null);
      },
    }),
    [user]
  );

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth AuthProvider dışında kullanıldı");
  return ctx;
}
