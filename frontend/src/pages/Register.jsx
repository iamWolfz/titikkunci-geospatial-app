import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { UserPlus, ArrowRight, Phone, User, CheckCircle, AlertCircle } from 'lucide-react';

export default function Register({ setActivePage }) {
  const { register, loading } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedName = fullName.trim();
    const digitsOnly = phoneNumber.replace(/\D/g, '');

    if (!trimmedName || !digitsOnly) {
      setErrorMessage('Nama lengkap dan nomor WhatsApp wajib diisi.');
      return;
    }

    if (digitsOnly.length < 10) {
      setErrorMessage('Nomor WhatsApp minimal 10 digit angka yang valid.');
      return;
    }

    const res = await register(trimmedName, digitsOnly);
    if (res.success) {
      setSuccessMessage(`Registrasi berhasil! Selamat datang, ${res.user?.full_name || trimmedName}.`);
      setTimeout(() => {
        setActivePage('customer');
      }, 600);
    } else {
      setErrorMessage(res.message);
    }
  };

  return (
    <div className="max-w-md mx-auto py-4 sm:py-8">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-md">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-600 shadow-sm mb-3">
            <UserPlus className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Daftar Akun Pelanggan
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Dapatkan bantuan montir motor darurat kapan pun motor Anda mogok di jalan.
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3.5 rounded-2xl bg-red-50 text-red-800 text-xs flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2 font-medium">
            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Nama Lengkap / Identitas
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Achmad Daffa (Mahasiswa UBB)"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Nomor WhatsApp / HP Aktif
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Contoh: 081278901234"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Montir akan menghubungi nomor ini saat menuju titik mogok Anda.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-2xl font-bold text-sm text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <span>Menyimpan Data Pelanggan...</span>
            ) : (
              <>
                <span>Daftar Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-600 border-t border-slate-100 pt-4">
          Sudah terdaftar sebelumnya?{' '}
          <button
            type="button"
            onClick={() => setActivePage('login')}
            className="text-red-600 hover:text-red-700 font-bold underline transition-colors"
          >
            Masuk ke Akun
          </button>
        </div>
      </div>
    </div>
  );
}