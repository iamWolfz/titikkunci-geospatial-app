import React, { useState, useEffect, useMemo, useCallback } from 'react';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { mapAPI, orderAPI, subscribeSharedSync } from '../services/api.js';
import {
  Activity,
  Clock,
  CheckCircle2,
  Wrench,
  TrendingUp,
  MapPin,
  Search,
  Store,
  RefreshCw,
} from 'lucide-react';

const FALLBACK_MECHANICS = [
  {
    id: 1,
    name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
    phone: '0812-7182-9301',
    status: 'SIAGA',
    lat: -2.064500,
    lng: 106.074100,
  },
  {
    id: 2,
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    phone: '0813-6890-4412',
    status: 'SIAGA',
    lat: -2.097500,
    lng: 106.108200,
  },
  {
    id: 3,
    name: 'Pos Montir 3 - Gabek Dua (Ahiung)',
    phone: '0821-7526-1096',
    status: 'SIAGA',
    lat: -2.099000,
    lng: 106.109500,
  },
  {
    id: 4,
    name: 'Pos Montir 4 - Pangkalpinang Pusat (Adil)',
    phone: '0812-7499-6753',
    status: 'SIAGA',
    lat: -2.124000,
    lng: 106.111500,
  },
];

const STATUS_FILTERS = ['Semua', 'PENDING', 'PROSES', 'SELESAI', 'BATAL'];

