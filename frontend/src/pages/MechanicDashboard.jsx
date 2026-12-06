import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePartnerDirectory } from '../context/PartnerDirectoryContext.jsx';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { orderAPI, subscribeSharedSync } from '../services/api.js';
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
  FileText,
  MessageCircle,
  ShieldCheck,
  X,
  Route,
  Clock,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

function formatWaNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '6281278901234';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('62')) return digits;
  return '62' + digits;
}

function buildTriageWaUrl(order) {
  const motorNote = String(order?.notes || '').trim();
  const storeLabel = order?.store_name || 'toko rekanan terdekat';
  const message = [
    `Halo, saya montir TitikKunci untuk Panggilan Darurat #${order?.order_id}.`,
    'Mohon bantu konfirmasi singkat:',
    `1. Merk & tipe motor: ${motorNote || 'silakan sebutkan merk dan tipe motor Bapak/Ibu'}`,
    `2. Kendala: ${order?.issue_type || 'kendala motor'} — apakah sudah sesuai?`,
    '3. Saya cek dulu stok onderdil yang tersedia di posko kami.',
    `4. Jika stok posko tidak ada, saya akan singgah ke ${storeLabel}. Mohon persetujuan pembelian onderdil sesuai nota toko (biaya part dibayar terpisah dari tarif jasa & jarak).`,
    'Silakan balas pesan ini ya. Terima kasih.',
  ].join('\n');

  return `https://wa.me/${formatWaNumber(order?.customer_phone)}?text=${encodeURIComponent(message)}`;
}

function isStoreOpen(store) {
  if (!store) return false;
  if (store.is_open === undefined || store.is_open === null) return true;
  return (
    store.is_open === true ||
    store.is_open === 1 ||
    String(store.is_open).toLowerCase() === 'true'
  );
}

