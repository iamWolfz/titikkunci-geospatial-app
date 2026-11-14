import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { mapAPI, orderAPI, subscribeSharedSync } from '../services/api.js';
import {
  Wrench,
  RefreshCw,
  Navigation,
  Phone,
  Store,
  MapPin,
  CheckCircle2,
  Radio,
  ExternalLink,
  ArrowLeftRight,
  FileText,
  ShieldCheck,
  X,
  Route,
  Clock,
} from 'lucide-react';

const FALLBACK_MECHANICS = [
  {
    id: 1,
    name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
    zone: 'ZONA 1 - KAMPUS UBB & BALUNIJUK',
    phone: '0812-7182-9301',
    status: 'SIAGA',
    lat: -2.064500,
    lng: 106.074100,
  },
  {
    id: 2,
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    zone: 'ZONA 2 - JALUR LINTAS SELINDUNG',
    phone: '0813-6890-4412',
    status: 'SIAGA',
    lat: -2.097500,
    lng: 106.108200,
  },
  {
    id: 3,
    name: 'Pos Montir 3 - Gabek Dua (Ahiung)',
    zone: 'ZONA 2 - KORIDOR GABEK',
    phone: '0821-7526-1096',
    status: 'SIAGA',
    lat: -2.099000,
    lng: 106.109500,
  },
  {
    id: 4,
    name: 'Pos Montir 4 - Pangkalpinang Pusat (Adil)',
    zone: 'ZONA 2 - PUSAT KOTA PANGKALPINANG',
    phone: '0812-7499-6753',
    status: 'SIAGA',
    lat: -2.124000,
    lng: 106.111500,
  },
];

function formatWaNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '6281278901234';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('62')) return digits;
  return '62' + digits;
}

