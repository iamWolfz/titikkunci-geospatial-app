import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import {
  usePartnerDirectory,
} from '../context/PartnerDirectoryContext.jsx';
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
  Loader2,
} from 'lucide-react';

const isProPartner = (entity) =>
  Boolean(entity?.partner_plan === 'pro' || entity?.is_pro === true);

export default function AdminMonitoring() {
  const {
    mechanics,
    stores,
    zones,
    status: directoryStatus,
    error: directoryError,
    refresh: refreshDirectory,
    applyMechanicStatus,
    applyStoreStatus,
  } = usePartnerDirectory();

  const [orders, setOrders] = useState([]);

  const [focusedOrderId, setFocusedOrderId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'SELESAI'
  const [loading, setLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  const loadInFlightRef = useRef(false);

  const loadOrders = useCallback(async (silent = false) => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    if (!silent) setLoading(true);
    try {
      const ordersRes = await orderAPI.getAllOrders();
      if (ordersRes.data?.success && Array.isArray(ordersRes.data.orders)) {
        setOrders(ordersRes.data.orders);
      }
    } catch (err) {
      console.warn('Gagal memuat data monitoring GIS:', err);
    } finally {
      loadInFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  const loadMonitoringData = useCallback(
    async (silent = false) => {
      await Promise.all([
        loadOrders(silent),
        refreshDirectory({ silent: true }),
      ]);
    },
    [loadOrders, refreshDirectory]
  );

  useEffect(() => {
    loadMonitoringData(false);
    const unsubscribe = subscribeSharedSync(() => {
      loadOrders(true);
    });

    // Polling 10 detik hanya saat tab aktif.
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadOrders(true);
        refreshDirectory({ silent: true });
      }
    }, 10000);

    return () => {
      unsubscribe();
      window.clearInterval(pollId);
    };
  }, [loadMonitoringData, loadOrders, refreshDirectory]);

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
      await applyMechanicStatus(mech.id, nextStatus);
      setStatusBanner(`Status ${mech.name} diubah menjadi ${nextStatus}.`);
    } catch (err) {
      setStatusBanner(
        err?.response?.data?.message ||
          'Gagal mengubah status posko. Perubahan dibatalkan.'
      );
    }
  };

  const handleToggleStoreStatus = async (st) => {
    const nextIsOpen = st.is_open === false;
    try {
      await applyStoreStatus(st.id, nextIsOpen);
      setStatusBanner(`Toko ${st.name} kini ${nextIsOpen ? 'BUKA' : 'TUTUP'}.`);
    } catch (err) {
      setStatusBanner(
        err?.response?.data?.message ||
          'Gagal mengubah status toko. Perubahan dibatalkan.'
      );
    }
  };

  const handleTogglePartnerPlan = async (entity, kind) => {
    const nextPlan = isProPartner(entity) ? 'reguler' : 'pro';
    try {
      const res = await mapAPI.updatePartnerPlan(entity.id, nextPlan, kind);
      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Paket mitra gagal diperbarui.');
      }
      setStatusBanner(
        `${entity.name} kini ${nextPlan === 'pro' ? 'MITRA PRO' : 'MITRA REGULER'}.`
      );
      await refreshDirectory({ silent: true });
    } catch (err) {
      setStatusBanner(
        err?.response?.data?.message ||
          'Gagal mengubah paket mitra. Coba lagi.'
      );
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

  if (
    directoryStatus === 'idle' ||
    (directoryStatus === 'loading' && mechanics.length === 0 && stores.length === 0)
  ) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900" />
        <div className="h-72 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900" />
        <p className="flex items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat direktori mitra dari server...
        </p>
      </div>
    );
  }

  const directoryEmpty = mechanics.length === 0 && stores.length === 0;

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
              {zones.length} Zona • {mechanics.length} Posko • {stores.length} Toko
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

      {directoryError && (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-700/60 bg-amber-950/40 p-3.5 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{directoryError}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshDirectory()}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-amber-600 px-2.5 py-1.5 font-bold text-amber-100 hover:bg-amber-600/20 sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      )}

      {directoryEmpty && !directoryError && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-7 w-7 text-amber-400" />
          <h2 className="text-sm font-bold text-zinc-100">
            Direktori mitra masih kosong
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
            Belum ada pos montir atau toko sparepart di database. Data akan muncul
            otomatis setelah mitra mendaftar melalui halaman Pendaftaran Mitra.
          </p>
        </div>
      )}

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