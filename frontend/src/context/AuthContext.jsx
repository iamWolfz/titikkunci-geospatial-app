import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api.js';

const AuthContext = createContext(null);

function normalizeDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('titikkunci_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed && typeof parsed === 'object' ? parsed : null;
      } catch (e) {
        return null;
      }
    }
    // Guest-First: pelanggan publik tidak di-auto-login sebagai akun simulasi.
    return null;
  });

  const [token, setToken] = useState(() => localStorage.getItem('titikkunci_token') || null);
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
    const cleanPhone = normalizeDigits(phoneNumber);

    try {
      const response = await authAPI.login({ phone_number: cleanPhone, role });
      const { user: userData, token: jwtToken } = response.data;
      if (!userData || !jwtToken) {
        return {
          success: false,
          message: 'Server tidak mengembalikan sesi JWT yang valid.',
        };
      }
      setUser(userData);
      setToken(jwtToken);
      return { success: true, user: userData };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        (error.code === 'ECONNABORTED'
          ? 'Server backend tidak merespons (timeout). Pastikan backend aktif.'
          : 'Nomor telepon belum terdaftar untuk peran tersebut.');
      return { success: false, message };
    } finally {
      setLoading(false);
    }
  };

  const register = async (fullName, phoneNumber, partnerType = 'mechanic', location = {}, partnerPlan = 'reguler') => {
    setLoading(true);
    const cleanPhone = normalizeDigits(phoneNumber);
    const role = partnerType === 'shop' ? 'shop' : 'mechanic';

    try {
      const response = await authAPI.register({
        full_name: fullName.trim(),
        phone_number: cleanPhone,
        partner_type: partnerType,
        partner_plan: partnerPlan,
        location,
      });
      const { user: userData, token: jwtToken } = response.data;
      setUser(userData);
      setToken(jwtToken);
      return { success: true, user: userData };
    } catch (error) {
      // Jangan buat akun lokal palsu saat backend merespons error (mis. 404/409/500).
      // Fallback lokal hanya untuk kondisi backend benar-benar tidak bisa dihubungi.
      if (!error.response) {
        const isTimeout = error?.code === 'ECONNABORTED';
        const message = isTimeout
          ? 'Server backend tidak merespons (timeout). Pastikan backend aktif lalu coba lagi.'
          : 'Tidak dapat terhubung ke server backend. Pastikan backend TitikKunci berjalan.';
        return { success: false, message };
      }

      const data = error.response?.data;
      const backendMessage =
        (data && typeof data === 'object' && data.message) ||
        (typeof data === 'string' && !data.trim().startsWith('<') ? data : null);

      const status = error.response?.status;
      const message =
        backendMessage ||
        (status === 404
          ? 'Endpoint pendaftaran tidak ditemukan (404). Pastikan server backend aktif dan route /api/auth/register tersedia.'
          : status
          ? `Pendaftaran gagal (HTTP ${status}).`
          : 'Gagal mendaftar akun mitra.');
      return { success: false, message };
    } finally {
      setLoading(false);
    }
  };

  const hasRole = (...roles) => Boolean(user && roles.includes(user.role));

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('titikkunci_user');
    localStorage.removeItem('titikkunci_token');
  };

  // Ganti peran/akun selalu memakai JWT asli dari backend. Tidak ada token demo
  // atau identitas lokal yang dipalsukan saat backend menolak.
  const quickSwitch = async (newRole, phone) => {
    setLoading(true);
    try {
      const response = await authAPI.login({
        phone_number: normalizeDigits(phone),
        role: newRole,
      });
      const { user: userData, token: jwtToken } = response.data || {};
      if (!userData || !jwtToken) {
        return {
          success: false,
          message: 'Server tidak mengembalikan sesi JWT yang valid.',
        };
      }
      setUser(userData);
      setToken(jwtToken);
      return { success: true, user: userData };
    } catch (error) {
      return {
        success: false,
        message:
          error.response?.data?.message ||
          'Gagal masuk. Pastikan akun mitra terdaftar di backend.',
      };
    } finally {
      setLoading(false);
    }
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
        hasRole,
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