function buildGoogleMapsNavUrl(order, stores = []) {
  if (!order) return 'https://www.google.com/maps';
  const dest = `${order.incident_lat},${order.incident_lng}`;

  let storeCoord = null;
  if (
    order.route_legs?.type === 'multi-stop' &&
    Array.isArray(order.route_legs.storePoint) &&
    order.route_legs.storePoint.length >= 2
  ) {
    storeCoord = order.route_legs.storePoint;
  } else if (order.store_id || order.store_name) {
    const matchedStore = stores.find(
      (s) =>
        (order.store_id && Number(s.id) === Number(order.store_id)) ||
        (order.store_name && s.name === order.store_name)
    );
    if (matchedStore) {
      storeCoord = [Number(matchedStore.lat), Number(matchedStore.lng)];
    }
  }

  if (storeCoord && !isNaN(storeCoord[0]) && !isNaN(storeCoord[1])) {
    const waypoint = `${storeCoord[0]},${storeCoord[1]}`;
    return `https://www.google.com/maps/dir/?api=1&waypoints=${encodeURIComponent(
      waypoint
    )}&destination=${encodeURIComponent(dest)}`;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export default function MechanicDashboard() {
  const { user } = useAuth();

  const [mechanics, setMechanics] = useState(FALLBACK_MECHANICS);
  const [stores, setStores] = useState([]);
  const [zones, setZones] = useState([]);
  const [orders, setOrders] = useState([]);

  const [activeMechanicId, setActiveMechanicId] = useState(() => {
    if (user?.role === 'mechanic' && user?.id) {
      return Number(user.id);
    }
    return 1;
  });

  const [historyFilter, setHistoryFilter] = useState('posko'); // 'posko' | 'all'
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [loading, setLoading] = useState(false);

  const activeMechanicIdRef = useRef(activeMechanicId);
  const knownOngoingIdsRef = useRef(null);

  useEffect(() => {
    activeMechanicIdRef.current = activeMechanicId;
  }, [activeMechanicId]);

  useEffect(() => {
    if (user?.role === 'mechanic' && user?.id) {
      const nextId = Number(user.id);
      if (nextId !== activeMechanicId) {
        setActiveMechanicId(nextId);
        setSelectedOrderId(null);
        setHistoryFilter('posko');
      }
    }
  }, [user, activeMechanicId]);

  const loadDashboardData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [mapRes, ordersRes] = await Promise.all([
        mapAPI.getInitialData(),
        orderAPI.getAllOrders(),
      ]);

      if (mapRes.data?.success && mapRes.data.data) {
        if (mapRes.data.data.mechanics?.length) {
          setMechanics(
            mapRes.data.data.mechanics.map((m) => {
              const meta = FALLBACK_MECHANICS.find((f) => Number(f.id) === Number(m.id));
              return { ...meta, ...m };
            })
          );
        }
        if (mapRes.data.data.stores?.length) {
          setStores(mapRes.data.data.stores);
        }
        if (mapRes.data.data.zones?.length) {
          setZones(mapRes.data.data.zones);
        }
      }

      if (ordersRes.data?.success && Array.isArray(ordersRes.data.orders)) {
        const fetchedOrders = ordersRes.data.orders;
        const currentPoskoId = Number(activeMechanicIdRef.current);

        const ongoingOrders = fetchedOrders.filter(
          (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
        );
        const currentOngoingSet = new Set(
          ongoingOrders.map((o) => Number(o.order_id))
        );

        if (knownOngoingIdsRef.current !== null) {
          const newOrderForThisPosko = ongoingOrders.find(
            (o) =>
              Number(o.mechanic_id) === currentPoskoId &&
              !knownOngoingIdsRef.current.has(Number(o.order_id))
          );

          if (newOrderForThisPosko) {
            setSelectedOrderId(null);
            setStatusBanner(
              `Panggilan darurat baru #${newOrderForThisPosko.order_id} masuk dari ${newOrderForThisPosko.customer_name}!`
            );
          } else {
            const cancelledForThisPosko = fetchedOrders.find(
              (o) =>
                Number(o.mechanic_id) === currentPoskoId &&
                o.order_status === 'BATAL' &&
                knownOngoingIdsRef.current.has(Number(o.order_id))
            );
            if (cancelledForThisPosko) {
              setSelectedOrderId(null);
              setStatusBanner(
                `Pesanan #${cancelledForThisPosko.order_id} dibatalkan oleh pelanggan. Posko kembali SIAGA.`
              );
            }
          }
        }

        knownOngoingIdsRef.current = currentOngoingSet;
        setOrders(fetchedOrders);
      }
    } catch (err) {
      console.warn('Gagal memuat data dashboard montir:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData(false);
    const unsubscribe = subscribeSharedSync(() => {
      loadDashboardData(true);
    });
    return unsubscribe;
  }, [loadDashboardData]);

  const currentMechanic = useMemo(
    () =>
      mechanics.find((m) => Number(m.id) === Number(activeMechanicId)) ||
      mechanics[0] ||
      FALLBACK_MECHANICS[0],
    [mechanics, activeMechanicId]
  );

  const poskoOrders = useMemo(
    () => orders.filter((o) => Number(o.mechanic_id) === Number(activeMechanicId)),
    [orders, activeMechanicId]
  );

  const visibleHistoryOrders = useMemo(
    () => (historyFilter === 'all' ? orders : poskoOrders),
    [historyFilter, orders, poskoOrders]
  );

  const displayedOrder = useMemo(() => {
    if (selectedOrderId !== null) {
      const pool = historyFilter === 'all' ? orders : poskoOrders;
      const found = pool.find((o) => Number(o.order_id) === Number(selectedOrderId));
      if (found) return found;
    }

    return (
      poskoOrders.find(
        (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
      ) || null
    );
  }, [selectedOrderId, historyFilter, orders, poskoOrders]);

  const isPreviewingHistory =
    displayedOrder &&
    (displayedOrder.order_status === 'SELESAI' ||
      displayedOrder.order_status === 'BATAL');

  const handleSwitchPosko = (newId) => {
    setActiveMechanicId(Number(newId));
    setSelectedOrderId(null);
    setHistoryFilter('posko');
    setStatusBanner('');
  };

  const handleUpdateMechanicStatus = async (newStatus) => {
    if (!currentMechanic) return;
    await mapAPI.updateMechanicStatus(currentMechanic.id, newStatus);
    setStatusBanner(`Status ${currentMechanic.name} diperbarui menjadi: ${newStatus}`);
    await loadDashboardData(true);
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    await orderAPI.updateOrderStatus(orderId, newStatus);
    const nextMechStatus = newStatus === 'PROSES' ? 'SIBUK' : 'SIAGA';

    if (newStatus === 'SELESAI') {
      setSelectedOrderId(null);
      setStatusBanner(
        `Order #${orderId} selesai. ${currentMechanic.name} kembali ke mode SIAGA.`
      );
    } else {
      setStatusBanner(
        `Status ${currentMechanic.name} diperbarui menjadi: ${nextMechStatus}`
      );
    }

    await loadDashboardData(true);
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'PENDING':
        return 'bg-red-500/20 text-red-300 border-red-500/40';
      case 'PROSES':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'SELESAI':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      default:
        return 'bg-slate-700 text-slate-300 border-slate-600';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Posko Control Header */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-950/90 border border-emerald-700/70 flex items-center justify-center text-emerald-400 shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  Panel Disposisi Montir Lapangan
                </h1>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {currentMechanic.zone || 'WILAYAH OPERASIONAL BANGKA'}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                  Live Sync
                </span>
              </div>
              <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                <span>
                  Posko Aktif: <strong className="text-white">{currentMechanic.name}</strong>
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-emerald-400 font-mono flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {currentMechanic.phone}
                </span>
              </div>
            </div>
          </div>

          {/* Status Posko Switcher */}
          <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 px-3 py-2 rounded-2xl self-start lg:self-auto">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Status Posko:
            </span>
            {['SIAGA', 'SIBUK', 'OFFLINE'].map((st) => {
              const isSelected = (currentMechanic.status || 'SIAGA') === st;
              const activeCls =
                st === 'SIAGA'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : st === 'SIBUK'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-slate-600 text-white shadow-sm';
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleUpdateMechanicStatus(st)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold transition-colors flex items-center gap-1.5 ${
                    isSelected
                      ? activeCls
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {st !== 'OFFLINE' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        st === 'SIAGA' ? 'bg-emerald-300' : 'bg-amber-300'
                      }`}
                    ></span>
                  )}
                  <span>{st}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Simulasi Pindah Posko & Refresh */}
        <div className="pt-3 border-t border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="text-slate-400 flex items-center gap-1.5 font-medium">
              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" />
              <span>Simulasi Pindah Posko Montir:</span>
            </span>
            <select
              value={activeMechanicId}
              onChange={(e) => handleSwitchPosko(e.target.value)}
              className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.status || 'SIAGA'})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => loadDashboardData(false)}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 self-start sm:self-auto transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Order Masuk</span>
          </button>
        </div>
      </div>

      {/* Status Notification Banner */}
      {statusBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/90 border border-emerald-700/80 text-emerald-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-slate-400 hover:text-white font-bold px-1"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Navigation Map (7 Cols) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between px-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <Navigation className="w-4 h-4 text-red-400" />
              <span>Rute Jalan Posko ke Titik Kerusakan</span>
            </div>
            {displayedOrder ? (
              <span className="font-mono text-[11px] font-bold text-emerald-400">
                Order #{displayedOrder.order_id} ({displayedOrder.order_status})
              </span>
            ) : (
              <span className="font-mono text-[11px] text-slate-400">
                Mode Standby • Menunggu Panggilan
              </span>
            )}
          </div>

          <EmergencyMap
            incidentPoint={
              displayedOrder
                ? {
                    lat: Number(displayedOrder.incident_lat),
                    lng: Number(displayedOrder.incident_lng),
                  }
                : null
            }
            mechanics={mechanics}
            stores={stores}
            zones={zones}
            routeLine={displayedOrder?.route_line || []}
            routeLegs={displayedOrder?.route_legs || null}
            isDraggable={false}
            height="clamp(340px, 50vh, 440px)"
            activeOrder={displayedOrder}
          />

          {displayedOrder && (
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-red-400" />
                <span>
                  Titik Mogok:{' '}
                  <strong className="text-white font-mono">
                    {Number(displayedOrder.incident_lat).toFixed(6)},{' '}
                    {Number(displayedOrder.incident_lng).toFixed(6)}
                  </strong>
                </span>
              </div>

              <a
                href={buildGoogleMapsNavUrl(displayedOrder, stores)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <span>Navigasi Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Right Column: Active Dispatch Card & Queue History (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          {displayedOrder ? (
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                    <Radio className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-white">
                      {isPreviewingHistory
                        ? `Arsip Panggilan #${displayedOrder.order_id}`
                        : `Panggilan Darurat #${displayedOrder.order_id}`}
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Ditugaskan ke: {displayedOrder.mechanic_name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border ${getStatusBadgeStyle(
                      displayedOrder.order_status
                    )}`}
                  >
                    {displayedOrder.order_status}
                  </span>
                  {isPreviewingHistory && (
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-[10px] font-bold flex items-center gap-1 transition-colors"
                      title="Kembali ke mode standby"
                    >
                      <X className="w-3 h-3" />
                      <span>Tutup</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Customer & Issue Details */}
              <div className="bg-slate-900/70 border border-slate-700/70 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400">Nama Pelanggan:</span>
                  <strong className="text-white text-right">
                    {displayedOrder.customer_name}
                  </strong>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400">WhatsApp Pelanggan:</span>
                  <a
                    href={`https://wa.me/${formatWaNumber(displayedOrder.customer_phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-bold text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{displayedOrder.customer_phone}</span>
                  </a>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400">Kendala Kerusakan:</span>
                  <strong className="text-amber-300 text-right">
                    {displayedOrder.issue_type}
                  </strong>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Store className="w-3.5 h-3.5 text-blue-400" /> Mampir Toko:
                  </span>
                  <strong className="text-blue-300 text-right">
                    {displayedOrder.store_name || 'Langsung ke lokasi'}
                  </strong>
                </div>

                {displayedOrder.total_km && (
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Route className="w-3.5 h-3.5 text-slate-400" /> Jarak & Estimasi Tiba:
                    </span>
                    <strong className="text-slate-200 font-mono text-right flex items-center gap-1.5">
                      <span>{Number(displayedOrder.total_km).toFixed(2)} km</span>
                      {displayedOrder.eta_minutes && (
                        <span className="text-emerald-400 flex items-center gap-0.5">
                          (<Clock className="w-3 h-3" /> ~{displayedOrder.eta_minutes} mnt)
                        </span>
                      )}
                    </strong>
                  </div>
                )}

                <div className="pt-1 space-y-1">
                  <div className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <FileText className="w-3 h-3" />
                    <span>Patokan / Merk Motor:</span>
                  </div>
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-[11px] text-slate-300">
                    {displayedOrder.notes || 'Tidak ada catatan patokan tambahan.'}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-700/70 flex justify-between items-center">
                  <span className="text-slate-400">Total Tarif Jasa & Jarak:</span>
                  <span className="text-base font-black text-emerald-400">
                    Rp {Number(displayedOrder.total_cost || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {/* Action Button */}
              {displayedOrder.order_status === 'PENDING' && (
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateOrderStatus(displayedOrder.order_id, 'PROSES')
                  }
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Terima & Berangkat ke Lokasi</span>
                </button>
              )}

              {displayedOrder.order_status === 'PROSES' && (
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateOrderStatus(displayedOrder.order_id, 'SELESAI')
                  }
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Konfirmasi Perbaikan Selesai</span>
                </button>
              )}

              {displayedOrder.order_status === 'SELESAI' && (
                <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-700/60 flex items-center justify-between gap-2 text-xs text-emerald-300">
                  <span>Pesanan telah rampung.</span>
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(null)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] shrink-0 transition-colors"
                  >
                    Kembali ke Standby
                  </button>
                </div>
              )}

              {displayedOrder.order_status === 'BATAL' && (
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Pesanan dibatalkan pelanggan.</span>
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(null)}
                    className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold text-[11px] shrink-0 transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-7 text-center space-y-2 shadow-xl">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-white">
                Posko Dalam Mode Standby ({currentMechanic.status || 'SIAGA'})
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                Tidak ada panggilan darurat aktif untuk posko ini. Anda dapat memilih riwayat di bawah untuk meninjau rute sebelumnya.
              </p>
            </div>
          )}

          {/* Antrean & Riwayat Disposisi */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                Antrean & Riwayat Disposisi
              </h3>

              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setHistoryFilter('posko');
                    setSelectedOrderId(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    historyFilter === 'posko'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Posko Ini ({poskoOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    historyFilter === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Semua Pos ({orders.length})
                </button>
              </div>
            </div>

            {visibleHistoryOrders.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {visibleHistoryOrders.map((ord) => {
                  const isSelected =
                    displayedOrder &&
                    Number(displayedOrder.order_id) === Number(ord.order_id);
                  return (
                    <button
                      key={ord.order_id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.order_id)}
                      className={`w-full text-left p-3 rounded-2xl border transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-slate-900 border-emerald-500/70 shadow-sm'
                          : 'bg-slate-900/60 border-slate-700/70 hover:border-slate-600'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          #{ord.order_id} - {ord.customer_name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {ord.issue_type} • Rp{' '}
                          {Number(ord.total_cost || 0).toLocaleString('id-ID')}
                          {historyFilter === 'all' ? ` • ${ord.mechanic_name}` : ''}
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 ${getStatusBadgeStyle(
                          ord.order_status
                        )}`}
                      >
                        {ord.order_status}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                Belum ada riwayat pesanan pada filter ini.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}