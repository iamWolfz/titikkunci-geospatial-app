import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { mapAPI, orderAPI } from '../services/api.js';
import {
  Wrench,
  CheckCircle,
  AlertTriangle,
  Clock,
  Phone,
  Navigation,
  Compass,
  MapPin,
  Check,
  X,
  Radio,
  ExternalLink,
  ShieldCheck,
  Bike,
  Activity,
} from 'lucide-react';

export default function MechanicDashboard({ setActivePage }) {
  const { user, quickSwitch } = useAuth();

  // Active mechanic id (default to 1 - Budi Santoso if not a mechanic)
  const mechanicId = user?.role === 'mechanic' ? user.id : 1;
  const [mechanicStatus, setMechanicStatus] = useState(user?.status_active || 'SIAGA');

  const [orders, setOrders] = useState([]);
  const [activeDispatch, setActiveDispatch] = useState(null);
  const [initialMapData, setInitialMapData] = useState({
    mechanics: [],
    stores: [],
    zones: [],
  });
  const [loading, setLoading] = useState(true);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [message, setMessage] = useState('');

  // Fetch initial map layers and orders
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [mapRes, ordersRes] = await Promise.all([
          mapAPI.getInitialData(),
          orderAPI.getAllOrders(),
        ]);

        if (mapRes.data?.success) {
          setInitialMapData(mapRes.data.data);
          const currentMech = mapRes.data.data.mechanics.find((m) => m.id === mechanicId);
          if (currentMech) {
            setMechanicStatus(currentMech.status);
          }
        }

        if (ordersRes.data?.success) {
          const allOrders = ordersRes.data.orders || [];
          setOrders(allOrders);

          // Find active dispatch for this mechanic
          const currentOngoing = allOrders.find(
            (o) => o.mechanic_id === mechanicId && (o.order_status === 'PROSES' || o.order_status === 'PENDING')
          );
          if (currentOngoing) {
            setActiveDispatch(currentOngoing);
          } else if (allOrders.length > 0) {
            setActiveDispatch(allOrders[0]);
          }
        }
      } catch (err) {
        console.error('Error loading mechanic dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [mechanicId]);

  // Handle Mechanic Status Change (SIAGA / SIBUK / OFFLINE)
  const handleStatusChange = async (newStatus) => {
    setStatusUpdating(true);
    setMessage('');
    try {
      const res = await mapAPI.updateMechanicStatus(mechanicId, newStatus);
      if (res.data?.success) {
        setMechanicStatus(newStatus);
        setMessage(`Status operasional berhasil diubah menjadi: ${newStatus}`);
      }
    } catch (e) {
      console.error('Failed to update status:', e);
      setMessage('Gagal mengubah status montir.');
    } finally {
      setStatusUpdating(false);
    }
  };

  // Handle Order Status Transitions: PENDING -> PROSES -> SELESAI
  const handleUpdateOrderStatus = async (orderId, targetStatus) => {
    try {
      const res = await orderAPI.updateOrderStatus(orderId, targetStatus);
      if (res.data?.success) {
        // Update local list
        setOrders((prev) =>
          prev.map((o) => (o.order_id === orderId ? { ...o, order_status: targetStatus } : o))
        );

        if (activeDispatch && activeDispatch.order_id === orderId) {
          setActiveDispatch((prev) => ({ ...prev, order_status: targetStatus }));
        }

        if (targetStatus === 'PROSES') {
          setMechanicStatus('SIBUK');
          setMessage(`Pesanan #${orderId} telah DITERIMA. Silakan segera menuju lokasi pelanggan!`);
        } else if (targetStatus === 'SELESAI') {
          setMechanicStatus('SIAGA');
          setMessage(`Perbaikan pesanan #${orderId} SELESAI! Posko Anda kembali SIAGA.`);
        }
      }
    } catch (err) {
      console.error('Error updating order:', err);
      setMessage('Gagal memperbarui status order.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Mechanic Header Card */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700 rounded-3xl p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-950">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-white">Panel Disposisi Montir Lapangan</h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-amber-300 border border-slate-700">
                  Posko Pangkalpinang - UBB
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Mekanik Bertugas:{' '}
                <strong className="text-white">
                  {user?.role === 'mechanic' ? user.full_name : 'Budi Santoso (Pos Pangkalpinang)'}
                </strong>{' '}
                • 📞 0813-6812-3456
              </p>
            </div>
          </div>

          {/* Status Toggle Buttons */}
          <div className="flex items-center gap-1.5 p-1.5 bg-slate-950/80 rounded-2xl border border-slate-700/80">
            <span className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
              Status Posko:
            </span>
            <button
              type="button"
              onClick={() => handleStatusChange('SIAGA')}
              disabled={statusUpdating}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                mechanicStatus === 'SIAGA'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/50 ring-1 ring-emerald-400'
                  : 'text-slate-400 hover:text-emerald-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              SIAGA
            </button>
            <button
              type="button"
              onClick={() => handleStatusChange('SIBUK')}
              disabled={statusUpdating}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                mechanicStatus === 'SIBUK'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-900/50 ring-1 ring-amber-400'
                  : 'text-slate-400 hover:text-amber-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              SIBUK
            </button>
            <button
              type="button"
              onClick={() => handleStatusChange('OFFLINE')}
              disabled={statusUpdating}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                mechanicStatus === 'OFFLINE'
                  ? 'bg-slate-700 text-white shadow ring-1 ring-slate-500'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              OFFLINE
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div className="p-4 rounded-2xl bg-emerald-950/80 border border-emerald-700/70 text-emerald-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span>{message}</span>
          </div>
          <button type="button" onClick={() => setMessage('')} className="text-slate-400 hover:text-white font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main Grid: Incoming Alerts & Spatial Navigation Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Map Navigation & Active Route Preview (7 Cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-300 px-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <Navigation className="w-4 h-4 text-red-500" />
              <span>Rute Navigasi Montir ke Titik Kerusakan (Leaflet Polyline)</span>
            </div>
            {activeDispatch && (
              <span className="font-mono text-emerald-400 text-[11px]">
                Order #{activeDispatch.order_id} ({activeDispatch.order_status})
              </span>
            )}
          </div>

          <EmergencyMap
            incidentPoint={activeDispatch ? activeDispatch.incident_location : { lat: -2.0912, lng: 106.1098 }}
            mechanics={initialMapData.mechanics}
            stores={initialMapData.stores}
            zones={initialMapData.zones}
            routeLine={activeDispatch?.route_line || []}
            isDraggable={false}
            height="480px"
          />

          {/* Quick Navigation Links */}
          {activeDispatch && activeDispatch.incident_location && (
            <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-red-400" />
                <span className="text-slate-300">
                  Titik Mogok Pelanggan:{' '}
                  <strong className="text-white font-mono">
                    {activeDispatch.incident_location.lat.toFixed(6)}, {activeDispatch.incident_location.lng.toFixed(6)}
                  </strong>
                </span>
              </div>

              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${activeDispatch.incident_location.lat},${activeDispatch.incident_location.lng}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition flex items-center gap-1.5 shadow-md shadow-blue-950"
              >
                <span>Buka di Google Maps GPS</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Right Column: Dispatch Alert Details & Dispatch Actions (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          {activeDispatch ? (
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-red-500/20 text-red-400">
                    <Radio className="w-4 h-4 animate-pulse" />
                  </span>
                  <h3 className="font-bold text-white text-sm">
                    Panggilan Darurat #{activeDispatch.order_id}
                  </h3>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                    activeDispatch.order_status === 'PROSES'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : activeDispatch.order_status === 'SELESAI'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/20 text-red-300 border border-red-500/30'
                  }`}
                >
                  {activeDispatch.order_status}
                </span>
              </div>

              {/* Customer details */}
              <div className="bg-slate-900/70 p-3.5 rounded-2xl border border-slate-700/70 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Nama Pelanggan:</span>
                  <strong className="text-white text-sm">{activeDispatch.customer_name || 'Pelanggan'}</strong>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Nomor WhatsApp / HP:</span>
                  <a
                    href={`https://wa.me/${(activeDispatch.customer_phone || '').replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{activeDispatch.customer_phone || '-'}</span>
                  </a>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Kendala Kerusakan:</span>
                  <span className="font-bold text-amber-300">{activeDispatch.issue_type || 'Ban Bocor'}</span>
                </div>

                {activeDispatch.store_name && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Ambil Onderdil di:</span>
                    <span className="font-semibold text-blue-400">{activeDispatch.store_name}</span>
                  </div>
                )}

                <div className="flex justify-between items-center pt-2 border-t border-slate-800">
                  <span className="text-slate-400">Tarif Disepakati:</span>
                  <span className="font-extrabold text-emerald-400 text-sm">
                    Rp {Number(activeDispatch.total_cost).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {/* Dispatch Action Buttons */}
              <div className="space-y-2 pt-1">
                {activeDispatch.order_status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateOrderStatus(activeDispatch.order_id, 'PROSES')}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-red-950 flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>Terima & Berangkat ke Lokasi</span>
                  </button>
                )}

                {activeDispatch.order_status === 'PROSES' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateOrderStatus(activeDispatch.order_id, 'SELESAI')}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-emerald-950 flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Konfirmasi Perbaikan Selesai</span>
                  </button>
                )}

                {activeDispatch.order_status === 'SELESAI' && (
                  <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs text-center font-bold">
                    Pesanan telah rampung. Terima kasih atas dedikasinya!
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-6 text-center text-slate-400 text-xs">
              Belum ada pesanan darurat yang masuk untuk posko Anda saat ini.
            </div>
          )}

          {/* List of Incoming Orders */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-3">
            <h4 className="font-bold text-white text-xs uppercase tracking-wider text-slate-300">
              Daftar Antrean & Riwayat Disposisi:
            </h4>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {orders.map((order) => {
                const isCurrent = activeDispatch?.order_id === order.order_id;
                return (
                  <div
                    key={order.order_id}
                    onClick={() => setActiveDispatch(order)}
                    className={`p-3 rounded-2xl border text-xs cursor-pointer transition flex items-center justify-between ${
                      isCurrent
                        ? 'bg-slate-700/80 border-red-500 text-white'
                        : 'bg-slate-900/60 border-slate-700/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="font-bold">
                        #{order.order_id} - {order.customer_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {order.issue_type} • Rp {Number(order.total_cost).toLocaleString('id-ID')}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        order.order_status === 'SELESAI'
                          ? 'bg-emerald-950 text-emerald-300'
                          : order.order_status === 'PROSES'
                          ? 'bg-amber-950 text-amber-300'
                          : 'bg-red-950 text-red-300'
                      }`}
                    >
                      {order.order_status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
