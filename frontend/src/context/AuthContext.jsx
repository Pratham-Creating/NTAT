import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);
const USER_CACHE_KEY = 'ntat_cached_user_v1';

function readCachedUser() {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  try {
    if (user) {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? readCachedUser() : null));
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    const token = getToken();
    if (!token) {
      writeCachedUser(null);
      setUser(null);
      setLoading(false);
      return;
    }

    api
      .me()
      .then((res) => {
        setUser(res.user);
        writeCachedUser(res.user);
      })
      .catch((err) => {
        // Keep token on transient network/server errors; only clear on 401 Unauthorized.
        if (err?.status === 401) {
          setToken('');
          writeCachedUser(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function setSession(token, nextUser) {
    if (token) {
      setToken(token);
    }
    if (nextUser) {
      writeCachedUser(nextUser);
      setUser(nextUser);
    }
  }

  function refreshUser(nextUser) {
    if (!nextUser) return;
    writeCachedUser(nextUser);
    setUser(nextUser);
  }

  async function login(identifier, password) {
    const res = await api.login(identifier, password);
    setSession(res.token, res.user);
    return res.user;
  }

  async function register(payload) {
    const res = await api.register(payload);
    setSession(res.token, res.user);
    return res.user;
  }

  async function updateProfile(payload) {
    const res = await api.updateMe(payload);
    refreshUser(res.user);
    return res.user;
  }

  function logout() {
    setToken('');
    writeCachedUser(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        setSession,
        refreshUser,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
