import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  UserPlus,
  ArrowRight,
  Phone,
  User,
  CheckCircle,
  AlertCircle,
  Wrench,
  Store,
  MapPin,
} from 'lucide-react';

const PARTNER_TYPES = [
  {
    id: 'mechanic',
    label: 'Mitra Montir / Bengkel Darurat',
    desc: 'Terima panggilan darurat & kelola status posko.',
    icon: Wrench,
    defaultLat: -2.064500,
    defaultLng: 106.074100,
  },
  {
    id: 'shop',
    label: 'Mitra Toko Sparepart Rekanan',
    desc: 'Jadi titik singgah onderdil; status Buka/Tutup dikelola Admin GIS.',
    icon: Store,
    defaultLat: -2.098200,
    defaultLng: 106.107800,
  },
];

function isValidIndonesianPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  return /^(08\d{8,11}|628\d{8,11})$/.test(digits);
}

export default function Register({ setActivePage }) {
  const { register, loading } = useAuth();
  const [partnerType, setPartnerType] = useState('mechanic');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [locationLat, setLocationLat] = useState('');
  const [locationLng, setLocationLng] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const selectedPartner = PARTNER_TYPES.find((p) => p.id === partnerType) || PARTNER_TYPES[0];

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedName = fullName.trim();
    const digitsOnly = phoneNumber.replace(/\D/g, '');
    const trimmedAddress = locationAddress.trim();

    if (!trimmedName || !digitsOnly) {
      setErrorMessage('Nama lengkap dan nomor WhatsApp wajib diisi.');
      return;
    }

    if (!isValidIndonesianPhone(digitsOnly)) {
      setErrorMessage('Nomor WhatsApp harus diawali 08... atau 628... dan minimal 10 digit.');
      return;
    }

    if (!trimmedAddress) {
      setErrorMessage('Alamat / patokan lokasi mitra wajib diisi.');
      return;
    }

    const lat = parseFloat(locationLat);
    const lng = parseFloat(locationLng);
    const location = {
      address: trimmedAddress,
      lat: isFinite(lat) ? lat : selectedPartner.defaultLat,
      lng: isFinite(lng) ? lng : selectedPartner.defaultLng,
    };

    const res = await register(trimmedName, digitsOnly, partnerType, location);
    if (res.success) {
      setSuccessMessage(
        partnerType === 'mechanic'
          ? 'Akun montir aktif. Masuk Panel Mitra untuk menerima panggilan darurat.'
          : 'Toko terdaftar. Status Buka/Tutup dikelola Admin GIS.'
      );
      setTimeout(() => {
        setActivePage(partnerType === 'mechanic' ? 'mechanic' : 'login');
      }, 900);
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
            Pendaftaran Mitra TitikKunci
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Daftar sebagai mitra bengkel darurat atau toko sparepart rekanan di wilayah Bangka.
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
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Jenis Mitra <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PARTNER_TYPES.map((p) => {
                const Icon = p.icon;
                const active = partnerType === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPartnerType(p.id)}
                    className={`text-left p-3 rounded-2xl border text-xs transition-colors ${
                      active
                        ? 'border-red-500 bg-red-50 text-red-900 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-red-600' : 'text-slate-500'}`} />
                      <span>{p.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">{p.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Nama Lengkap / Identitas Mitra
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Bengkel Wong Kito"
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
                inputMode="numeric"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0812xxxx / 62812xxxx"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Format Indonesia: diawali 08... atau 628..., minimal 10 digit.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Alamat / Patokan Lokasi Mitra <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <MapPin className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="Contoh: Jl. Raya Balunijuk No. 12"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                value={locationLat}
                onChange={(e) => setLocationLat(e.target.value)}
                placeholder={`Latitude (${selectedPartner.defaultLat})`}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <input
                type="number"
                step="any"
                value={locationLng}
                onChange={(e) => setLocationLng(e.target.value)}
                placeholder={`Longitude (${selectedPartner.defaultLng})`}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Koordinat opsional; jika kosong memakai titik posko/toko default.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-2xl font-bold text-sm text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <span>Menyimpan Data Mitra...</span>
            ) : (
              <>
                <span>Daftar Mitra Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-600 border-t border-slate-100 pt-4">
          Sudah terdaftar sebagai mitra?{' '}
          <button
            type="button"
            onClick={() => setActivePage('login')}
            className="text-red-600 hover:text-red-700 font-bold underline transition-colors"
          >
            Masuk ke Panel Mitra
          </button>
        </div>
      </div>
    </div>
  );
}
