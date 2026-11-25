import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api.js';

const AuthContext = createContext(null);

// Master Data Akun Bawaan Koridor Balunijuk UBB - Pangkalpinang (Sinkron dengan DB)
const PRESET_ACCOUNTS = {
  customer: [
    {
      id: 1,
      role: 'customer',
      full_name: 'Rizky Pratama (Mahasiswa UBB)',
      phone_number: '081278901234',
    },
  ],
  mechanic: [
    {
      id: 1,
      role: 'mechanic',
      full_name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
      phone_number: '081271829301',
      status_active: 'SIAGA',
    },
    {
      id: 2,
      role: 'mechanic',
      full_name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
      phone_number: '081368904412',
      status_active: 'SIAGA',
    },
    {
      id: 3,
      role: 'mechanic',
      full_name: 'Pos Montir 3 - Gabek Dua (Ahiung)',
      phone_number: '082175261096',
      status_active: 'SIAGA',
    },
    {
      id: 4,
      role: 'mechanic',
      full_name: 'Pos Montir 4 - Pangkalpinang Pusat (Adil)',
      phone_number: '081274996753',
      status_active: 'SIAGA',
    },
  ],
  admin: [
    {
      id: 999,
      role: 'admin',
      full_name: 'Admin Dispatch GIS Bangka',
      phone_number: '081100001111',
    },
  ],
};

function normalizeDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Migrasi otomatis akun pelanggan lama yang nomornya sempat bentrok dengan Pos Montir 1
function sanitizeCachedUser(parsedUser) {
  if (!parsedUser || typeof parsedUser !== 'object') return null;
  if (
    parsedUser.role === 'customer' &&
    normalizeDigits(parsedUser.phone_number) === '081271829301'
  ) {
    return {
      ...parsedUser,
      phone_number: '081278901234',
    };
  }
  return parsedUser;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('titikkunci_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return sanitizeCachedUser(parsed);
      } catch (e) {
        return null;
      }
    }
    // Guest-First: pelanggan publik tidak di-auto-login sebagai akun demo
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
      const cleanUser = sanitizeCachedUser(userData);
      setUser(cleanUser);
      setToken(jwtToken);
      return { success: true, user: cleanUser };
    } catch (error) {
      const presetPool = PRESET_ACCOUNTS[role] || [];
      const matchedPreset = presetPool.find(
        (acc) => normalizeDigits(acc.phone_number) === cleanPhone
      );
      if (matchedPreset) {
        setUser(matchedPreset);
        setToken(`local_token_${role}_${matchedPreset.id}`);
        return { success: true, user: matchedPreset };
      }

      if (role === 'customer') {
        const localUsers = JSON.parse(
          localStorage.getItem('titikkunci_registered_users') || '[]'
        );
        const matchedLocal = localUsers.find(
          (acc) => normalizeDigits(acc.phone_number) === cleanPhone
        );
        if (matchedLocal) {
          setUser(matchedLocal);
          setToken(`local_token_customer_${matchedLocal.id}`);
          return { success: true, user: matchedLocal };
        }
      }

      const message =
        error.response?.data?.message ||
        'Nomor telepon belum terdaftar untuk peran tersebut.';
      return { success: false, message };
    } finally {
      setLoading(false);
    }
  };

  const register = async (fullName, phoneNumber, partnerType = 'mechanic', location = {}) => {
    setLoading(true);
    const cleanPhone = normalizeDigits(phoneNumber);
    const role = partnerType === 'shop' ? 'shop' : 'mechanic';

    try {
      const response = await authAPI.register({
        full_name: fullName.trim(),
        phone_number: cleanPhone,
        partner_type: partnerType,
        location,
      });
      const { user: userData, token: jwtToken } = response.data;
      setUser(userData);
      setToken(jwtToken);
      return { success: true, user: userData };
    } catch (error) {
      if (!error.response) {
        const newLocalUser = {
          id: Date.now(),
          role,
          full_name: fullName.trim(),
          phone_number: cleanPhone,
          address: location.address || '',
          lat: location.lat,
          lng: location.lng,
          status_active: role === 'mechanic' ? 'SIAGA' : undefined,
        };
        const existing = JSON.parse(
          localStorage.getItem('titikkunci_registered_users') || '[]'
        );
        localStorage.setItem(
          'titikkunci_registered_users',
          JSON.stringify([...existing, newLocalUser])
        );
        setUser(newLocalUser);
        setToken(`local_token_${role}_${newLocalUser.id}`);
        return { success: true, user: newLocalUser };
      }

      const message =
        error.response?.data?.message || 'Gagal mendaftar akun mitra.';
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

  const quickSwitch = async (newRole, phone, name, customId = null) => {
    const resolvedId =
      customId !== null ? Number(customId) : newRole === 'admin' ? 999 : 1;

    const updated = sanitizeCachedUser({
      id: resolvedId,
      role: newRole,
      full_name: name,
      phone_number: normalizeDigits(phone),
      status_active: newRole === 'mechanic' ? 'SIAGA' : undefined,
    });
    setUser(updated);
    setToken(`demo_token_${newRole}_${resolvedId}`);

    // Saat backend aktif, tukar token demo dengan JWT asli agar aksi Admin
    // (mis. toggle status toko) tetap tersimpan di database.
    try {
      const response = await authAPI.login({
        phone_number: normalizeDigits(phone),
        role: newRole,
      });
      if (response.data?.token) {
        setToken(response.data.token);
      }
    } catch (e) {
      // Backend offline — token demo lokal tetap dipakai.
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