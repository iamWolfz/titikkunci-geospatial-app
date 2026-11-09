import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('titikkunci_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    // Default demo user: Rizky Pratama (Customer)
    return {
      id: 1,
      role: 'customer',
      full_name: 'Rizky Pratama (Mahasiswa UBB)',
      phone_number: '081271829301',
    };
  });

  const [token, setToken] = useState(() => localStorage.getItem('titikkunci_token') || 'demo_token_init');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      localStorage.setItem('titikkunci_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('titikkunci_user');
    }
    if (token) {
      localStorage.setItem('titikkunci_token', token);
    } else {
      localStorage.removeItem('titikkunci_token');
    }
  }, [user, token]);

  const login = async (phoneNumber, role = 'customer') => {
    setLoading(true);
    try {
      const response = await authAPI.login({ phone_number: phoneNumber, role });
      const { user: userData, token: jwtToken } = response.data;
      setUser(userData);
      setToken(jwtToken);
      return { success: true, user: userData };
    } catch (error) {
      console.error('Login error:', error);
      const message = error.response?.data?.message || 'Nomor telepon tidak valid atau belum terdaftar.';
      return { success: false, message };
    } finally {
      setLoading(false);
    }
  };

  const register = async (fullName, phoneNumber) => {
    setLoading(true);
    try {
      const response = await authAPI.register({ full_name: fullName, phone_number: phoneNumber });
      const { user: userData, token: jwtToken } = response.data;
      setUser(userData);
      setToken(jwtToken);
      return { success: true, user: userData };
    } catch (error) {
      console.error('Register error:', error);
      const message = error.response?.data?.message || 'Gagal mendaftar akun pelanggan.';
      return { success: false, message };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('titikkunci_user');
    localStorage.removeItem('titikkunci_token');
  };

  const quickSwitch = (newRole, phone, name) => {
    const updated = {
      id: newRole === 'admin' ? 999 : newRole === 'mechanic' ? 1 : 1,
      role: newRole,
      full_name: name,
      phone_number: phone,
      status_active: newRole === 'mechanic' ? 'SIAGA' : undefined,
    };
    setUser(updated);
    setToken(`demo_token_${newRole}`);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        quickSwitch,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
