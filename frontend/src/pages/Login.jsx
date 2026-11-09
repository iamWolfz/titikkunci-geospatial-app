import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Wrench, Bike, ShieldCheck, ArrowRight, Phone, CheckCircle, AlertCircle } from 'lucide-react';

export default function Login({ setActivePage }) {
  const { login, loading } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('081271829301');
  const [role, setRole] = useState('customer');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!phoneNumber) {
      setErrorMessage('Nomor telepon wajib diisi.');
      return;
    }

    const res = await login(phoneNumber, role);
    if (res.success) {
      setSuccessMessage('Login berhasil! Mengalihkan ke dashboard...');
      setTimeout(() => {
        if (role === 'mechanic') {
          setActivePage('mechanic');
        } else if (role === 'admin') {
          setActivePage('admin');
        } else {
          setActivePage('customer');
        }
      }, 700);
    } else {
      setErrorMessage(res.message);
    }
  };

  const handleQuickFill = (phone, selectedRole) => {
    setPhoneNumber(phone);
    setRole(selectedRole);
    setErrorMessage('');
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-sm">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 shadow-lg shadow-red-500/30 mb-3">
            <Wrench className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">Masuk ke TitikKunci</h2>
          <p className="text-xs text-slate-400 mt-1">
            Layanan Montir Darurat Pangkalpinang - Kampus UBB Balunijuk
          </p>
        </div>

        {/* Role Toggle Selector */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900/80 rounded-2xl border border-slate-700 mb-6">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`py-2 px-1 text-xs font-semibold rounded-xl transition ${
              role === 'customer'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Pelanggan
          </button>
          <button
            type="button"
            onClick={() => setRole('mechanic')}
            className={`py-2 px-1 text-xs font-semibold rounded-xl transition ${
              role === 'mechanic'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Montir
          </button>
          <button
            type="button"
            onClick={() => setRole('admin')}
            className={`py-2 px-1 text-xs font-semibold rounded-xl transition ${
              role === 'admin'
                ? 'bg-blue-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Admin GIS
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-red-900/30 border border-red-700/50 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-900/30 border border-emerald-700/50 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nomor WhatsApp / Telepon
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Contoh: 081271829301"
                className="w-full pl-9 pr-4 py-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition"
                required
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {role === 'customer'
                ? 'Gunakan nomor WhatsApp aktif untuk koordinasi dengan montir darurat.'
                : role === 'mechanic'
                ? 'Nomor montir terdaftar di posko Pangkalpinang/Balunijuk.'
                : 'Akun operator pusat monitoring spasial TitikKunci.'}
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 transition shadow-lg shadow-red-900/40 flex items-center justify-center gap-2 disabled:opacity-50"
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

        {/* Quick Demo Credentials */}
        <div className="mt-6 pt-5 border-t border-slate-700/60">
          <p className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-2.5 text-center">
            Akun Siap Pakai (Database SQL):
          </p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleQuickFill('081271829301', 'customer')}
              className="w-full p-2 rounded-xl bg-slate-900/60 hover:bg-slate-700/60 border border-slate-700/50 text-left text-xs text-slate-300 flex items-center justify-between transition"
            >
              <div>
                <span className="font-bold text-white">Rizky Pratama</span>
                <span className="text-[11px] text-slate-400 block">Pelanggan Mahasiswa (081271829301)</span>
              </div>
              <span className="text-[10px] bg-red-950 text-red-300 px-2 py-0.5 rounded border border-red-800">
                Gunakan
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFill('081368123456', 'mechanic')}
              className="w-full p-2 rounded-xl bg-slate-900/60 hover:bg-slate-700/60 border border-slate-700/50 text-left text-xs text-slate-300 flex items-center justify-between transition"
            >
              <div>
                <span className="font-bold text-white">Budi Santoso</span>
                <span className="text-[11px] text-slate-400 block">Montir Pangkalpinang (081368123456)</span>
              </div>
              <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-800">
                Gunakan
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickFill('081100001111', 'admin')}
              className="w-full p-2 rounded-xl bg-slate-900/60 hover:bg-slate-700/60 border border-slate-700/50 text-left text-xs text-slate-300 flex items-center justify-between transition"
            >
              <div>
                <span className="font-bold text-white">Admin Dispatch GIS</span>
                <span className="text-[11px] text-slate-400 block">Operator Pusat (081100001111)</span>
              </div>
              <span className="text-[10px] bg-blue-950 text-blue-300 px-2 py-0.5 rounded border border-blue-800">
                Gunakan
              </span>
            </button>
          </div>
        </div>

        {/* Link to Register */}
        <div className="mt-5 text-center text-xs text-slate-400">
          Belum punya akun pelanggan?{' '}
          <button
            type="button"
            onClick={() => setActivePage('register')}
            className="text-red-400 hover:text-red-300 font-bold underline transition"
          >
            Daftar Pelanggan Baru
          </button>
        </div>
      </div>
    </div>
  );
}
