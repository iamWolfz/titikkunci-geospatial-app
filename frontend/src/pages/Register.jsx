import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { mapAPI } from '../services/api.js';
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
import BrandLogo from '../components/BrandLogo.jsx';

// Paket kemitraan B2B — implementasi demo-first (localStorage + shared sync).
const PARTNER_PLANS = [
  {
    id: 'reguler',
    label: 'Mitra Reguler',
    price: 'Gratis',
    desc: 'Komisi Standar',
    icon: Wrench,
  },
  {
    id: 'pro',
    label: 'Mitra Prioritas Pro',
    price: 'Rp 99.000/bln',
    desc: 'Prioritas Radar OSRM & Posisi Teratas Singgah Toko',
    icon: Store,
  },
];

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
  const [partnerPlan, setPartnerPlan] = useState('reguler');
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
    if (locationLat.trim() && (!isFinite(lat) || lat < -90 || lat > 90)) {
      setErrorMessage('Latitude harus berada pada rentang -90 sampai 90.');
      return;
    }
    if (locationLng.trim() && (!isFinite(lng) || lng < -180 || lng > 180)) {
      setErrorMessage('Longitude harus berada pada rentang -180 sampai 180.');
      return;
    }
    const location = {
      address: trimmedAddress,
      lat: isFinite(lat) ? lat : selectedPartner.defaultLat,
      lng: isFinite(lng) ? lng : selectedPartner.defaultLng,
    };

    const res = await register(trimmedName, digitsOnly, partnerType, location);
    if (res.success) {
      // Simpan paket ke identitas mitra yang baru terdaftar (demo-first).
      try {
        const registered = JSON.parse(
          localStorage.getItem('titikkunci_registered_users') || '[]'
        );
        const samePhone = (item) =>
          String(item.phone_number || '').replace(/\D/g, '') === digitsOnly;
        const hasRegistered = registered.some(samePhone);
        const updatedRegistered = hasRegistered
          ? registered.map((item) =>
              samePhone(item) ? { ...item, partner_plan: partnerPlan } : item
            )
          : [
              ...registered,
              {
                ...(res.user || {}),
                id: res.user?.id || Date.now(),
                role: partnerType === 'shop' ? 'shop' : 'mechanic',
                phone_number: digitsOnly,
                address: location.address,
                lat: location.lat,
                lng: location.lng,
                partner_plan: partnerPlan,
              },
            ];
        localStorage.setItem(
          'titikkunci_registered_users',
          JSON.stringify(updatedRegistered)
        );
      } catch (e) {
        // Abaikan kegagalan penyimpanan paket; registrasi tetap berhasil.
      }
      await mapAPI.updatePartnerPlan(
        res.user?.id,
        partnerPlan,
        partnerType === 'shop' ? 'store' : 'mechanic'
      );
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
      <div className="bg-white border-2 border-zinc-900 rounded-lg shadow-md overflow-hidden">
        {/* Header dua-warna */}
        <div className="bg-zinc-900 text-white px-6 sm:px-8 py-6 text-center">
          <div className="flex justify-center mb-3">
            <BrandLogo size="lg" showWordmark={false} variant="dark" />
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">
            Pendaftaran Mitra TitikKunci
          </h2>
          <p className="text-xs text-zinc-300 mt-1">
            Daftar sebagai mitra bengkel darurat atau toko sparepart rekanan di wilayah Bangka.
          </p>
        </div>
        <div className="p-6 sm:p-8">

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

        {/* Form */}
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-zinc-800">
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
                    className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                      active
                        ? 'border-red-500 bg-red-50 text-red-900 shadow-sm'
                        : 'border-zinc-300 bg-concrete text-zinc-700 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-red-600' : 'text-zinc-500'}`} />
                      <span>{p.label}</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1 leading-snug">{p.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-zinc-800">
              Paket Kemitraan <span className="text-red-600">*</span>
            </label>
            <div className="space-y-2">
              {PARTNER_PLANS.map((plan) => {
                const Icon = plan.icon;
                const active = partnerPlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setPartnerPlan(plan.id)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors flex items-start gap-3 ${
                      active
                        ? 'border-red-500 bg-red-50 text-red-900 shadow-sm'
                        : 'border-zinc-300 bg-concrete text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        active ? 'border-red-600 bg-red-600' : 'border-zinc-400'
                      }`}
                    >
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </span>
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-red-600' : 'text-zinc-500'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-1.5">
                        <span className="font-bold">{plan.label}</span>
                        <span className="metric text-[11px] font-bold text-emerald-700">
                          {plan.price}
                        </span>
                      </span>
                      <span className="mt-1 block text-[11px] leading-snug text-zinc-500">
                        {plan.desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-zinc-500">
              Paket Pro adalah simulasi langganan; tagihan tidak diproses di backend demo.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-800 mb-1.5">
              Nama Lengkap / Identitas Mitra
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Bengkel Wong Kito"
                className="w-full pl-10 pr-4 py-3 bg-concrete border border-zinc-300 rounded-md text-zinc-900 placeholder-zinc-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-800 mb-1.5">
              Nomor WhatsApp / HP Aktif
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                inputMode="numeric"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0812xxxx / 62812xxxx"
                className="w-full pl-10 pr-4 py-3 bg-concrete border border-zinc-300 rounded-md text-zinc-900 placeholder-zinc-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <p className="text-[11px] text-zinc-500 mt-1.5">
              Format Indonesia: diawali 08... atau 628..., minimal 10 digit.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-zinc-800">
              Alamat / Patokan Lokasi Mitra <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                <MapPin className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="Contoh: Jl. Raya Balunijuk No. 12"
                className="w-full pl-10 pr-4 py-3 bg-concrete border border-zinc-300 rounded-md text-zinc-900 placeholder-zinc-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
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
                className="w-full px-3 py-2.5 bg-concrete border border-zinc-300 rounded-md text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <input
                type="number"
                step="any"
                value={locationLng}
                onChange={(e) => setLocationLng(e.target.value)}
                placeholder={`Longitude (${selectedPartner.defaultLng})`}
                className="w-full px-3 py-2.5 bg-concrete border border-zinc-300 rounded-md text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
            <p className="text-[11px] text-zinc-500">
              Koordinat opsional; jika kosong memakai titik posko/toko default.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-lg font-bold text-sm text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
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

        <div className="mt-6 text-center text-xs text-zinc-600 border-t border-zinc-200 pt-4">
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
    </div>
  );
}
