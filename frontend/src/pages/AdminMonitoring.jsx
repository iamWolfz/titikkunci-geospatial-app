import React, { useState, useEffect } from 'react';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { orderAPI, mapAPI } from '../services/api.js';
import {
  Compass,
  Activity,
  CheckCircle2,
  Clock,
  AlertCircle,
  Wrench,
  Bike,
  ShieldCheck,
  TrendingUp,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';

export default function AdminMonitoring({ setActivePage }) {
  const [orders, setOrders] = useState([]);
  const [initialMapData, setInitialMapData] = useState({
    mechanics: [],
    stores: [],
    zones: [],
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordersRes, mapRes] = await Promise.all([
        orderAPI.getAllOrders(),
        mapAPI.getInitialData(),
      ]);

      if (ordersRes.data?.success) {
        setOrders(ordersRes.data.orders || []);
      }
      if (mapRes.data?.success) {
        setInitialMapData(mapRes.data.data);
      }
    } catch (err) {
      console.error('Failed to load admin monitoring data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter orders
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === 'ALL' || o.order_status === statusFilter;
    const matchesSearch =
      searchQuery === '' ||
      (o.customer_name && o.customer_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (o.mechanic_name && o.mechanic_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      String(o.order_id).includes(searchQuery);
    return matchesStatus && matchesSearch;
  });

  // Calculate statistics
  const totalOrders = orders.length;
  const selesaiCount = orders.filter((o) => o.order_status === 'SELESAI').length;
  const prosesCount = orders.filter((o) => o.order_status === 'PROSES').length;
  const pendingCount = orders.filter((o) => o.order_status === 'PENDING').length;
  const totalTarif = orders.reduce((sum, o) => sum + (Number(o.total_cost) || 0), 0);
  const siagaMechanicsCount = initialMapData.mechanics.filter((m) => m.status === 'SIAGA').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-blue-900/40 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <Compass className="w-5 h-5 animate-spin-slow" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Monitoring Spasial & Disposisi Pusat GIS
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Pusat pantauan log sebaran insiden darurat, rute penanganan montir, dan metrik kinerja di seluruh koridor Pangkalpinang - Balunijuk.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 transition flex items-center gap-2 shadow-md w-fit"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Total Insiden</span>
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-white">{totalOrders}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Database MySQL</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Sedang Ditangani</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400">{prosesCount + pendingCount}</div>
          <div className="text-[11px] text-amber-300/80 mt-0.5">{prosesCount} proses, {pendingCount} antre</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Selesai Ditangani</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">{selesaiCount}</div>
          <div className="text-[11px] text-emerald-300/80 mt-0.5">Berhasil diperbaiki</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Montir Siaga</span>
            <Wrench className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">{siagaMechanicsCount} Pos</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Siap di-dispatch</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Total Transaksi</span>
            <TrendingUp className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">
            Rp {(totalTarif / 1000).toFixed(0)}k
          </div>
          <div className="text-[11px] text-emerald-400 mt-0.5">Transparansi tarif</div>
        </div>
      </div>

      {/* Main Spatial Map Overview */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-red-500" />
            <h3 className="font-bold text-white text-sm">
              Sebaran Geografis Insiden & Pos Montir (MySQL Spatial SRID 4326)
            </h3>
          </div>
          {selectedOrder && (
            <span className="text-xs bg-red-950 text-red-300 px-3 py-1 rounded-xl border border-red-800">
              Fokus Rute: Order #{selectedOrder.order_id} ({selectedOrder.customer_name})
            </span>
          )}
        </div>

        <EmergencyMap
          incidentPoint={selectedOrder ? selectedOrder.incident_location : { lat: -2.115, lng: 106.111 }}
          mechanics={initialMapData.mechanics}
          stores={initialMapData.stores}
          zones={initialMapData.zones}
          routeLine={selectedOrder?.route_line || []}
          isDraggable={false}
          height="460px"
        />
      </div>

      {/* Order Logs Table */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-white text-base">Log Panggilan Darurat Lapangan</h3>
            <p className="text-xs text-slate-400">
              Rekaman data spasial insiden, mekanik yang menangani, dan status perbaikan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari pelanggan / montir..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700">
              {['ALL', 'PENDING', 'PROSES', 'SELESAI'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    statusFilter === st
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'ALL' ? 'Semua' : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-700">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-700">
              <tr>
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Montir Penangan</th>
                <th className="py-3 px-4">Koordinat Spasial</th>
                <th className="py-3 px-4">Toko Onderdil</th>
                <th className="py-3 px-4">Tarif</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => {
                  const isSelected = selectedOrder?.order_id === order.order_id;
                  return (
                    <tr
                      key={order.order_id}
                      className={`hover:bg-slate-700/50 transition cursor-pointer ${
                        isSelected ? 'bg-slate-700/80 font-medium' : ''
                      }`}
                      onClick={() => setSelectedOrder(order)}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        #{order.order_id}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-white">{order.customer_name}</div>
                        <div className="text-[11px] text-slate-400">{order.customer_phone}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-200">{order.mechanic_name}</div>
                        <div className="text-[11px] text-slate-400">{order.mechanic_phone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                        {order.incident_location
                          ? `${order.incident_location.lat.toFixed(4)}, ${order.incident_location.lng.toFixed(4)}`
                          : '-'}
                      </td>
                      <td className="py-3 px-4 text-blue-400">
                        {order.store_name || '-'}
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-400">
                        Rp {Number(order.total_cost).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            order.order_status === 'SELESAI'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              : order.order_status === 'PROSES'
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : 'bg-red-950 text-red-300 border border-red-800'
                          }`}
                        >
                          {order.order_status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrder(order);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-blue-600 text-white font-medium text-[11px] transition"
                        >
                          Lihat Rute
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                    Tidak ada data panggilan darurat yang sesuai filter.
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
