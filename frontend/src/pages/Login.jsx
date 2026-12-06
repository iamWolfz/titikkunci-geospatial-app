import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { ArrowRight, Phone, CheckCircle, AlertCircle } from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';

export default function Login({ setActivePage }) {
  const { login, loading } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState('mechanic');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const redirectTimerRef = useRef(null);

  const handleRoleTabChange = (selectedRole) => {
    setRole(selectedRole);
    setErrorMessage('');
    setPhoneNumber('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!phoneNumber.trim()) {
      setErrorMessage('Nomor telepon wajib diisi.');
      return;
    }

    const res = await login(phoneNumber, role);
    if (res.success) {
      setSuccessMessage(`Berhasil masuk sebagai ${res.user?.full_name || 'Pengguna'}! Mengalihkan...`);
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = setTimeout(() => {
        if (role === 'mechanic') {
          setActivePage('mechanic');
        } else if (role === 'admin') {
          setActivePage('admin');
        } else {
          setActivePage('customer');
        }
      }, 600);
    } else {
      setErrorMessage(res.message);
    }
  };

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  return (
    <div className="max-w-md mx-auto py-4 sm:py-8">
      <div className="bg-white border-2 border-zinc-900 rounded-lg shadow-md overflow-hidden">
        {/* Header dua-warna */}
        <div className="bg-zinc-900 text-white px-6 sm:px-8 py-6 text-center">
          <div className="flex justify-center mb-3">
            <BrandLogo size="lg" showWordmark={false} variant="dark" />
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">
            Masuk ke TitikKunci
          </h2>
          <p className="text-xs text-zinc-300 mt-1">
            Layanan Montir Darurat Pangkalpinang - Kampus UBB Balunijuk
          </p>
        </div>
        <div className="p-6 sm:p-8">

        {/* Role Toggle Selector — khusus Mitra & Admin GIS */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-lg mb-6">
          <button
            type="button"
            onClick={() => handleRoleTabChange('mechanic')}
            className={`py-2.5 px-1 text-xs font-bold rounded-md transition-colors ${
              role === 'mechanic'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Montir
          </button>
          <button
            type="button"
            onClick={() => handleRoleTabChange('admin')}
            className={`py-2.5 px-1 text-xs font-bold rounded-md transition-colors ${
              role === 'admin'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Admin GIS
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3.5 rounded-lg bg-red-50 text-red-800 text-xs flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 p-3.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2 font-medium">
            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-800 mb-1.5">
              Nomor WhatsApp / Telepon
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Contoh: 08xxxxxxxxxx"
                className="w-full pl-10 pr-4 py-3 bg-concrete border border-zinc-300 rounded-md text-zinc-900 placeholder-zinc-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <p className="text-[11px] text-zinc-500 mt-1.5">
              {role === 'mechanic'
                ? 'Nomor pos montir terdaftar di koridor Balunijuk - Pangkalpinang.'
                : 'Akun operator pusat monitoring spasial TitikKunci.'}
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-lg font-bold text-sm text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <span>Memproses Otentikasi...</span>
            ) : (
              <>
                <span>Masuk Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Link to Register */}
        <div className="mt-5 text-center text-xs text-zinc-600">
          Belum punya akun mitra?{' '}
          <button
            type="button"
            onClick={() => setActivePage('register')}
            className="text-red-600 hover:text-red-700 font-bold underline transition-colors"
          >
            Daftar Mitra Bengkel/Toko
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}