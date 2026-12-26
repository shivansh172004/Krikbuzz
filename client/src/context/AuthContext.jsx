
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
  try {
    const savedUser = localStorage.getItem("krikbuzz_user");
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    localStorage.removeItem("krikbuzz_user");
    localStorage.removeItem("krikbuzz_token");
    return null;
  }
});

  const [token, setToken] = useState(() => {
    return localStorage.getItem("krikbuzz_token");
  });

  const [authLoading, setAuthLoading] = useState(false);

  const login = async (email, password) => {
    setAuthLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
      });

      const { token: newToken, user: loggedInUser } = response.data;

      localStorage.setItem("krikbuzz_token", newToken);
      localStorage.setItem(
        "krikbuzz_user",
        JSON.stringify(loggedInUser)
      );

      setToken(newToken);
      setUser(loggedInUser);

      return loggedInUser;
    } finally {
      setAuthLoading(false);
    }
  };

  const signup = async (name, email, password) => {
    setAuthLoading(true);

    try {
      const response = await api.post("/auth/signup", {
        name,
        email,
        password,
      });

      return response.data;
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = useCallback(() => {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");

    setToken(null);
    setUser(null);
  }, []);

  // Automatically logout when the backend rejects the JWT.
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener(
      "krikbuzz:unauthorized",
      handleUnauthorized
    );

    return () => {
      window.removeEventListener(
        "krikbuzz:unauthorized",
        handleUnauthorized
      );
    };
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authLoading,
        isAuthenticated: Boolean(token && user),
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
