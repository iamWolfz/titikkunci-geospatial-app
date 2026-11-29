import React, { useState, useEffect, useMemo, useCallback } from 'react';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { mapAPI, orderAPI, subscribeSharedSync } from '../services/api.js';
import {
  Activity,
  RefreshCw,
  Wrench,
  Store,
  MapPin,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Shield,
  TrendingUp,
  Route,
  Eye,
  Phone,
} from 'lucide-react';

const isProPartner = (entity) =>
  Boolean(entity?.partner_plan === 'pro' || entity?.is_pro === true);

const DEFAULT_ZONES = [
  {
    id: 1,
    name: 'Zona 1 - Kampus UBB & Balunijuk',
    base_rate: 10000,
    rate_per_km: 3000,
    coords: [
      [-2.077484, 106.085577],
      [-2.060903, 106.088333],
      [-2.050791, 106.081812],
      [-2.049442, 106.075067],
      [-2.033712, 106.054155],
      [-2.054611, 106.054604],
      [-2.066072, 106.032118],
      [-2.076633, 106.027396],
      [-2.085708, 106.041933],
    ],
  },
  {
    id: 2,
    name: 'Zona 2 - Koridor Utara (Selindung - Gabek)',
    base_rate: 13000,
    rate_per_km: 3200,
    coords: [
      [-2.056544, 106.131487],
      [-2.084583, 106.159203],
      [-2.111500, 106.172900],
      [-2.111500, 106.122500],
      [-2.111500, 106.040814],
      [-2.079454, 106.042183],
      [-2.067828, 106.059975],
      [-2.076719, 106.074346],
      [-2.077745, 106.089401],
      [-2.082190, 106.103430],
      [-2.056202, 106.131830],
    ],
  },
  {
    id: 3,
    name: 'Zona 3 - Pusat Kota (Tamansari - Rangkui - Gerunggang)',
    base_rate: 15000,
    rate_per_km: 3500,
    coords: [
      [-2.111500, 106.040814],
      [-2.111500, 106.122500],
      [-2.155200, 106.122500],
      [-2.150234, 106.095902],
      [-2.133137, 106.085980],
      [-2.113648, 106.040814],
    ],
  },
  {
    id: 4,
    name: 'Zona 4 - Koridor Timur & Selatan (Semabung - Bukit Intan - Air Itam)',
    base_rate: 17000,
    rate_per_km: 3800,
    coords: [
      [-2.111500, 106.122500],
      [-2.111500, 106.172900],
      [-2.131428, 106.183154],
      [-2.151943, 106.179048],
      [-2.161175, 106.155097],
      [-2.155200, 106.122500],
    ],
  },
];

const FALLBACK_MECHANICS = [
  {
    id: 1,
    name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
    zone: 'Zona 1 - Kampus UBB & Balunijuk',
    phone: '0812-7182-9301',
    status: 'SIAGA',
    lat: -2.064500,
    lng: 106.074100,
  },
  {
    id: 2,
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    zone: 'Zona 2 - Koridor Utara (Selindung - Gabek)',
    phone: '0813-6890-4412',
    status: 'SIAGA',
    lat: -2.097500,
    lng: 106.108200,
  },
  {
    id: 3,
    name: 'Pos Montir 3 - Gabek Dua (Ahiung)',
    zone: 'Zona 2 - Koridor Utara (Selindung - Gabek)',
    phone: '0821-7526-1096',
    status: 'SIAGA',
    lat: -2.099000,
    lng: 106.109500,
  },
  {
    id: 4,
    name: 'Pos Montir 4 - Pusat Kota Tamansari (Adil)',
    zone: 'Zona 3 - Pusat Kota (Tamansari - Rangkui - Gerunggang)',
    phone: '0812-7499-6753',
    status: 'SIAGA',
    lat: -2.124000,
    lng: 106.111500,
  },
  {
    id: 5,
    name: 'Pos Montir 5 - Kacang Pedang Gerunggang (Jaya Motor)',
    zone: 'Zona 3 - Pusat Kota (Tamansari - Rangkui - Gerunggang)',
    phone: '0852-6741-8820',
    status: 'SIAGA',
    lat: -2.118500,
    lng: 106.098500,
  },
  {
    id: 6,
    name: 'Pos Montir 6 - Semabung & Bukit Intan (Sumber Rezeki Motor)',
    zone: 'Zona 4 - Koridor Timur & Selatan (Semabung - Bukit Intan - Air Itam)',
    phone: '0813-7319-4508',
    status: 'SIAGA',
    lat: -2.141500,
    lng: 106.134500,
  },
];

