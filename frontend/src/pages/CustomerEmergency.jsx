import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { mapAPI, orderAPI } from '../services/api.js';
import {
  Wrench,
  AlertTriangle,
  MapPin,
  Compass,
  CheckCircle,
  Clock,
  Phone,
  ShieldCheck,
  Disc,
  Zap,
  Flame,
  Settings,
  Store,
  ChevronRight,
  ArrowRight,
  XCircle,
  HelpCircle,
} from 'lucide-react';

export default function CustomerEmergency({ setActivePage }) {
  const { user } = useAuth();

  // Initial incident coordinate: near Kampus UBB Balunijuk (-2.0912, 106.1098)
  const [incidentPoint, setIncidentPoint] = useState({
    lat: -2.0912,
    lng: 106.1098,
  });

  const [issueType, setIssueType] = useState('Ban Bocor');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [notes, setNotes] = useState('');

  // GIS Data from Backend
  const [initialMapData, setInitialMapData] = useState({
    mechanics: [],
    stores: [],
    zones: [],
  });

  const [nearestMechanics, setNearestMechanics] = useState([]);
  const [selectedMechanic, setSelectedMechanic] = useState(null);
  const [geofenceInfo, setGeofenceInfo] = useState(null);
  const [tariffInfo, setTariffInfo] = useState(null);

  // Active Order state
  const [activeOrder, setActiveOrder] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // 1. Load initial GIS layers (mechanics, stores, zones)
  useEffect(() => {
    async function fetchMapData() {
      try {
        const res = await mapAPI.getInitialData();
        if (res.data?.success) {
          setInitialMapData(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch initial GIS data:', err);
      }
    }
    fetchMapData();
  }, []);

  // 2. Whenever incidentPoint changes, run Spatial Query to find nearest active mechanics and verify geofence
  useEffect(() => {
    if (!incidentPoint) return;

    let isMounted = true;

    async function evaluateSpatialData() {
      try {
        // Query nearest active mechanics via ST_Distance_Sphere
        const mechRes = await mapAPI.getNearestMechanics({
          lat: incidentPoint.lat,
          lng: incidentPoint.lng,
        });

        if (isMounted && mechRes.data?.success) {
          const list = mechRes.data.mechanics || [];
          setNearestMechanics(list);

          // Select the closest mechanic by default if none selected or current isn't in list
          if (list.length > 0) {
            setSelectedMechanic((prev) => {
              const stillExists = list.find((m) => m.id === prev?.id);
              return stillExists || list[0];
            });
          } else {
            setSelectedMechanic(null);
          }

          // Distance for tariff calculation (closest mechanic distance or default 1.5 km)
          const targetDist = list.length > 0 ? list[0].distance_km : 1.5;

          // Query geofence zone via ST_Contains and calculate dynamic tariff
          const geoRes = await mapAPI.checkGeofence({
            lat: incidentPoint.lat,
            lng: incidentPoint.lng,
            distance_km: targetDist,
          });

          if (isMounted && geoRes.data?.success) {
            setGeofenceInfo(geoRes.data.zone);
            setTariffInfo(geoRes.data.tariff);
          }
        }
      } catch (error) {
        console.error('Spatial check error:', error);
      }
    }

    evaluateSpatialData();

    return () => {
      isMounted = false;
    };
  }, [incidentPoint]);

  // Handle Dispatch Order Creation
  const handleDispatchOrder = async () => {
    if (!user) {
      setErrorMsg('Silakan login terlebih dahulu untuk memanggil montir.');
      setActivePage('login');
      return;
    }

    if (!selectedMechanic) {
      setErrorMsg('Tidak ada montir dengan status SIAGA di sekitar lokasi ini saat ini.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const orderPayload = {
        user_id: user.id || 1,
        mechanic_id: selectedMechanic.id,
        store_id: selectedStoreId ? Number(selectedStoreId) : null,
        incident_lat: incidentPoint.lat,
        incident_lng: incidentPoint.lng,
        issue_type: issueType,
        notes,
        total_cost: tariffInfo ? tariffInfo.total_cost : 15000,
      };

      const res = await orderAPI.createOrder(orderPayload);
      if (res.data?.success) {
        setActiveOrder(res.data.order);
        setSuccessMsg('Montir darurat berhasil dipanggil! Posko segera merespons.');
      } else {
        setErrorMsg(res.data?.message || 'Gagal memanggil montir.');
      }
    } catch (err) {
      console.error('Order creation error:', err);
      setErrorMsg(err.response?.data?.message || 'Terjadi gangguan saat memanggil montir darurat.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!activeOrder) return;
    try {
      await orderAPI.updateOrderStatus(activeOrder.order_id, 'BATAL');
      setActiveOrder(null);
      setSuccessMsg('Panggilan darurat telah dibatalkan.');
    } catch (e) {
      console.error('Cancel order error:', e);
    }
  };

  const issueOptions = [
    { id: 'Ban Bocor', label: 'Ban Bocor / Kempes', icon: Disc, desc: 'Tambal tubeless / ganti ban dalam' },
    { id: 'Kelistrikan/Aki', label: 'Kelistrikan / Aki Mati', icon: Zap, desc: 'Jumper aki, sekring, kelistrikan mati total' },
    { id: 'Mesin Mati', label: 'Mesin Mogok / Busi', icon: Flame, desc: 'Busi mati, karburator/injeksi bermasalah' },
    { id: 'Rantai & Rem', label: 'Rantai / Rem Rusak', icon: Settings, desc: 'Rantai putus/lepas, kampas rem blong' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title & Status Banner */}
      <div className="bg-gradient-to-r from-red-950/70 via-slate-900 to-slate-900 border border-red-900/50 rounded-3xl p-5 sm:p-6 shadow-xl backdrop-blur-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center p-1.5 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30">
                <AlertTriangle className="w-5 h-5 animate-pulse" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Layanan Darurat Montir Panggil
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Motor Anda mogok di seputaran Pangkalpinang atau Balunijuk (Kampus UBB)? 
              Tentukan titik kerusakan pada peta GIS spasial di bawah, kami dispatch montir terdekat!
            </p>
          </div>

          <div className="flex items-center gap-3 bg-slate-800/80 p-3 rounded-2xl border border-slate-700/80 text-xs">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-black">
              {nearestMechanics.length}
            </div>
            <div>
              <div className="text-slate-400 text-[11px]">Montir Aktif Terdekat:</div>
              <div className="font-bold text-emerald-400">
                {nearestMechanics.length > 0 ? `${nearestMechanics.length} Montir SIAGA` : 'Mencari Montir...'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-950/80 border border-red-700/70 text-red-200 text-xs flex items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2">
            <XCircle className="w-5 h-5 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')} className="text-slate-400 hover:text-white font-bold">
            ×
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/80 border border-emerald-700/70 text-emerald-200 text-xs flex items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-slate-400 hover:text-white font-bold">
            ×
          </button>
        </div>
      )}

      {/* Active Order Card if ongoing */}
      {activeOrder && (
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 border-2 border-red-500 rounded-3xl p-5 shadow-2xl space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700 pb-4">
            <div className="flex items-center gap-3">
              <span className="relative flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-red-600"></span>
              </span>
              <div>
                <h3 className="font-bold text-white text-base">
                  Pesanan Darurat #{activeOrder.order_id} - Sedang Dikirim
                </h3>
                <p className="text-xs text-slate-300">
                  Montir sedang dalam perjalanan menuju titik kerusakan motor Anda.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Status: {activeOrder.order_status}
              </span>
              <button
                type="button"
                onClick={handleCancelOrder}
                className="px-3 py-1 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-red-200 border border-slate-700 transition"
              >
                Batalkan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700">
              <span className="text-slate-400 text-[11px] block">Montir Ditugaskan:</span>
              <span className="font-bold text-white text-sm">
                {selectedMechanic ? selectedMechanic.name : 'Mekanik Posko'}
              </span>
              <span className="text-emerald-400 block text-[11px] mt-0.5">
                📞 {selectedMechanic ? selectedMechanic.phone : '0813-6812-3456'}
              </span>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700">
              <span className="text-slate-400 text-[11px] block">Kendala Motor:</span>
              <span className="font-bold text-amber-300 text-sm">{activeOrder.issue_type}</span>
              <span className="text-slate-400 block text-[11px] mt-0.5">
                {selectedStoreId ? 'Suku cadang dari toko rekanan' : 'Tanpa suku cadang tambahan'}
              </span>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700">
              <span className="text-slate-400 text-[11px] block">Estimasi Tarif Transparan:</span>
              <span className="font-extrabold text-emerald-400 text-base">
                Rp {Number(activeOrder.total_cost).toLocaleString('id-ID')}
              </span>
              <span className="text-slate-400 block text-[11px]">Sesuai Zona Geofence Spasial</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Interactive Map + Breakdown Form Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive GIS Leaflet Map (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-slate-300 px-1">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              <MapPin className="w-4 h-4 text-red-500" />
              <span>Peta Titik Lokasi Kerusakan Motor</span>
            </div>
            <span className="text-slate-400 text-[11px] italic">
              Klik pada peta atau geser pin merah untuk ubah titik
            </span>
          </div>

          {/* Leaflet Map Component */}
          <EmergencyMap
            incidentPoint={incidentPoint}
            onIncidentPointChange={(newPoint) => setIncidentPoint(newPoint)}
            mechanics={initialMapData.mechanics}
            stores={initialMapData.stores}
            zones={initialMapData.zones}
            routeLine={activeOrder ? activeOrder.route_line : []}
            isDraggable={!activeOrder}
            height="540px"
          />

          {/* Geographic Coordinates Display */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-3 flex flex-wrap items-center justify-between text-xs text-slate-300 gap-2">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-amber-400" />
              <span>
                Koordinat Terpilih:{' '}
                <strong className="text-white font-mono">
                  {incidentPoint.lat.toFixed(6)}, {incidentPoint.lng.toFixed(6)}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 text-[11px]">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>SRID 4326 (WGS 84 Spasial)</span>
            </div>
          </div>
        </div>

        {/* Right Column: Dispatch Form & Cost Estimator (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Issue Selector Card */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <Wrench className="w-4 h-4 text-red-500" />
              1. Pilih Jenis Kendala Kerusakan Motor
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {issueOptions.map((opt) => {
                const Icon = opt.icon;
                const isSelected = issueType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIssueType(opt.id)}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'bg-red-600/20 border-red-500 text-white ring-1 ring-red-400/50'
                        : 'bg-slate-900/60 border-slate-700/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-red-400' : 'text-slate-400'}`} />
                      <span className="font-bold text-xs">{opt.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-tight">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Optional Sparepart Shop Route */}
            <div className="pt-2 border-t border-slate-700/60">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-blue-400" />
                Ambil Sparepart di Toko Rekanan (Opsional)
              </label>
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full p-2.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Tanpa Tambahan Onderdil (Langsung ke Lokasi) --</option>
                {initialMapData.stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} - {s.address}
                  </option>
                ))}
              </select>
            </div>

            {/* Additional notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Catatan Patokan / Merk Motor
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Honda Beat Hitam, depan gerbang Kampus UBB samping fotocopy"
                className="w-full px-3 py-2 bg-slate-900/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
          </div>

          {/* Real-Time Cost Estimator Card */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-sm flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                2. Estimasi Tarif Spasial Transparan
              </span>
              <span className="text-[10px] font-normal text-slate-400">MySQL ST_Contains & Distance</span>
            </h3>

            {/* Geofence & Distance Status */}
            <div className="space-y-2 bg-slate-900/70 p-3.5 rounded-2xl border border-slate-700/70 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Zona Geofence:</span>
                <span className="font-bold text-emerald-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  {geofenceInfo ? geofenceInfo.name : 'Zona 1 - Kampus UBB & Balunijuk'}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Montir Terpilih:</span>
                <span className="font-semibold text-white">
                  {selectedMechanic ? selectedMechanic.name : 'Mencari Montir Siaga...'}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Jarak Tempuh Montir:</span>
                <span className="font-mono font-bold text-amber-300">
                  {selectedMechanic && selectedMechanic.distance_km !== undefined
                    ? `${selectedMechanic.distance_km} km`
                    : tariffInfo
                    ? `${tariffInfo.distance_km} km`
                    : '1.2 km'}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span>Tarif Dasar Posko:</span>
                <span>Rp {geofenceInfo ? Number(geofenceInfo.base_rate).toLocaleString('id-ID') : '8.000'}</span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span>Tarif Jarak ({tariffInfo?.distance_km || 1} km):</span>
                <span>Rp {tariffInfo ? tariffInfo.distance_cost.toLocaleString('id-ID') : '3.000'}</span>
              </div>
            </div>

            {/* Total Fare calculation highlight */}
            <div className="bg-gradient-to-r from-red-950/60 to-rose-950/60 border border-red-800/60 p-4 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-xs text-red-300 block font-medium">Total Tarif Darurat:</span>
                <span className="text-2xl font-black text-white tracking-tight">
                  {tariffInfo ? tariffInfo.formatted_total : 'Rp 11.000'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-emerald-400 font-semibold block">Bebas Biaya Tersembunyi</span>
                <span className="text-[10px] text-slate-400">Bayar langsung ke montir</span>
              </div>
            </div>

            {/* Dispatch Button */}
            <button
              type="button"
              onClick={handleDispatchOrder}
              disabled={isSubmitting || activeOrder !== null}
              className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 shadow-xl transition-all ${
                activeOrder
                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 shadow-red-900/50 hover:scale-[1.01]'
              }`}
            >
              {isSubmitting ? (
                <span>Menghubungi Posko Montir...</span>
              ) : activeOrder ? (
                <span>Pesanan Darurat Sedang Berjalan</span>
              ) : (
                <>
                  <Wrench className="w-5 h-5" />
                  <span>PANGGIL MEKANIK SEKARANG</span>
                  <ChevronRight className="w-5 h-5 ml-1" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
