
import React, {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react';

import { api, tokenStore } from '../lib/api.js';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }

    api.me()
      .then(data => {
        setUser(data);
      })
      .catch(error => {
        console.error('Session check failed:', error);

        tokenStore.clear();
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = async credentials => {
    const data = await api.login(credentials);

    tokenStore.set(data.token);
    setUser(data.user);

    return data.user;
  };

  const register = async values => {
    const data = await api.register(values);

    tokenStore.set(data.token);
    setUser(data.user);

    return data.user;
  };

  const logout = async () => {
    try {
      if (tokenStore.get()) {
        await api.logout();
      }
    } finally {
      tokenStore.clear();
      setUser(null);
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    setUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