function buildGoogleMapsNavUrl(order, stores = []) {
  if (!order) return 'https://www.google.com/maps';
  const dest = `${order.incident_lat},${order.incident_lng}`;
  const storePool = Array.isArray(stores) ? stores : [];

  let storeCoord = null;
  if (
    order.route_legs?.type === 'multi-stop' &&
    Array.isArray(order.route_legs.storePoint) &&
    order.route_legs.storePoint.length >= 2
  ) {
    storeCoord = order.route_legs.storePoint;
  } else if (order.store_id || order.store_name) {
    const matchedStore = storePool.find(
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
  const {
    mechanics,
    stores,
    zones,
    status: directoryStatus,
    refresh: refreshDirectory,
    applyMechanicStatus,
  } = usePartnerDirectory();

  const [orders, setOrders] = useState([]);

  // Posko aktif terkunci permanen ke akun montir yang sedang login. Tidak ada
  // pemindahan posko manual agar montir tidak dapat mengakses posko montir lain.
  const activeMechanicId = useMemo(() => {
    if (user?.role === 'mechanic' && user?.id) {
      return Number(user.id);
    }
    return null;
  }, [user]);

  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedWaypointStoreId, setSelectedWaypointStoreId] = useState('');
  const [waypointSaving, setWaypointSaving] = useState(false);
  const [waypointFeedback, setWaypointFeedback] = useState('');

  const activeMechanicIdRef = useRef(activeMechanicId);
  const knownOngoingIdsRef = useRef(null);
  const loadInFlightRef = useRef(false);

  useEffect(() => {
    activeMechanicIdRef.current = activeMechanicId;
    knownOngoingIdsRef.current = null;
  }, [activeMechanicId]);

  const loadOrders = useCallback(async (silent = false) => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    if (!silent) setLoading(true);
    try {
      const ordersRes = await orderAPI.getAllOrders();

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
      loadInFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  const loadDashboardData = useCallback(
    async (silent = false) => {
      await Promise.all([
        loadOrders(silent),
        refreshDirectory({ silent: true }),
      ]);
    },
    [loadOrders, refreshDirectory]
  );

  useEffect(() => {
    loadDashboardData(false);
    const unsubscribe = subscribeSharedSync(() => {
      loadOrders(true);
    });

    // Polling ringan 10 detik, hanya saat tab terlihat, untuk order & status posko.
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
  }, [loadDashboardData, loadOrders, refreshDirectory]);

  const currentMechanic = useMemo(
    () =>
      mechanics.find((m) => Number(m.id) === Number(activeMechanicId)) || null,
    [mechanics, activeMechanicId]
  );

  // Akun login montir tidak ditemukan di direktori DB — panel menolak fallback ke posko lain.
  const isMechanicMissing =
    user?.role === 'mechanic' &&
    directoryStatus === 'ready' &&
    mechanics.length > 0 &&
    !mechanics.some((m) => Number(m.id) === Number(user.id));

  // Aksen pit-wall mengikuti status posko aktif (SIAGA / SIBUK / OFFLINE)
  const poskoStatusAccent = (() => {
    const status = currentMechanic?.status || 'SIAGA';
    if (status === 'SIBUK') return 'border-l-amber-500';
    if (status === 'OFFLINE') return 'border-l-zinc-600';
    return 'border-l-emerald-500';
  })();

  const poskoOrders = useMemo(
    () => orders.filter((o) => Number(o.mechanic_id) === Number(activeMechanicId)),
    [orders, activeMechanicId]
  );

  const displayedOrder = useMemo(() => {
    if (selectedOrderId !== null) {
      const found = poskoOrders.find(
        (o) => Number(o.order_id) === Number(selectedOrderId)
      );
      if (found) return found;
    }

    return (
      poskoOrders.find(
        (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
      ) || null
    );
  }, [selectedOrderId, poskoOrders]);

  const isPreviewingHistory =
    displayedOrder &&
    (displayedOrder.order_status === 'SELESAI' ||
      displayedOrder.order_status === 'BATAL');

  const handleUpdateMechanicStatus = async (newStatus) => {
    if (!currentMechanic) {
      setStatusBanner('Posko aktif belum tersedia. Muat ulang direktori mitra.');
      return;
    }
    try {
      await applyMechanicStatus(currentMechanic.id, newStatus);
      setStatusBanner(`Status ${currentMechanic.name} diperbarui menjadi: ${newStatus}`);
    } catch (err) {
      setStatusBanner(
        err?.response?.data?.message ||
          'Gagal memperbarui status posko. Perubahan dibatalkan.'
      );
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      await orderAPI.updateOrderStatus(orderId, newStatus);
      const nextMechStatus = newStatus === 'PROSES' ? 'SIBUK' : 'SIAGA';
      const poskoLabel = currentMechanic?.name || 'Posko';

      if (newStatus === 'SELESAI') {
        setSelectedOrderId(null);
        setStatusBanner(
          `Order #${orderId} selesai. ${poskoLabel} kembali ke mode SIAGA.`
        );
      } else {
        setStatusBanner(
          `Status ${poskoLabel} diperbarui menjadi: ${nextMechStatus}`
        );
      }

      await loadDashboardData(true);
    } catch (err) {
      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        null;
      setStatusBanner(
        serverMessage
          ? `Gagal memperbarui status pesanan: ${serverMessage}`
          : 'Gagal memperbarui status pesanan. Coba lagi.'
      );
    }
  };

  const openStores = useMemo(() => stores.filter(isStoreOpen), [stores]);
  // Tampilan dropdown saja: MITRA PRO di atas, tanpa mengubah urutan data rute.
  const sortedOpenStores = useMemo(
    () =>
      [...openStores].sort(
        (a, b) => Number(b.partner_plan === 'pro') - Number(a.partner_plan === 'pro')
      ),
    [openStores]
  );

  const handleUpdateWaypoint = async (storeId) => {
    if (!displayedOrder || waypointSaving) return;
    const orderStatus = String(displayedOrder.order_status || '').toUpperCase();
    if (orderStatus !== 'PENDING' && orderStatus !== 'PROSES') return;
    const cleanStoreId = storeId ? Number(storeId) : null;
    const store = cleanStoreId
      ? stores.find((s) => Number(s.id) === cleanStoreId)
      : null;

    setWaypointSaving(true);
    setWaypointFeedback('');
    try {
      const res = await orderAPI.updateWaypoint(displayedOrder.order_id, {
        store_id: cleanStoreId,
        store_name: store?.name || null,
        store_address: store?.address || null,
        store_open_hours: store?.jam_operasional || null,
      });
      const updated = res.data?.order;
      setWaypointFeedback(
        res.data?.success === false
          ? res.data.message || 'Waypoint gagal diperbarui.'
          : cleanStoreId
          ? `Rute diperbarui: singgah ${store?.name || 'toko rekanan'}. ${
              updated?.total_km
                ? `${Number(updated.total_km).toFixed(2)} km · `
                : ''
            }total Rp ${Number(updated?.total_cost || 0).toLocaleString('id-ID')}.`
          : `Rute diperbarui: stok posko, langsung ke lokasi. ${
              updated?.total_km
                ? `${Number(updated.total_km).toFixed(2)} km · `
                : ''
            }total Rp ${Number(updated?.total_cost || 0).toLocaleString('id-ID')}.`
      );
      setStatusBanner(
        `Waypoint Panggilan #${displayedOrder.order_id} diperbarui. Pelanggan akan menerima notifikasi rute & tarif terbaru.`
      );
      await loadDashboardData(true);
    } catch (err) {
      setWaypointFeedback(
        err?.response?.data?.message ||
          'Gagal memperbarui waypoint. Coba lagi atau gunakan stok posko.'
      );
    } finally {
      setWaypointSaving(false);
    }
  };

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'PENDING':
        return 'bg-rose-600 text-white';
      case 'PROSES':
        return 'bg-amber-500 text-zinc-900';
      case 'SELESAI':
        return 'bg-emerald-600 text-white';
      case 'BATAL':
        return 'bg-zinc-700 text-zinc-100';
      default:
        return 'bg-zinc-800 text-zinc-400';
    }
  };

  const getZoneTagStyle = (zoneStr) => {
    const z = String(zoneStr || '').toUpperCase();
    if (z.includes('ZONA 4')) return 'bg-violet-500/15 text-violet-300';
    if (z.includes('ZONA 3')) return 'bg-amber-500/15 text-amber-300';
    if (z.includes('ZONA 2')) return 'bg-sky-500/15 text-emerald-300';
    return 'bg-emerald-500/15 text-emerald-300';
  };

  // Skeleton saat direktori mitra masih dimuat pertama kali.
  if (
    !currentMechanic &&
    (directoryStatus === 'idle' || directoryStatus === 'loading')
  ) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900 lg:col-span-7" />
          <div className="h-80 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900 lg:col-span-5" />
        </div>
        <p className="flex items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memuat direktori posko dari server...
        </p>
      </div>
    );
  }

  // Direktori kosong / akun montir tidak terdaftar — tidak ada fallback posko lain.
  if (!currentMechanic) {
    return (
      <div className="rounded-lg border border-amber-700/60 bg-amber-950/40 p-6 text-center">
        <AlertTriangle className="mx-auto mb-3 h-7 w-7 text-amber-400" />
        <h2 className="text-sm font-bold text-amber-200">
          {isMechanicMissing
            ? 'Akun montir tidak ditemukan di direktori'
            : 'Belum ada pos montir terdaftar'}
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-amber-100/80">
          {isMechanicMissing
            ? 'Posko aktif terkunci pada akun montir yang sedang login. Hubungi admin bila akun ini belum terdaftar sebagai pos montir.'
            : 'Direktori mitra dari server kosong. Daftarkan pos montir baru melalui halaman Pendaftaran Mitra agar data tersimpan di database.'}
        </p>
        <button
          type="button"
          onClick={() => refreshDirectory()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-amber-600 bg-amber-600/20 px-3.5 py-2 text-xs font-bold text-amber-100 transition-colors hover:bg-amber-600/30"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang Direktori
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Minimalist Tactical Control Header */}
      <div
        className={`bg-zinc-900 border border-zinc-800 border-l-4 ${poskoStatusAccent} rounded-lg p-5 shadow-lg space-y-4`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-zinc-100 tracking-tight">
                  Panel Disposisi Montir Lapangan
                </h1>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${getZoneTagStyle(
                    currentMechanic?.zone
                  )}`}
                >
                  {currentMechanic?.zone || 'WILAYAH OPERASIONAL BANGKA'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/15 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div className="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                <span>
                  Posko Aktif:{' '}
                  <strong className="text-zinc-100">{currentMechanic?.name}</strong>
                </span>
                <span className="text-zinc-700">•</span>
                <span className="text-emerald-400 metric flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {currentMechanic?.phone}
                </span>
              </div>
            </div>
          </div>

          {/* Status Posko Switcher (Tanpa Nested Borders) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-zinc-950/80 border border-zinc-800 p-1.5 rounded-lg self-start lg:self-auto w-full sm:w-auto max-w-full min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 px-2 shrink-0">
              Status:
            </span>
            {['SIAGA', 'SIBUK', 'OFFLINE'].map((st) => {
              const isSelected = (currentMechanic.status || 'SIAGA') === st;
              const activeCls =
                st === 'SIAGA'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : st === 'SIBUK'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-zinc-700 text-white shadow-sm';
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleUpdateMechanicStatus(st)}
                  className={`flex-1 sm:flex-none px-2.5 py-1.5 rounded-md text-[11px] font-extrabold transition-colors flex items-center justify-center gap-1.5 shrink-0 min-w-[88px] ${
                    isSelected
                      ? activeCls
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                  }`}
                >
                  {st !== 'OFFLINE' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        st === 'SIAGA' ? 'bg-emerald-300' : 'bg-amber-300'
                      }`}
                    />
                  )}
                  <span>{st}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Refresh Order Masuk */}
        <div className="pt-3.5 border-t border-zinc-700/70 flex items-center justify-end">
          <button
            type="button"
            onClick={() => loadDashboardData(false)}
            disabled={loading}
            className="px-3.5 py-2 rounded-md bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-700/70 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 self-start sm:self-auto transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Order Masuk</span>
          </button>
        </div>
      </div>

      {/* Status Notification Banner */}
      {statusBanner && (
        <div className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-800/60 text-emerald-200 text-xs flex items-center justify-between">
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

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Dark Tactical Navigation Map (7 Cols) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
            <div className="flex min-w-0 items-center gap-2 font-bold text-zinc-200">
              <Navigation className="w-4 h-4 shrink-0 text-rose-400" />
              <span className="truncate">Rute Jalan Posko ke Titik Kerusakan</span>
            </div>
            {displayedOrder && !isPreviewingHistory ? (
              <span className="metric text-[11px] font-bold text-emerald-400 shrink-0 whitespace-nowrap">
                Order #{displayedOrder.order_id} • {displayedOrder.order_status}
              </span>
            ) : (
              <span className="metric text-[11px] text-zinc-400 shrink-0 whitespace-nowrap">
                Mode Standby • Menunggu Panggilan
              </span>
            )}
          </div>

          <EmergencyMap
            incidentPoint={
              displayedOrder && !isPreviewingHistory
                ? {
                    lat: Number(displayedOrder.incident_lat),
                    lng: Number(displayedOrder.incident_lng),
                  }
                : null
            }
            mechanics={mechanics}
            stores={stores}
            zones={zones}
            routeLine={
              displayedOrder && !isPreviewingHistory
                ? displayedOrder.route_line || []
                : []
            }
            routeLegs={
              displayedOrder && !isPreviewingHistory
                ? displayedOrder.route_legs || null
                : null
            }
            isDraggable={false}
            height="clamp(340px, 52vh, 460px)"
            activeOrder={
              displayedOrder && !isPreviewingHistory ? displayedOrder : null
            }
            theme="dark"
          />

          {displayedOrder && !isPreviewingHistory && (
            <div className="bg-zinc-900 border border-zinc-700/70 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>
                  Titik Mogok:{' '}
                  <strong className="text-zinc-100 metric">
                    {Number(displayedOrder.incident_lat).toFixed(6)},{' '}
                    {Number(displayedOrder.incident_lng).toFixed(6)}
                  </strong>
                </span>
              </div>

              <a
                href={buildGoogleMapsNavUrl(displayedOrder, stores)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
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
            <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-5 shadow-lg space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                      displayedOrder.order_status === 'PENDING'
                        ? 'bg-rose-600 text-white'
                        : displayedOrder.order_status === 'PROSES'
                        ? 'bg-amber-500 text-zinc-900'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    <Radio className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="flex flex-wrap items-baseline gap-x-2 text-sm sm:text-base font-extrabold text-zinc-100">
                      <span>
                        {isPreviewingHistory ? 'Arsip Panggilan' : 'Panggilan Darurat'}
                      </span>
                      <span className="metric text-xl sm:text-2xl font-black tracking-tight text-white">
                        #{displayedOrder.order_id}
                      </span>
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Ditugaskan ke: {displayedOrder.mechanic_name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider ${getStatusBadgeStyle(
                      displayedOrder.order_status
                    )}`}
                  >
                    {displayedOrder.order_status}
                  </span>
                  {displayedOrder.pass_active && (
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 metric">
                      Pass · Hemat Rp {Number(displayedOrder.pass_savings || 0).toLocaleString('id-ID')}
                    </span>
                  )}
                  {isPreviewingHistory && (
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold flex items-center gap-1 transition-colors"
                      title="Kembali ke mode standby"
                    >
                      <X className="w-3 h-3" />
                      <span>Tutup</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Customer & Issue Details — data krusial lapangan diperbesar */}
              <div className="bg-zinc-950 border border-zinc-700 rounded-md p-4 space-y-3 text-sm">
                <div className="flex justify-between items-start gap-2">
                  <span className="text-[13px] text-zinc-300 shrink-0">Nama Pelanggan</span>
                  <strong className="text-sm sm:text-base font-bold text-zinc-50 text-right break-words min-w-0">
                    {displayedOrder.customer_name}
                  </strong>
                </div>

                <div className="flex justify-between items-start gap-2">
                  <span className="text-[13px] text-zinc-300 shrink-0">WhatsApp Pelanggan</span>
                  <a
                    href={`https://wa.me/${formatWaNumber(displayedOrder.customer_phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="metric text-sm sm:text-base font-bold text-emerald-300 hover:underline flex items-center justify-end gap-1 break-all min-w-0"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{displayedOrder.customer_phone}</span>
                  </a>
                </div>

                <div className="flex justify-between items-start gap-2">
                  <span className="text-[13px] text-zinc-300 shrink-0">Kendala Kerusakan</span>
                  <strong className="text-base font-bold text-amber-300 text-right break-words min-w-0">
                    {displayedOrder.issue_type}
                  </strong>
                </div>

                <div className="flex justify-between items-start gap-2">
                  <span className="text-[13px] text-zinc-300 flex items-center gap-1 shrink-0">
                    <Store className="w-3.5 h-3.5 text-emerald-400" /> Singgah Toko
                  </span>
                  <strong className="text-sm font-semibold text-emerald-300 text-right break-words min-w-0">
                    {displayedOrder.store_name || 'Langsung ke lokasi'}
                  </strong>
                </div>

                {displayedOrder.total_km && (
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-[13px] text-zinc-300 flex items-center gap-1 shrink-0">
                      <Route className="w-3.5 h-3.5 text-zinc-500" /> Jarak &amp; ETA
                    </span>
                    <strong className="text-sm text-zinc-100 metric text-right flex items-center justify-end gap-1.5 min-w-0">
                      <span>{Number(displayedOrder.total_km).toFixed(2)} km</span>
                      {displayedOrder.eta_minutes && (
                        <span className="text-emerald-300 flex items-center gap-0.5">
                          (<Clock className="w-3 h-3" /> ~{displayedOrder.eta_minutes} mnt)
                        </span>
                      )}
                    </strong>
                  </div>
                )}

                <div className="pt-1 space-y-1.5">
                  <div className="text-[13px] text-zinc-300 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Patokan / Merk Motor</span>
                  </div>
                  <div className="bg-zinc-950 border border-zinc-700 rounded-md px-3 py-2.5 text-sm text-zinc-100 break-words">
                    {displayedOrder.notes || 'Tidak ada catatan patokan tambahan.'}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-zinc-700/70 flex justify-between items-center gap-2">
                  <span className="text-[13px] text-zinc-300">Total Tarif Jasa &amp; Jarak</span>
                  <span className="text-xl sm:text-2xl font-black text-emerald-300 shrink-0">
                    Rp {Number(displayedOrder.total_cost || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {/* Tombol aksi utama status pesanan (di atas Kendali Titik Singgah) */}
              <div className="space-y-2.5">
                {displayedOrder.order_status === 'PENDING' &&
                  displayedOrder.customer_phone && (
                    <a
                      href={buildTriageWaUrl(displayedOrder)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Chat Triase WA Pelanggan</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                {displayedOrder.order_status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateOrderStatus(displayedOrder.order_id, 'PROSES')
                    }
                    className="w-full py-3.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Terima &amp; Berangkat ke Lokasi</span>
                  </button>
                )}

                {displayedOrder.order_status === 'PROSES' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateOrderStatus(displayedOrder.order_id, 'SELESAI')
                    }
                    className="w-full py-3.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Konfirmasi Perbaikan Selesai</span>
                  </button>
                )}

                {displayedOrder.order_status === 'SELESAI' && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 flex items-center justify-between gap-2 text-xs text-emerald-300">
                    <span>Pesanan telah rampung.</span>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shrink-0 transition-colors"
                    >
                      Kembali ke Standby
                    </button>
                  </div>
                )}

                {displayedOrder.order_status === 'BATAL' && (
                  <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-700/60 flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>Pesanan dibatalkan pelanggan.</span>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      className="px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-[11px] shrink-0 transition-colors"
                    >
                      Tutup
                    </button>
                  </div>
                )}
              </div>

              {/* Kendali titik singgah: stok posko vs toko rekanan yang masih buka */}
              {!isPreviewingHistory && (
                <div className="rounded-md border border-dashed border-zinc-700 bg-zinc-950 p-3.5 space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                    <Route className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Kendali Titik Singgah</span>
                  </div>

                  {waypointFeedback && (
                    <div className="rounded-md bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-[11px] text-emerald-300">
                      {waypointFeedback}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={waypointSaving}
                    onClick={() => handleUpdateWaypoint(null)}
                    className={`w-full py-2.5 px-3 rounded-md border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      displayedOrder.store_id
                        ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Gunakan Stok Posko (Langsung ke Lokasi)</span>
                  </button>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={selectedWaypointStoreId}
                      onChange={(event) =>
                        setSelectedWaypointStoreId(event.target.value)
                      }
                      disabled={waypointSaving || openStores.length === 0}
                      className="min-w-0 flex-1 rounded-md bg-zinc-900 border border-zinc-700 px-3 py-2 text-xs text-zinc-200 disabled:opacity-50"
                      aria-label="Pilih toko sparepart rekanan"
                    >
                      <option value="">Pilih toko rekanan (buka)...</option>
                      {sortedOpenStores.map((store) => (
                        <option key={store.id} value={store.id}>
                          {store.partner_plan === 'pro' ? '[MITRA PRO] · ' : ''}
                          {store.name}
                          {store.jam_operasional
                            ? ` · ${store.jam_operasional}`
                            : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={waypointSaving || !selectedWaypointStoreId}
                      onClick={() =>
                        handleUpdateWaypoint(Number(selectedWaypointStoreId))
                      }
                      className="shrink-0 px-3.5 py-2 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {waypointSaving ? 'Menghitung...' : 'Terapkan Toko'}
                    </button>
                  </div>

                  {openStores.length === 0 && (
                    <p className="text-[11px] text-zinc-500">
                      Belum ada toko rekanan berstatus buka. Gunakan stok posko.
                    </p>
                  )}
                </div>
              )}


            </div>
          ) : (
            <div className="bg-zinc-900 border border-dashed border-zinc-800 rounded-lg p-7 text-center space-y-2.5 shadow-lg">
              <div className="w-11 h-11 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-400 mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-zinc-100">
                Posko Dalam Mode Standby ({currentMechanic.status || 'SIAGA'})
              </h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Tidak ada panggilan darurat aktif untuk posko ini. Anda dapat memilih riwayat di bawah untuk meninjau rute sebelumnya.
              </p>
            </div>
          )}

          {/* Antrean & Riwayat Disposisi */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 shadow-lg space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-200">
                Antrean &amp; Riwayat
              </h3>

              <div className="flex items-center gap-1 bg-zinc-950/80 p-1 rounded-md text-[11px] flex-wrap">
                <span className="px-2.5 py-1 rounded-lg font-bold bg-emerald-600 text-white">
                  Posko Ini ({poskoOrders.length})
                </span>
              </div>
            </div>

            {poskoOrders.length > 0 ? (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {poskoOrders.map((ord) => {
                  const isSelected =
                    displayedOrder &&
                    Number(displayedOrder.order_id) === Number(ord.order_id);
                  return (
                    <button
                      key={ord.order_id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.order_id)}
                      className={`w-full text-left p-3.5 rounded-md border border-zinc-800 transition-colors flex items-center justify-between gap-2 min-w-0 ${
                        isSelected
                          ? 'bg-zinc-800/90 ring-1 ring-emerald-500/60'
                          : 'bg-zinc-950/80 border border-zinc-800/70 hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-100 truncate">
                          #{ord.order_id} • {ord.customer_name}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {ord.issue_type} • Rp{' '}
                          {Number(ord.total_cost || 0).toLocaleString('id-ID')}
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase shrink-0 ${getStatusBadgeStyle(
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
              <div className="py-6 text-center text-xs text-zinc-500">
                Belum ada riwayat pesanan pada filter ini.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}