export default function AdminMonitoring() {
  const [mechanics, setMechanics] = useState(FALLBACK_MECHANICS);
  const [stores, setStores] = useState([]);
  const [zones, setZones] = useState([]);
  const [orders, setOrders] = useState([]);

  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const loadMonitoringData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [mapRes, ordersRes] = await Promise.all([
        mapAPI.getInitialData(),
        orderAPI.getAllOrders(),
      ]);

      if (mapRes.data?.success && mapRes.data.data) {
        if (mapRes.data.data.mechanics?.length) {
          setMechanics(mapRes.data.data.mechanics);
        }
        if (mapRes.data.data.stores?.length) {
          setStores(mapRes.data.data.stores);
        }
        if (mapRes.data.data.zones?.length) {
          setZones(mapRes.data.data.zones);
        }
      }

      if (ordersRes.data?.success && Array.isArray(ordersRes.data.orders)) {
        setOrders(ordersRes.data.orders);
      }
    } catch (err) {
      console.warn('Gagal menyinkronkan data Monitoring GIS:', err);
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

  // Kalkulasi KPI Dashboard secara Real-Time
  const kpiStats = useMemo(() => {
    const totalIncidents = orders.length;
    const pendingCount = orders.filter((o) => o.order_status === 'PENDING').length;
    const prosesCount = orders.filter((o) => o.order_status === 'PROSES').length;
    const selesaiCount = orders.filter((o) => o.order_status === 'SELESAI').length;
    const siagaCount = mechanics.filter(
      (m) => !m.status || m.status === 'SIAGA'
    ).length;

    const totalRevenue = orders
      .filter((o) => o.order_status !== 'BATAL')
      .reduce((acc, item) => acc + Number(item.total_cost || 0), 0);

    return {
      totalIncidents,
      ongoingCount: pendingCount + prosesCount,
      pendingCount,
      prosesCount,
      selesaiCount,
      siagaCount,
      totalMechanics: mechanics.length,
      totalRevenue,
    };
  }, [orders, mechanics]);

  // Order yang ditampilkan rutenya pada peta monitoring
  const activeMapOrder = useMemo(() => {
    if (selectedOrderId !== null) {
      const manualMatch = orders.find(
        (o) => Number(o.order_id) === Number(selectedOrderId)
      );
      if (manualMatch) return manualMatch;
    }
    const ongoing = orders.find(
      (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
    );
    return ongoing || orders[0] || null;
  }, [orders, selectedOrderId]);

  // Filter tabel log panggilan darurat
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchStatus =
        statusFilter === 'Semua' || ord.order_status === statusFilter;
      if (!matchStatus) return false;

      if (!q) return true;
      const haystack = [
        `#${ord.order_id}`,
        ord.customer_name,
        ord.customer_phone,
        ord.issue_type,
        ord.notes,
        ord.mechanic_name,
        ord.store_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [orders, statusFilter, searchQuery]);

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
      {/* Top 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Insiden</span>
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-white">
              {kpiStats.totalIncidents}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Tercatat di MySQL Spasial
            </div>
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Sedang Ditangani</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-amber-400">
              {kpiStats.ongoingCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {kpiStats.prosesCount} proses, {kpiStats.pendingCount} antre
            </div>
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Selesai Ditangani</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-emerald-400">
              {kpiStats.selesaiCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Berhasil diperbaiki
            </div>
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Montir Siaga</span>
            <Wrench className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-emerald-400">
              {kpiStats.siagaCount} / {kpiStats.totalMechanics} Pos
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Siap di-dispatch
            </div>
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Akumulasi Tarif</span>
            <TrendingUp className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-white">
              Rp {kpiStats.totalRevenue.toLocaleString('id-ID')}
            </div>
            <div className="text-[11px] text-emerald-400 mt-0.5">
              Non-batal (Tarif pasti)
            </div>
          </div>
        </div>
      </div>

      {/* Spatial Distribution Map Card */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold text-white">
            <MapPin className="w-4 h-4 text-red-400 shrink-0" />
            <span>Sebaran Geografis Insiden & Pos Montir (MySQL Spatial SRID 4326)</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
              Live Sync
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activeMapOrder && (
              <span className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-700">
                Sorotan Rute: <strong className="text-white">#{activeMapOrder.order_id}</strong> ({activeMapOrder.order_status})
              </span>
            )}
            <button
              type="button"
              onClick={() => loadMonitoringData(false)}
              disabled={loading}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1 transition-colors"
              title="Sinkronkan ulang manual"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>

        <EmergencyMap
          incidentPoint={
            activeMapOrder
              ? {
                  lat: Number(activeMapOrder.incident_lat),
                  lng: Number(activeMapOrder.incident_lng),
                }
              : null
          }
          mechanics={mechanics}
          stores={stores}
          zones={zones}
          routeLine={activeMapOrder?.route_line || []}
          isDraggable={false}
          height="450px"
          activeOrder={activeMapOrder}
        />
      </div>

      {/* Emergency Dispatch Log Table */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-white">
              Log Panggilan Darurat Lapangan
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Klik salah satu baris untuk menampilkan rute spasial posko ke titik mogok pada peta di atas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pelanggan / montir / kendala..."
                className="pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
              />
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700 text-[11px]">
              {STATUS_FILTERS.map((st) => {
                const isSelected = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-700 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-3">Order ID</th>
                <th className="py-3 px-3">Pelanggan</th>
                <th className="py-3 px-3">Kendala & Patokan</th>
                <th className="py-3 px-3">Montir Penanganan</th>
                <th className="py-3 px-3">Toko Onderdil</th>
                <th className="py-3 px-3">Koordinat</th>
                <th className="py-3 px-3">Tarif</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((ord) => {
                  const isActiveOnMap =
                    activeMapOrder &&
                    Number(activeMapOrder.order_id) === Number(ord.order_id);
                  return (
                    <tr
                      key={ord.order_id}
                      onClick={() => setSelectedOrderId(ord.order_id)}
                      className={`cursor-pointer transition-colors ${
                        isActiveOnMap
                          ? 'bg-blue-950/35'
                          : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="py-3.5 px-3 font-mono font-bold text-white whitespace-nowrap">
                        #{ord.order_id}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-white">
                          {ord.customer_name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {ord.customer_phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-amber-300">
                          {ord.issue_type}
                        </div>
                        <div className="text-[11px] text-slate-400 max-w-[200px] truncate">
                          {ord.notes || 'Tanpa catatan patokan'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-200">
                          {ord.mechanic_name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {ord.mechanic_phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        {ord.store_name ? (
                          <div className="flex items-center gap-1.5 text-blue-300 font-medium">
                            <Store className="w-3.5 h-3.5 shrink-0" />
                            <span>{ord.store_name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-500">Langsung ke lokasi</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                        {Number(ord.incident_lat).toFixed(4)},
                        <br />
                        {Number(ord.incident_lng).toFixed(4)}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-emerald-400 whitespace-nowrap">
                        Rp {Number(ord.total_cost || 0).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase border ${getStatusBadgeStyle(
                            ord.order_status
                          )}`}
                        >
                          {ord.order_status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrderId(ord.order_id);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                            isActiveOnMap
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                          }`}
                        >
                          {isActiveOnMap ? 'Aktif di Peta' : 'Lihat Rute'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    Tidak ada catatan panggilan darurat yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}