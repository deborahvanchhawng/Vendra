import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('vendra_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setBusiness(data.business);
    } catch {
      localStorage.removeItem('vendra_token');
      setUser(null);
      setBusiness(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('vendra_token', data.token);
    setUser(data.user);
    setBusiness(data.business);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('vendra_token', data.token);
    setUser(data.user);
    setBusiness(data.business);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('vendra_token');
    setUser(null);
    setBusiness(null);
  };

  const formatMoney = useCallback(
    (amount) => {
      const num = Number(amount) || 0;
      if (business?.currency === 'USD') {
        return `$${num.toLocaleString('en-US')}`;
      }
      return `₹${num.toLocaleString('en-IN')}`;
    },
    [business?.currency]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        business,
        setUser,
        setBusiness,
        loading,
        login,
        register,
        logout,
        refreshSession: loadSession,
        formatMoney,
        isManager: user?.role === 'manager',
        isEmployee: user?.role === 'employee',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
