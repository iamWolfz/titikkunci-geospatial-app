import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePartnerDirectory } from '../context/PartnerDirectoryContext.jsx';
import { mapAPI } from '../services/api.js';
import LocationPickerMap, {
  FALLBACK_ZONE_POLYGONS,
} from '../components/Map/LocationPickerMap.jsx';
import {
  ArrowRight,
  Phone,
  User,
  CheckCircle,
  AlertCircle,
  Wrench,
  Store,
  MapPin,
  LocateFixed,
  AlertTriangle,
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

// Poligon zona memakai urutan [lat, lng] (khusus Leaflet/UI).
function isPointInsidePolygon(point, polygon) {
  const x = Number(point?.lat);
  const y = Number(point?.lng);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Array.isArray(polygon)) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = Number(polygon[i][0]);
    const yi = Number(polygon[i][1]);
    const xj = Number(polygon[j][0]);
    const yj = Number(polygon[j][1]);
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Bounding box kasar Pulau Bangka untuk menolak koordinat di luar pulau.
function isInsideBangka(lat, lng) {
  return (
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng)) &&
    Number(lat) >= -3.4 &&
    Number(lat) <= -1.0 &&
    Number(lng) >= 105.0 &&
    Number(lng) <= 107.5
  );
}

function compactText(value, maxLength) {
  const normalized = String(value || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxLength) return normalized;
  if (maxLength <= 1) return normalized.slice(0, maxLength);
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function formatReverseGeocodeAddress(data) {
  const address = data?.address && typeof data.address === 'object' ? data.address : {};
  const roadName = address.road || address.pedestrian || address.hamlet || '';
  const road = [roadName, address.house_number].filter(Boolean).join(' ').trim();
  const kelurahan = address.village || address.suburb || address.neighbourhood || '';
  const kecamatan = address.city_district || address.municipality || address.subdistrict || '';
  const kota = address.city || address.town || address.county || '';

  const parts = [road, kelurahan, kecamatan, kota]
    .map((part) => String(part || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const uniqueParts = parts.filter(
    (part, index) => parts.findIndex((item) => item.toLowerCase() === part.toLowerCase()) === index
  );

  if (uniqueParts.length >= 2) {
    return compactText(uniqueParts.join(', '), 180);
  }

  if (typeof data?.display_name === 'string' && data.display_name.trim()) {
    const displayParts = data.display_name
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 4);
    const uniqueDisplayParts = displayParts.filter(
      (part, index) =>
        displayParts.findIndex((item) => item.toLowerCase() === part.toLowerCase()) === index
    );
    if (uniqueDisplayParts.length > 0) {
      return compactText(uniqueDisplayParts.join(', '), 180);
    }
  }

  if (uniqueParts.length > 0) {
    return compactText(uniqueParts.join(', '), 180);
  }

  return '';
}

function buildCombinedAddress(mainAddress, landmark) {
  const cleanMain = String(mainAddress || '').replace(/\s+/g, ' ').trim();
  const cleanLandmark = String(landmark || '').replace(/\s+/g, ' ').trim();
  const maxLength = 240;

  if (!cleanLandmark) {
    return compactText(cleanMain, maxLength);
  }

  const suffixPrefix = ' | Patokan: ';
  const availableForMain = maxLength - suffixPrefix.length - cleanLandmark.length;

  if (availableForMain >= 20) {
    return `${compactText(cleanMain, availableForMain)}${suffixPrefix}${cleanLandmark}`;
  }

  const compactLandmark = compactText(cleanLandmark, Math.max(24, maxLength - 40));
  const remainingForMain = Math.max(20, maxLength - suffixPrefix.length - compactLandmark.length);
  return `${compactText(cleanMain, remainingForMain)}${suffixPrefix}${compactLandmark}`;
}

export default function Register({ setActivePage }) {
  const { register, loading } = useAuth();
  const { zones, refresh: refreshDirectory } = usePartnerDirectory();
  const [partnerType, setPartnerType] = useState('mechanic');
  const [partnerPlan, setPartnerPlan] = useState('reguler');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [locationLandmark, setLocationLandmark] = useState('');
  const [locationLat, setLocationLat] = useState('');
  const [locationLng, setLocationLng] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [geoMessage, setGeoMessage] = useState('');
  const [geoError, setGeoError] = useState('');
  const [locating, setLocating] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const addressLookupRef = useRef(null);

  const selectedPartner = PARTNER_TYPES.find((p) => p.id === partnerType) || PARTNER_TYPES[0];

  const markerPoint = useMemo(() => {
    if (locationLat.trim() === '' || locationLng.trim() === '') return null;
    const lat = Number(locationLat);
    const lng = Number(locationLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  }, [locationLat, locationLng]);

  const geofenceZones = zones && zones.length > 0 ? zones : FALLBACK_ZONE_POLYGONS;

  // Pin di luar 4 zona tetap boleh disimpan; hanya diberi badge peringatan amber.
  const isPinOutsideZones = useMemo(() => {
    if (!markerPoint) return false;
    return !geofenceZones.some(
      (zone) => Array.isArray(zone.coords) && isPointInsidePolygon(markerPoint, zone.coords)
    );
  }, [markerPoint, geofenceZones]);

  useEffect(() => {
    return () => {
      if (addressLookupRef.current) {
        addressLookupRef.current.abort();
      }
    };
  }, []);

  const autoFillAddressFromPoint = async (lat, lng) => {
    const safeLat = Number(lat);
    const safeLng = Number(lng);
    if (!Number.isFinite(safeLat) || !Number.isFinite(safeLng)) return;

    if (addressLookupRef.current) {
      addressLookupRef.current.abort();
    }

    const controller = new AbortController();
    addressLookupRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);
    setAddressLoading(true);

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        safeLat
      )}&lon=${encodeURIComponent(safeLng)}&accept-language=id`;

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`Reverse geocode gagal: ${response.status}`);
      }

      const data = await response.json();
      if (addressLookupRef.current !== controller) return;

      const formattedAddress = formatReverseGeocodeAddress(data);
      if (formattedAddress) {
        setLocationAddress(formattedAddress);
        setGeoMessage('Alamat lokasi terisi otomatis dari peta. Anda masih bisa mengeditnya.');
      }
    } catch (error) {
      // Gagal/offline/timeout: jangan blokir form, user tetap bisa isi manual.
      if (addressLookupRef.current === controller && error?.name !== 'AbortError') {
        setGeoMessage('Alamat otomatis gagal dimuat. Silakan isi alamat secara manual.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (addressLookupRef.current === controller) {
        addressLookupRef.current = null;
        setAddressLoading(false);
      }
    }
  };

  const handlePickLocation = ({ lat, lng }) => {
    const safeLat = Number(lat);
    const safeLng = Number(lng);
    if (!Number.isFinite(safeLat) || !Number.isFinite(safeLng)) return;

    setLocationLat(safeLat.toFixed(6));
    setLocationLng(safeLng.toFixed(6));
    setGeoError('');
    setGeoMessage('');
    void autoFillAddressFromPoint(safeLat, safeLng);
  };

  const handleUseCurrentLocation = () => {
    setGeoError('');
    setGeoMessage('');

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Perangkat ini tidak mendukung pembacaan lokasi GPS.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude);
        const lng = Number(position.coords.longitude);
        setLocating(false);

        if (!isInsideBangka(lat, lng)) {
          setGeoError(
            'Lokasi terkini berada di luar Pulau Bangka. Silakan tentukan titik manual di peta.'
          );
          return;
        }

        setLocationLat(lat.toFixed(6));
        setLocationLng(lng.toFixed(6));
        setGeoMessage('Lokasi terkini berhasil dipakai sebagai titik mitra.');
        void autoFillAddressFromPoint(lat, lng);
      },
      (error) => {
        setLocating(false);
        if (error.code === 1) {
          setGeoError(
            'Izin lokasi ditolak. Aktifkan izin lokasi browser atau tentukan titik manual di peta.'
          );
        } else if (error.code === 3) {
          setGeoError(
            'Permintaan lokasi melebihi batas waktu. Coba lagi atau tentukan titik manual.'
          );
        } else {
          setGeoError('Gagal membaca lokasi terkini. Silakan tentukan titik manual di peta.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedName = fullName.trim();
    const digitsOnly = phoneNumber.replace(/\D/g, '');
    const trimmedAddress = locationAddress.trim();
    const trimmedLandmark = locationLandmark.trim();

    if (!trimmedName || !digitsOnly) {
      setErrorMessage('Nama lengkap dan nomor WhatsApp wajib diisi.');
      return;
    }

    if (!isValidIndonesianPhone(digitsOnly)) {
      setErrorMessage('Nomor WhatsApp harus diawali 08... atau 628... dan minimal 10 digit.');
      return;
    }

    if (!trimmedAddress) {
      setErrorMessage('Alamat lokasi mitra wajib diisi (otomatis dari peta atau ketik manual).');
      return;
    }

    const lat = parseFloat(locationLat);
    const lng = parseFloat(locationLng);
    const hasLat = locationLat.trim() !== '';
    const hasLng = locationLng.trim() !== '';

    // Koordinat opsional: jika salah satu diisi, keduanya harus valid.
    if (hasLat !== hasLng) {
      setErrorMessage('Isi Latitude dan Longitude sekaligus, atau kosongkan keduanya.');
      return;
    }
    if (hasLat && (!isFinite(lat) || lat < -90 || lat > 90)) {
      setErrorMessage('Latitude harus berada pada rentang -90 sampai 90.');
      return;
    }
    if (hasLng && (!isFinite(lng) || lng < -180 || lng > 180)) {
      setErrorMessage('Longitude harus berada pada rentang -180 sampai 180.');
      return;
    }

    const combinedAddress = buildCombinedAddress(trimmedAddress, trimmedLandmark);

    const location = {
      address: combinedAddress,
      // Jika kosong, kirim null agar backend memakai koordinat default Pangkalpinang.
      lat: hasLat && isFinite(lat) ? lat : null,
      lng: hasLng && isFinite(lng) ? lng : null,
    };

    const res = await register(trimmedName, digitsOnly, partnerType, location, partnerPlan);
    if (res.success) {
      const kind = partnerType === 'shop' ? 'store' : 'mechanic';

      // Paket B2B disimpan pada key terpisah `titikkunci_partner_plans_v1`.
      try {
        await mapAPI.updatePartnerPlan(res.user?.id, partnerPlan, kind);
      } catch (e) {
        // Paket tidak boleh menggagalkan registrasi yang sudah tersimpan di DB.
      }

      // Toko baru langsung muncul di direktori & Admin Monitoring tanpa migrasi tabel baru.
      await refreshDirectory({ silent: true }).catch(() => {});

      setSuccessMessage(
        partnerType === 'mechanic'
          ? 'Registrasi mitra montir berhasil. Mengarahkan ke Panel Montir...'
          : 'Registrasi toko sparepart berhasil. Data toko kini tampil di Admin Monitoring.'
      );

      setTimeout(() => {
        // Montir masuk ke panel operasional; mitra toko kembali ke halaman utama
        // (pemantauan status buka/tutup tetap dilakukan Admin GIS).
        setActivePage(partnerType === 'mechanic' ? 'mechanic' : 'customer');
      }, 1200);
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
              Alamat Lokasi (Otomatis dari Peta / Bisa Diedit) <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-400">
                <MapPin className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="Terisi otomatis saat titik peta dipilih, bisa diedit"
                className="w-full pl-10 pr-4 py-3 bg-concrete border border-zinc-300 rounded-md text-zinc-900 placeholder-zinc-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
                required
              />
            </div>
            <p className="text-[11px] text-zinc-500">
              {addressLoading
                ? 'Mengambil nama jalan/wilayah dari peta...'
                : 'Klik peta, geser pin, atau pakai lokasi terkini untuk mengisi alamat otomatis.'}
            </p>

            <div>
              <label className="block text-xs font-bold text-zinc-800 mb-1.5">
                Patokan / Detail Lokasi (Opsional)
              </label>
              <input
                type="text"
                value={locationLandmark}
                onChange={(e) => setLocationLandmark(e.target.value)}
                placeholder="Contoh: depan warung hijau / samping mushola"
                className="w-full px-4 py-3 bg-concrete border border-zinc-300 rounded-md text-zinc-900 placeholder-zinc-400 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                <span>{locating ? 'Membaca Lokasi GPS...' : 'Gunakan Lokasi Terkini'}</span>
              </button>
              {isPinOutsideZones && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Di luar 4 zona operasi</span>
                </span>
              )}
            </div>

            <LocationPickerMap
              value={markerPoint}
              onChange={handlePickLocation}
              zones={geofenceZones}
              height={230}
            />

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

            {geoError && (
              <p className="flex items-start gap-1.5 text-[11px] font-medium text-red-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{geoError}</span>
              </p>
            )}
            {geoMessage && (
              <p className="flex items-start gap-1.5 text-[11px] font-medium text-emerald-700">
                <CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{geoMessage}</span>
              </p>
            )}

            <p className="text-[11px] text-zinc-500">
              Koordinat opsional: klik peta atau geser pin. Titik di luar 4 zona operasi
              tetap diizinkan disimpan dengan penanda peringatan.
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