const FALLBACK_STORES = [
  {
    id: 1,
    name: 'Toko Sparepart Balunijuk (Ko Afong)',
    address: 'Jl. Raya Balunijuk (Depan Apotik Fikri)',
    lat: -2.064200,
    lng: 106.073000,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
  },
  {
    id: 2,
    name: 'Honda Babel Partshop Selindung',
    address: 'Jl. Raya Pangkalpinang - Sungailiat',
    lat: -2.098200,
    lng: 106.107800,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
  },
  {
    id: 3,
    name: 'Sumber Jaya Motor (Onderdil Pusat Kota)',
    address: 'Jl. Masjid Jamik / Tamansari, Pusat Kota Pangkalpinang',
    lat: -2.126500,
    lng: 106.113500,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
  },
  {
    id: 4,
    name: 'Cahaya Jaya Motor Semabung',
    address: 'Jl. Depati Hamzah No.3A, Semabung Baru',
    lat: -2.138500,
    lng: 106.128000,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
  },
];

export default function AdminMonitoring() {
  const [mechanics, setMechanics] = useState(FALLBACK_MECHANICS);
  const [stores, setStores] = useState(FALLBACK_STORES);
  const [zones, setZones] = useState(DEFAULT_ZONES);
  const [orders, setOrders] = useState([]);

  const [focusedOrderId, setFocusedOrderId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'SELESAI'
  const [loading, setLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  const loadMonitoringData = useCallback(async (silent = false) => {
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
          setStores(
            mapRes.data.data.stores.map((s) => {
              const meta = FALLBACK_STORES.find((f) => Number(f.id) === Number(s.id));
              const isOpen =
                s.is_open === undefined || s.is_open === null
                  ? meta?.is_open !== false
                  : s.is_open === true || s.is_open === 1;
              return {
                ...meta,
                ...s,
                is_open: isOpen,
                jam_operasional:
                  s.jam_operasional || meta?.jam_operasional || '08:00 - 20:00 WIB',
              };
            })
          );
        }
        if (mapRes.data.data.zones?.length >= DEFAULT_ZONES.length) {
          setZones(mapRes.data.data.zones);
        } else {
          setZones(DEFAULT_ZONES);
        }
      }

      if (ordersRes.data?.success && Array.isArray(ordersRes.data.orders)) {
        setOrders(ordersRes.data.orders);
      }
    } catch (err) {
      console.warn('Gagal memuat data monitoring GIS:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoringData(false);
    const unsubscribe = subscribeSharedSync(() => {
      loadMonitoringData(true);
    });
    return unsubscribe;
  }, [loadMonitoringData]);

  useEffect(() => {
    if (
      focusedOrderId !== null &&
      !orders.some((o) => Number(o.order_id) === Number(focusedOrderId))
    ) {
      setFocusedOrderId(null);
    }
  }, [focusedOrderId, orders]);

  // Statistik KPI Real-time
  const metrics = useMemo(() => {
    const activeList = orders.filter(
      (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
    );
    const completedList = orders.filter((o) => o.order_status === 'SELESAI');
    const totalRevenue = completedList.reduce(
      (sum, o) => sum + Number(o.total_cost || 0),
      0
    );
    const siagaCount = mechanics.filter(
      (m) => !m.status || m.status === 'SIAGA'
    ).length;

    return {
      totalOrders: orders.length,
      activeCount: activeList.length,
      completedCount: completedList.length,
      totalRevenue,
      siagaCount,
      totalMechanics: mechanics.length,
    };
  }, [orders, mechanics]);

  // Pesanan yang ditampilkan pada peta pengawasan GIS
  const monitoredOrder = useMemo(() => {
    if (focusedOrderId !== null) {
      const exact = orders.find((o) => Number(o.order_id) === Number(focusedOrderId));
      if (exact) return exact;
    }
    return (
      orders.find(
        (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
      ) || null
    );
  }, [focusedOrderId, orders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ACTIVE') {
      return orders.filter(
        (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
      );
    }
    if (statusFilter === 'SELESAI') {
      return orders.filter((o) => o.order_status === 'SELESAI');
    }
    return orders;
  }, [orders, statusFilter]);

  const handleToggleMechanicStatus = async (mech) => {
    const orderCycle = ['SIAGA', 'SIBUK', 'OFFLINE'];
    const currentIdx = orderCycle.indexOf(mech.status || 'SIAGA');
    const nextStatus = orderCycle[(currentIdx + 1) % orderCycle.length];

    try {
      await mapAPI.updateMechanicStatus(mech.id, nextStatus);
      setStatusBanner(`Status ${mech.name} diubah menjadi ${nextStatus}.`);
      await loadMonitoringData(true);
    } catch (err) {
      setStatusBanner('Gagal mengubah status posko. Coba lagi.');
    }
  };

  const handleToggleStoreStatus = async (st) => {
    const nextIsOpen = st.is_open === false;
    try {
      await mapAPI.updateStoreStatus(st.id, nextIsOpen);
      setStatusBanner(`Toko ${st.name} kini ${nextIsOpen ? 'BUKA' : 'TUTUP'}.`);
      await loadMonitoringData(true);
    } catch (err) {
      setStatusBanner('Gagal mengubah status toko. Coba lagi.');
    }
  };

  const handleTogglePartnerPlan = async (entity, kind) => {
    const nextPlan = isProPartner(entity) ? 'reguler' : 'pro';
    try {
      await mapAPI.updatePartnerPlan(entity.id, nextPlan, kind);
      setStatusBanner(
        `${entity.name} kini ${nextPlan === 'pro' ? 'MITRA PRO' : 'MITRA REGULER'}.`
      );
      await loadMonitoringData(true);
    } catch (err) {
      setStatusBanner('Gagal mengubah paket mitra. Coba lagi.');
    }
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'PENDING':
        return 'bg-rose-500/15 text-rose-300';
      case 'PROSES':
        return 'bg-amber-500/15 text-amber-300';
      case 'SELESAI':
        return 'bg-emerald-500/15 text-emerald-300';
      default:
        return 'bg-zinc-800 text-zinc-400';
    }
  };

  const getMechStatusBadge = (status) => {
    if (status === 'SIBUK') {
      return 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25';
    }
    if (status === 'OFFLINE') {
      return 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700';
    }
    return 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25';
  };

  const getZoneAccent = (zoneText, zoneId) => {
    const text = String(zoneText || '');
    if (zoneId === 4 || text.includes('Zona 4')) {
      return { dot: 'bg-violet-500', text: 'text-violet-400' };
    }
    if (zoneId === 3 || text.includes('Zona 3')) {
      return { dot: 'bg-amber-500', text: 'text-amber-400' };
    }
    if (zoneId === 2 || text.includes('Zona 2')) {
      return { dot: 'bg-sky-500', text: 'text-sky-400' };
    }
    return { dot: 'bg-emerald-500', text: 'text-emerald-400' };
  };

  return (
    <div className="space-y-5">
      {/* Header Monitoring GIS (Minimalist Dark Slate) */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 sm:p-6 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 flex items-center justify-center text-sky-400 shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-zinc-100 tracking-tight">
              Pusat Pengawasan Spasial GIS
            </h1>
            <span className="px-2.5 py-0.5 rounded-md bg-zinc-800 text-[10px] font-bold text-zinc-300 uppercase tracking-wider">
              4 Zona • 6 Posko • 4 Toko
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-2xl">
            Pemantauan sebaran zona geofence Pangkalpinang–Balunijuk, kesiagaan armada bengkel motor, serta pergerakan rute panggilan darurat secara real-time.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadMonitoringData(false)}
          disabled={loading}
          className="px-4 py-2.5 rounded-lg bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-100 flex items-center gap-2 self-start md:self-auto transition-colors shrink-0"
        >
          <RefreshCw className={`w-4 h-4 text-sky-400 ${loading ? 'animate-spin' : ''}`} />
          <span>Sinkronkan Peta GIS</span>
        </button>
      </div>

      {/* Notifikasi Status */}
      {statusBanner && (
        <div className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-zinc-400 hover:text-white font-bold px-1.5"
          >
            ×
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-zinc-900 border border-zinc-800 border-t-2 border-t-emerald-500 rounded-lg p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Armada Montir Siaga</span>
            <Wrench className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="metric tabular-nums text-2xl font-black text-zinc-100 mt-1.5">
            {metrics.siagaCount}{' '}
            <span className="text-sm font-semibold text-zinc-500">
              / {metrics.totalMechanics} Pos
            </span>
          </div>
          <div className="text-[11px] text-emerald-400 mt-1 font-medium">
            Tersebar di Zona 1, 2, 3 &amp; 4
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 border-t-2 border-t-amber-500 rounded-lg p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Panggilan Aktif</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                metrics.activeCount > 0 ? 'text-amber-400' : 'text-zinc-500'
              }`}
            />
          </div>
          <div
            className={`metric tabular-nums text-2xl font-black mt-1.5 ${
              metrics.activeCount > 0 ? 'text-amber-300' : 'text-zinc-100'
            }`}
          >
            {metrics.activeCount}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            Status PENDING &amp; PROSES
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 border-t-2 border-t-sky-500 rounded-lg p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Penanganan Selesai</span>
            <Shield className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="metric tabular-nums text-2xl font-black text-zinc-100 mt-1.5">
            {metrics.completedCount}{' '}
            <span className="text-sm font-semibold text-zinc-500">
              / {metrics.totalOrders}
            </span>
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            Total riwayat tercatat
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 border-t-2 border-t-emerald-500 rounded-lg p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Akumulasi Jasa Selesai</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="metric tabular-nums text-xl sm:text-2xl font-black text-emerald-300 mt-1.5 truncate">
            Rp {metrics.totalRevenue.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            Di luar nota part toko
          </div>
        </div>
      </div>

      {/* Main Monitoring Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Dark Geospatial Map (7 Cols) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex items-center gap-2 font-bold text-zinc-200">
              <MapPin className="w-4 h-4 text-sky-400" />
              <span>Peta Sebaran Zona Geofence, Posko &amp; Rute Aktif</span>
            </div>
            {monitoredOrder ? (
              <div className="flex items-center gap-2">
                <span className="metric text-[11px] text-amber-300 font-bold">
                  Sorotan: Order #{monitoredOrder.order_id}
                </span>
                {focusedOrderId !== null && (
                  <button
                    type="button"
                    onClick={() => setFocusedOrderId(null)}
                    className="text-[11px] text-zinc-400 hover:text-white underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-zinc-400">
                Menampilkan seluruh wilayah operasi
              </span>
            )}
          </div>

          <EmergencyMap
            incidentPoint={
              monitoredOrder
                ? {
                    lat: Number(monitoredOrder.incident_lat),
                    lng: Number(monitoredOrder.incident_lng),
                  }
                : null
            }
            mechanics={mechanics}
            stores={stores}
            zones={zones}
            routeLine={monitoredOrder?.route_line || []}
            routeLegs={monitoredOrder?.route_legs || null}
            isDraggable={false}
            height="clamp(360px, 52vh, 500px)"
            activeOrder={monitoredOrder}
            theme="dark"
          />

          {monitoredOrder && (
            <div className="bg-zinc-900 border border-zinc-700/70 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-bold text-zinc-50 truncate">
                  <span className="metric">#{monitoredOrder.order_id}</span> •{' '}
                  {monitoredOrder.customer_name} ({monitoredOrder.issue_type})
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {monitoredOrder.mechanic_name}
                  {monitoredOrder.store_name ? ` → Singgah ${monitoredOrder.store_name}` : ''}
                  {monitoredOrder.total_km
                    ? ` • ${Number(monitoredOrder.total_km).toFixed(2)} km`
                    : ''}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
                {monitoredOrder.pass_active && (
                  <span className="metric rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold uppercase text-emerald-300">
                    Pass · Hemat Rp {Number(monitoredOrder.pass_savings || 0).toLocaleString('id-ID')}
                  </span>
                )}
                <span
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase shrink-0 ${getStatusBadgeStyle(
                    monitoredOrder.order_status
                  )}`}
                >
                  {monitoredOrder.order_status}
                </span>
              </div>
            </div>
          )}

          {/* Ringkasan 4 Zona Geofence & Tarif */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {zones.map((z) => {
              const accent = getZoneAccent(z.name, Number(z.id));
              return (
                <div
                  key={z.id}
                  className="bg-zinc-900 border border-zinc-700/70 rounded-lg px-3.5 py-3 flex items-start gap-2.5 text-xs"
                >
                  <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${accent.dot}`} />
                  <div className="min-w-0">
                    <div className={`font-bold truncate ${accent.text}`}>{z.name}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 metric">
                      Dasar Rp {Number(z.base_rate).toLocaleString('id-ID')} • Rp{' '}
                      {Number(z.rate_per_km).toLocaleString('id-ID')}/km
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Armada Posko & Toko Rekanan (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Daftar 6 Posko Bengkel Motor */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 shadow-lg space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
                <Wrench className="w-4 h-4 text-emerald-400" />
                <span>Status Armada Bengkel ({mechanics.length})</span>
              </div>
              <span className="text-[10px] text-zinc-400">Ketuk status untuk ubah</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {mechanics.map((m) => {
                const zoneAccent = getZoneAccent(m.zone);
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2.5 min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-zinc-100 truncate">
                          {m.name}
                        </span>
                        {isProPartner(m) && (
                          <span className="metric rounded border border-amber-500/60 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-amber-300">
                            MITRA PRO
                          </span>
                        )}
                      </div>
                      <div className={`text-[10px] truncate mt-0.5 font-medium ${zoneAccent.text}`}>
                        {m.zone || 'Wilayah Bangka'}
                      </div>
                      <div className="text-[10px] text-zinc-400 metric flex items-center gap-1 mt-0.5">
                        <Phone className="w-2.5 h-2.5 text-emerald-400" />
                        <span>{m.phone}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-end justify-end gap-1.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => handleTogglePartnerPlan(m, 'mechanic')}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase transition-colors shrink-0 ${
                          isProPartner(m)
                            ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        }`}
                        title="Toggle paket MITRA PRO / REGULER (demo)"
                      >
                        {isProPartner(m) ? 'PRO' : 'REGULER'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMechanicStatus(m)}
                        className={`px-3 py-1.5 rounded-md text-[10px] font-extrabold uppercase transition-colors shrink-0 ${getMechStatusBadge(
                          m.status
                        )}`}
                        title="Klik untuk mengganti status posko"
                      >
                        {m.status || 'SIAGA'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daftar 4 Toko Sparepart Motor */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 shadow-lg space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
                <Store className="w-4 h-4 text-sky-400" />
                <span>Toko Sparepart Rekanan ({stores.length})</span>
              </div>
              <span className="text-[10px] text-zinc-400">
                Buka {stores.filter((st) => st.is_open !== false).length}/{stores.length}
              </span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {stores.map((st) => {
                const isOpen = st.is_open !== false;
                return (
                  <div key={st.id} className="p-3 rounded-md bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2.5 text-xs min-w-0">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-zinc-100 truncate">{st.name}</span>
                        {isProPartner(st) && (
                          <span className="metric rounded border border-amber-500/60 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-amber-300">
                            MITRA PRO
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 truncate">{st.address}</div>
                      <div className="metric text-[10px] text-zinc-500 mt-0.5">
                        {st.jam_operasional || '08:00 - 20:00 WIB'}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-end justify-end gap-1.5 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => handleTogglePartnerPlan(st, 'store')}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase transition-colors shrink-0 ${
                          isProPartner(st)
                            ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        }`}
                        title="Toggle paket MITRA PRO / REGULER (demo)"
                      >
                        {isProPartner(st) ? 'PRO' : 'REGULER'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStoreStatus(st)}
                        className={`px-3 py-1.5 rounded-md text-[10px] font-extrabold uppercase transition-colors shrink-0 ${
                          isOpen
                            ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                        }`}
                        title="Klik untuk membuka / menutup toko"
                      >
                        {isOpen ? 'Buka' : 'Tutup'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Log Operasional Panggilan Darurat */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
            <Route className="w-4 h-4 text-amber-400" />
            <span>Log Panggilan &amp; Rute Disposisi</span>
          </div>

          <div className="flex items-center gap-1 bg-zinc-950/80 p-1 rounded-md text-xs self-start sm:self-auto flex-wrap">
            {[
              { id: 'ALL', label: `Semua (${orders.length})` },
              { id: 'ACTIVE', label: `Aktif (${metrics.activeCount})` },
              { id: 'SELESAI', label: `Selesai (${metrics.completedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredOrders.map((ord) => {
              const isFocused =
                monitoredOrder && Number(monitoredOrder.order_id) === Number(ord.order_id);
              return (
                <div
                  key={ord.order_id}
                  onClick={() => setFocusedOrderId(ord.order_id)}
                  className={`p-4 rounded-lg border cursor-pointer transition-colors space-y-2.5 min-w-0 ${
                    isFocused
                      ? 'bg-zinc-950 border-sky-500/60 ring-1 ring-sky-500/60'
                      : 'bg-zinc-950/80 border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-zinc-50">
                        #{ord.order_id} • {ord.customer_name}
                      </div>
                      <div className="text-xs text-amber-300 font-bold mt-0.5">
                        {ord.issue_type}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${getStatusBadgeStyle(
                          ord.order_status
                        )}`}
                      >
                        {ord.order_status}
                      </span>
                      <span
                        className="p-1.5 rounded-lg bg-zinc-800/80 text-zinc-300"
                        title="Lihat rute di peta"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-zinc-400 space-y-0.5">
                    <div>Montir: {ord.mechanic_name}</div>
                    <div>
                      Rute:{' '}
                      {ord.store_name
                        ? `Singgah ${ord.store_name}`
                        : 'Langsung ke lokasi'}
                      {ord.total_km ? ` • ${Number(ord.total_km).toFixed(2)} km` : ''}
                      {ord.eta_minutes ? ` (~${ord.eta_minutes} mnt)` : ''}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-dashed border-zinc-700 flex items-center justify-between text-xs">
                    <span className="text-zinc-400 flex items-center gap-1 text-[11px]">
                      <Clock className="w-3 h-3" />
                      {ord.created_at
                        ? new Date(ord.created_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-'}
                    </span>
                    <span className="metric tabular-nums text-base font-black text-emerald-300">
                      Rp {Number(ord.total_cost || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-zinc-500">
            Belum ada data panggilan darurat pada filter ini.
          </div>
        )}
      </div>
    </div>
  );
}