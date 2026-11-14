import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { mapAPI, orderAPI, subscribeSharedSync } from '../services/api.js';
import {
  findOptimalDispatchRoute,
  calculateHaversineKm,
  evaluateTrafficContext,
} from '../services/routingEngine.js';
import {
  AlertTriangle,
  Wrench,
  Zap,
  Link2,
  Flame,
  Truck,
  Store,
  MapPin,
  Clock,
  CheckCircle2,
  ExternalLink,
  XCircle,
  RefreshCw,
  ShieldCheck,
  Info,
  ChevronRight,
  Gauge,
  Route,
} from 'lucide-react';

// Master Poligon Geofence Koridor Balunijuk UBB - Pangkalpinang
const GEOFENCE_ZONES = [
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
    name: 'Zona 2 - Jalur Lintas Selindung-Pangkalpinang',
    base_rate: 15000,
    rate_per_km: 3500,
    coords: [
      [-2.056544, 106.131487],
      [-2.084583, 106.159203],
      [-2.131428, 106.183154],
      [-2.151943, 106.179048],
      [-2.161175, 106.155097],
      [-2.150234, 106.095902],
      [-2.133137, 106.085980],
      [-2.113648, 106.040814],
      [-2.079454, 106.042183],
      [-2.067828, 106.059975],
      [-2.076719, 106.074346],
      [-2.077745, 106.089401],
      [-2.082190, 106.103430],
      [-2.056202, 106.131830],
    ],
  },
];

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

const FALLBACK_STORES = [
  {
    id: 1,
    name: 'Toko Sparepart Balunijuk (Ko Afong)',
    address: 'Jl. Raya Balunijuk (Depan Apotik Fikri)',
    lat: -2.064200,
    lng: 106.073000,
  },
  {
    id: 2,
    name: 'Honda Babel Partshop Selindung',
    address: 'Jl. Raya Pangkalpinang - Sungailiat',
    lat: -2.098200,
    lng: 106.107800,
  },
  {
    id: 3,
    name: 'Cahaya Jaya Motor Semabung',
    address: 'Jl. Depati Hamzah No.3A, Semabung Baru',
    lat: -2.138500,
    lng: 106.128000,
  },
];

const ISSUE_OPTIONS = [
  {
    id: 'ban_bocor',
    label: 'Ban Bocor / Kempes',
    fee: 25000,
    feeTag: '+Rp 25rb',
    desc: 'Tambal tubeless / bongkar ganti ban dalam di lokasi',
    partName: 'Ban Dalam / Pentil / Cairan Tubeless',
    partPriceRange: 'Rp 25.000 - Rp 45.000',
    icon: Wrench,
  },
  {
    id: 'aki_kelistrikan',
    label: 'Kelistrikan / Aki Mati',
    fee: 30000,
    feeTag: '+Rp 30rb',
    desc: 'Jumper aki darurat, cek sekring, atau kabel putus',
    partName: 'Sekring / Kiprok / Aki Kering',
    partPriceRange: 'Rp 15.000 - Rp 185.000',
    icon: Zap,
  },
  {
    id: 'rantai_rem',
    label: 'Rantai / Rem Rusak',
    fee: 30000,
    feeTag: '+Rp 30rb',
    desc: 'Sambung rantai putus, setel rantai, atau rem macet',
    partName: 'Sambungan Rantai / Kampas Rem',
    partPriceRange: 'Rp 20.000 - Rp 55.000',
    icon: Link2,
  },
  {
    id: 'mesin_busi',
    label: 'Mesin Mogok / Busi',
    fee: 40000,
    feeTag: '+Rp 40rb',
    desc: 'Cek pengapian busi, karburator, atau sistem injeksi',
    partName: 'Busi Standar / Cop Busi / Selang Bensin',
    partPriceRange: 'Rp 20.000 - Rp 50.000',
    icon: Flame,
  },
  {
    id: 'mogok_stut',
    label: 'Mogok Parah (Jasa Stut)',
    fee: 50000,
    feeTag: '+Rp 50rb',
    desc: 'Dorong / evakuasi motor menuju bengkel terdekat',
    partName: 'Cadangan Part Darurat (Opsional)',
    partPriceRange: 'Sesuai Kebutuhan di Bengkel',
    icon: Truck,
  },
];

// Ray-Casting Point-in-Polygon
function isPointInsidePolygon(point, polygon) {
  const x = point.lat;
  const y = point.lng;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function formatWaNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '6281271829301';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('62')) return digits;
  return '62' + digits;
}

export default function CustomerEmergency() {
  const { user } = useAuth();

  // Koordinat awal di depan Kampus UBB Balunijuk
  const [incidentPoint, setIncidentPoint] = useState({
    lat: -2.065500,
    lng: 106.074500,
  });

  const [mechanics, setMechanics] = useState(FALLBACK_MECHANICS);
  const [stores, setStores] = useState(FALLBACK_STORES);
  const [zones, setZones] = useState(GEOFENCE_ZONES);

  const [selectedIssueId, setSelectedIssueId] = useState('ban_bocor');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [notes, setNotes] = useState('');

  // State hasil optimasi rute jalan raya nyata (OSRM + bobot kepadatan & waktu)
  const [roadRouteResult, setRoadRouteResult] = useState(null);
  const [isRouting, setIsRouting] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const lastActiveOrderRef = useRef(null);

  const syncMapAndActiveOrder = useCallback(async () => {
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
          setStores(
            mapRes.data.data.stores.map((st) => {
              const meta = FALLBACK_STORES.find((f) => Number(f.id) === Number(st.id));
              return { ...meta, ...st };
            })
          );
        }
        if (mapRes.data.data.zones?.length) {
          setZones(mapRes.data.data.zones);
        }
      }

      if (ordersRes.data?.success && Array.isArray(ordersRes.data.orders)) {
        const ongoingOrder = ordersRes.data.orders.find(
          (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
        );

        const prevOrder = lastActiveOrderRef.current;

        if (ongoingOrder) {
          if (
            prevOrder &&
            Number(prevOrder.order_id) === Number(ongoingOrder.order_id) &&
            prevOrder.order_status === 'PENDING' &&
            ongoingOrder.order_status === 'PROSES'
          ) {
            setStatusBanner(
              `Montir (${ongoingOrder.mechanic_name}) telah menerima panggilan #${ongoingOrder.order_id} dan sedang menuju lokasi!`
            );
          }

          lastActiveOrderRef.current = ongoingOrder;
          setActiveOrder(ongoingOrder);

          if (ongoingOrder.incident_location) {
            setIncidentPoint({
              lat: Number(ongoingOrder.incident_location.lat),
              lng: Number(ongoingOrder.incident_location.lng),
            });
          }
        } else {
          if (prevOrder) {
            const finishedMatch = ordersRes.data.orders.find(
              (o) => Number(o.order_id) === Number(prevOrder.order_id)
            );
            if (finishedMatch?.order_status === 'SELESAI') {
              setStatusBanner(
                `Perbaikan untuk Pesanan #${finishedMatch.order_id} telah SELESAI! Terima kasih telah menggunakan layanan TitikKunci.`
              );
            }
            lastActiveOrderRef.current = null;
          }
          setActiveOrder(null);
        }
      }
    } catch (err) {
      console.warn('Sinkronisasi pelanggan berjalan dalam mode lokal:', err);
    }
  }, []);

  useEffect(() => {
    syncMapAndActiveOrder();
    const unsubscribe = subscribeSharedSync(() => {
      syncMapAndActiveOrder();
    });
    return unsubscribe;
  }, [syncMapAndActiveOrder]);

  const siagaMechanics = useMemo(
    () => mechanics.filter((m) => !m.status || m.status === 'SIAGA'),
    [mechanics]
  );

  const selectedIssue = useMemo(
    () => ISSUE_OPTIONS.find((i) => i.id === selectedIssueId) || ISSUE_OPTIONS[0],
    [selectedIssueId]
  );

  // Urutkan toko rekanan berdasarkan estimasi jarak jalan dari titik mogok saat ini
  const storesWithDistance = useMemo(() => {
    return stores
      .map((st) => ({
        ...st,
        distanceFromIncident: parseFloat(
          (
            calculateHaversineKm(
              Number(st.lat),
              Number(st.lng),
              incidentPoint.lat,
              incidentPoint.lng
            ) * 1.25
          ).toFixed(2)
        ),
      }))
      .sort((a, b) => a.distanceFromIncident - b.distanceFromIncident);
  }, [stores, incidentPoint]);

  const selectedStore = useMemo(
    () =>
      selectedStoreId
        ? storesWithDistance.find((s) => Number(s.id) === Number(selectedStoreId)) || null
        : null,
    [selectedStoreId, storesWithDistance]
  );

  const detectedZone = useMemo(() => {
    for (const z of GEOFENCE_ZONES) {
      if (isPointInsidePolygon(incidentPoint, z.coords)) {
        return z;
      }
    }
    return {
      id: 3,
      name: 'Zona 3 - Luar Koridor Utama Bangka',
      base_rate: 20000,
      rate_per_km: 4000,
    };
  }, [incidentPoint]);

  // Kalkulasi instan (synchronous fallback) selagi rute jalan raya dimuat
  const instantFallbackDispatch = useMemo(() => {
    const candidatePool = siagaMechanics.length > 0 ? siagaMechanics : mechanics;
    const traffic = evaluateTrafficContext(incidentPoint.lat, incidentPoint.lng);

    let bestMechanic = candidatePool[0] || FALLBACK_MECHANICS[0];
    let bestTotalKm = Infinity;
    let bestLeg1Km = 0;
    let bestLeg2Km = 0;

    candidatePool.forEach((mech) => {
      const mLat = Number(mech.lat);
      const mLng = Number(mech.lng);

      if (selectedStore) {
        const sLat = Number(selectedStore.lat);
        const sLng = Number(selectedStore.lng);
        const leg1 = Math.max(
          0.1,
          parseFloat((calculateHaversineKm(mLat, mLng, sLat, sLng) * 1.25).toFixed(2))
        );
        const leg2 = Math.max(
          0.1,
          parseFloat(
            (calculateHaversineKm(sLat, sLng, incidentPoint.lat, incidentPoint.lng) * 1.25).toFixed(2)
          )
        );
        const total = parseFloat((leg1 + leg2).toFixed(2));
        if (total < bestTotalKm) {
          bestTotalKm = total;
          bestLeg1Km = leg1;
          bestLeg2Km = leg2;
          bestMechanic = mech;
        }
      } else {
        const directKm = Math.max(
          0.1,
          parseFloat(
            (calculateHaversineKm(mLat, mLng, incidentPoint.lat, incidentPoint.lng) * 1.25).toFixed(2)
          )
        );
        if (directKm < bestTotalKm) {
          bestTotalKm = directKm;
          bestLeg1Km = directKm;
          bestLeg2Km = 0;
          bestMechanic = mech;
        }
      }
    });

    const safeTotalKm = isFinite(bestTotalKm) ? bestTotalKm : 0.2;
    const etaMinutes = Math.max(
      3,
      Math.round(safeTotalKm * 2.5 * traffic.factor) + (selectedStore ? 3 : 0)
    );

    const mechPt = [Number(bestMechanic.lat), Number(bestMechanic.lng)];
    const incidentPt = [incidentPoint.lat, incidentPoint.lng];

    const routeLine = selectedStore
      ? [mechPt, [Number(selectedStore.lat), Number(selectedStore.lng)], incidentPt]
      : [mechPt, incidentPt];

    const routeLegs = selectedStore
      ? {
          type: 'multi-stop',
          leg1Coords: [mechPt, [Number(selectedStore.lat), Number(selectedStore.lng)]],
          leg2Coords: [[Number(selectedStore.lat), Number(selectedStore.lng)], incidentPt],
          mechanicPoint: mechPt,
          storePoint: [Number(selectedStore.lat), Number(selectedStore.lng)],
          incidentPoint: incidentPt,
        }
      : {
          type: 'direct',
          leg1Coords: [mechPt, incidentPt],
          leg2Coords: [],
          mechanicPoint: mechPt,
          storePoint: null,
          incidentPoint: incidentPt,
        };

    return {
      mechanic: bestMechanic,
      totalKm: safeTotalKm,
      leg1Km: bestLeg1Km,
      leg2Km: bestLeg2Km,
      etaMinutes,
      trafficLabel: traffic.label,
      trafficLevel: traffic.level,
      alternativesEvaluated: 1,
      isRoadSnapped: false,
      routeLine,
      routeLegs,
    };
  }, [siagaMechanics, mechanics, selectedStore, incidentPoint]);

  // Efek pencari rute jalan nyata (OSRM + bobot kepadatan & waktu) dengan debounce hemat kuota HP
  const currentRequestSignature = `${incidentPoint.lat.toFixed(5)},${incidentPoint.lng.toFixed(
    5
  )}|${selectedStoreId || 'none'}|${siagaMechanics.map((m) => m.id).join(',')}`;

  useEffect(() => {
    if (activeOrder) {
      setIsRouting(false);
      return;
    }

    const abortController = new AbortController();
    setIsRouting(true);

    const debounceTimer = setTimeout(async () => {
      try {
        const optimal = await findOptimalDispatchRoute({
          mechanics,
          incidentPoint,
          selectedStore,
          signal: abortController.signal,
        });

        if (!abortController.signal.aborted && optimal) {
          setRoadRouteResult({
            signature: currentRequestSignature,
            data: optimal,
          });
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('Fallback ke kalkulasi lokal:', err);
        }
      } finally {
        if (!abortController.signal.aborted) {
          setIsRouting(false);
        }
      }
    }, 280);

    return () => {
      clearTimeout(debounceTimer);
      abortController.abort();
    };
  }, [activeOrder, currentRequestSignature, mechanics, incidentPoint, selectedStore]);

  // Gabungkan hasil rute jalan nyata dengan tarif zona & jasa kerusakan
  const dispatchCalculation = useMemo(() => {
    const activeRouteSource =
      roadRouteResult?.signature === currentRequestSignature
        ? roadRouteResult.data
        : instantFallbackDispatch;

    const distanceCost = Math.round(
      activeRouteSource.totalKm * detectedZone.rate_per_km
    );
    const totalCost =
      detectedZone.base_rate + distanceCost + selectedIssue.fee;

    return {
      ...activeRouteSource,
      distanceCost,
      totalCost,
    };
  }, [
    roadRouteResult,
    currentRequestSignature,
    instantFallbackDispatch,
    detectedZone,
    selectedIssue,
  ]);

  // Kirim pesanan ke Shared Sync Engine + Buka WhatsApp Montir
  const handleDispatchOrder = async () => {
    if (submitting || activeOrder) return;
    setSubmitting(true);
    setStatusBanner('');

    const chosenMech = dispatchCalculation.mechanic;
    const payload = {
      user_id: user?.id || 1,
      customer_name: user?.full_name || 'Rizky Pratama (Mahasiswa UBB)',
      customer_phone: user?.phone_number || '081278901234',
      mechanic_id: chosenMech.id,
      mechanic_name: chosenMech.name,
      mechanic_phone: chosenMech.phone,
      store_id: selectedStore ? selectedStore.id : null,
      store_name: selectedStore ? selectedStore.name : null,
      store_address: selectedStore ? selectedStore.address : null,
      incident_lat: incidentPoint.lat,
      incident_lng: incidentPoint.lng,
      incident_location: {
        lat: incidentPoint.lat,
        lng: incidentPoint.lng,
      },
      issue_type: selectedIssue.label,
      notes: notes.trim(),
      total_cost: dispatchCalculation.totalCost,
      total_km: dispatchCalculation.totalKm,
      eta_minutes: dispatchCalculation.etaMinutes,
      traffic_label: dispatchCalculation.trafficLabel,
      is_road_snapped: dispatchCalculation.isRoadSnapped,
      route_line: dispatchCalculation.routeLine,
      route_legs: dispatchCalculation.routeLegs,
    };

    try {
      const res = await orderAPI.createOrder(payload);
      if (res.data?.success && res.data.order) {
        const savedOrder = res.data.order;
        lastActiveOrderRef.current = savedOrder;
        setActiveOrder(savedOrder);
        setStatusBanner(
          `Pesanan #${savedOrder.order_id} tercatat & diteruskan ke ${chosenMech.name}!`
        );

        const waUrl = buildWhatsAppUrl(savedOrder);
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Batalkan pesanan aktif
  const handleCancelActiveOrder = async () => {
    if (!activeOrder) return;
    lastActiveOrderRef.current = null;
    await orderAPI.updateOrderStatus(activeOrder.order_id, 'BATAL');
    setActiveOrder(null);
    setStatusBanner('Pesanan darurat dibatalkan. Anda dapat menentukan titik baru.');
    await syncMapAndActiveOrder();
  };

  const buildWhatsAppUrl = (orderObj) => {
    const waPhone = formatWaNumber(orderObj.mechanic_phone);
    const mapsPin = `https://www.google.com/maps?q=${orderObj.incident_lat},${orderObj.incident_lng}`;
    const kmInfo = orderObj.total_km ? ` (${Number(orderObj.total_km).toFixed(2)} km jalur jalan)` : '';
    const text = [
      `*PANGGILAN MONTIR DARURAT - TITIKKUNCI #${orderObj.order_id}*`,
      `Pelanggan: ${orderObj.customer_name}`,
      `Kendala: ${orderObj.issue_type}`,
      `Singgah Toko Onderdil: ${orderObj.store_name || 'Langsung ke lokasi'}`,
      `Patokan / Motor: ${orderObj.notes || '-'}`,
      `Estimasi Total Jasa & Jarak${kmInfo}: Rp ${Number(orderObj.total_cost).toLocaleString('id-ID')}`,
      `Titik Lokasi GPS: ${mapsPin}`,
    ].join('\n');

    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  const activeRouteLine =
    activeOrder?.route_line?.length >= 2
      ? activeOrder.route_line
      : dispatchCalculation.routeLine;

  const activeRouteLegs =
    activeOrder?.route_legs || dispatchCalculation.routeLegs;

  const getTrafficBadgeStyle = (level) => {
    if (level === 'high') {
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    }
    if (level === 'medium') {
      return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
    }
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-red-950/50 to-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Layanan Darurat Montir Panggil
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Motor Anda mogok di seputaran Pangkalpinang atau Balunijuk (Kampus UBB)? Tap titik jalan pada peta GIS di bawah, kami pilihkan montir & rute jalan tercepat!
          </p>
        </div>

        <div className="flex items-center gap-3 bg-slate-950/80 border border-slate-800 px-4 py-2.5 rounded-2xl shrink-0">
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-sm">
            {siagaMechanics.length}
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Montir Aktif Terdekat:</div>
            <div className="text-xs font-extrabold text-emerald-400">
              {siagaMechanics.length} Montir SIAGA
            </div>
          </div>
        </div>
      </div>

      {/* Notifikasi Status */}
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

      {/* Kartu Pesanan Aktif */}
      {activeOrder && (
        <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900 to-emerald-950/80 border border-emerald-600/60 rounded-3xl p-5 shadow-2xl space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    activeOrder.order_status === 'PROSES' ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                ></span>
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  Pesanan Darurat #{activeOrder.order_id} -{' '}
                  {activeOrder.order_status === 'PROSES'
                    ? 'Montir Sedang Menuju Lokasi'
                    : 'Menunggu Respons Montir'}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                  Live Sync
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {activeOrder.store_name
                  ? `Rute jalan singgah via ${activeOrder.store_name} untuk ambil sparepart, lalu menuju titik lokasi Anda.`
                  : 'Montir berangkat mengikuti jalur jalan optimal menuju titik lokasi Anda.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={syncMapAndActiveOrder}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title="Sinkronkan ulang status secara manual"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cek Status</span>
              </button>

              <a
                href={buildWhatsAppUrl(activeOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-colors"
              >
                <span>Buka Chat WhatsApp Montir</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              {activeOrder.order_status === 'PENDING' && (
                <button
                  type="button"
                  onClick={handleCancelActiveOrder}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-red-950 text-slate-300 hover:text-red-300 border border-slate-700 hover:border-red-800 text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Batalkan</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-900/80 border border-slate-700/80 rounded-2xl p-3.5">
              <div className="text-[11px] text-slate-400">Montir Ditugaskan:</div>
              <div className="font-bold text-white text-sm mt-0.5">
                {activeOrder.mechanic_name}
              </div>
              <div className="text-emerald-400 font-mono text-[11px] mt-0.5">
                WA: {activeOrder.mechanic_phone}
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-700/80 rounded-2xl p-3.5">
              <div className="text-[11px] text-slate-400">Kendala & Jalur Rute:</div>
              <div className="font-bold text-amber-300 text-sm mt-0.5">
                {activeOrder.issue_type}
              </div>
              <div className="text-slate-300 text-[11px] mt-0.5">
                {activeOrder.store_name
                  ? `Mampir ${activeOrder.store_name}`
                  : 'Tanpa mampir toko onderdil'}
                {activeOrder.total_km ? ` • ${Number(activeOrder.total_km).toFixed(2)} km` : ''}
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-700/80 rounded-2xl p-3.5">
              <div className="text-[11px] text-slate-400">Total Biaya Jasa & Jarak:</div>
              <div className="font-black text-emerald-400 text-base mt-0.5">
                Rp {Number(activeOrder.total_cost || 0).toLocaleString('id-ID')}
              </div>
              <div className="text-slate-400 text-[11px] mt-0.5">
                {activeOrder.store_name
                  ? 'Part toko dibayar sesuai struk'
                  : 'Tarif pasti tanpa biaya tersembunyi'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive GIS Map (7 Cols) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <MapPin className="w-4 h-4 text-red-500" />
              <span>Peta Titik Lokasi Kerusakan Motor</span>
            </div>
            <span className="text-[11px] text-slate-400">
              {activeOrder
                ? 'Titik lokasi terkunci selama pesanan berjalan'
                : 'Tap di mana saja pada peta untuk pindahkan titik SOS'}
            </span>
          </div>

          <EmergencyMap
            incidentPoint={incidentPoint}
            onIncidentPointChange={setIncidentPoint}
            mechanics={mechanics}
            stores={stores}
            zones={zones}
            routeLine={activeRouteLine}
            routeLegs={activeRouteLegs}
            isRouting={!activeOrder && isRouting}
            isDraggable={!activeOrder}
            height="clamp(360px, 55vh, 520px)"
            activeOrder={activeOrder}
          />

          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>
                Koordinat Terpilih:{' '}
                <strong className="text-white font-mono">
                  {incidentPoint.lat.toFixed(6)}, {incidentPoint.lng.toFixed(6)}
                </strong>
              </span>
            </div>
            <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              {dispatchCalculation.isRoadSnapped
                ? 'Road Routing • SRID 4326'
                : 'SRID 4326 (WGS 84 Spasial)'}
            </span>
          </div>
        </div>

        {/* Right Column: Issue Selector & Spatial Tariff Summary (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Card 1: Pilih Jenis Kendala */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Wrench className="w-4 h-4 text-red-400" />
              <span>1. Pilih Jenis Kendala Kerusakan Motor</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ISSUE_OPTIONS.map((issue) => {
                const Icon = issue.icon;
                const isSelected = selectedIssueId === issue.id;
                return (
                  <button
                    key={issue.id}
                    type="button"
                    disabled={!!activeOrder}
                    onClick={() => setSelectedIssueId(issue.id)}
                    className={`p-3 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-red-950/60 border-red-500 text-white shadow-md'
                        : 'bg-slate-900/70 border-slate-700/80 text-slate-300 hover:border-slate-600'
                    } ${issue.id === 'mogok_stut' ? 'sm:col-span-2' : ''} disabled:opacity-70`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-xs text-white">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-red-400' : 'text-slate-400'
                          }`}
                        />
                        <span>{issue.label}</span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          isSelected
                            ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {issue.feeTag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{issue.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Opsi Mampir Toko Sparepart */}
            <div className="space-y-1.5 pt-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Store className="w-3.5 h-3.5 text-blue-400" />
                <span>Ambil Sparepart di Toko Rekanan (Opsional)</span>
              </label>
              <select
                value={selectedStoreId}
                disabled={!!activeOrder}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-70"
              >
                <option value="">Tanpa Tambahan Onderdil (Langsung ke Lokasi)</option>
                {storesWithDistance.map((st, idx) => (
                  <option key={st.id} value={st.id}>
                    {idx === 0 ? '★ Terdekat • ' : ''}
                    {st.name} (~{st.distanceFromIncident.toFixed(2)} km dari titik mogok)
                  </option>
                ))}
              </select>

              {selectedStore && (
                <div className="p-2.5 rounded-xl bg-blue-950/40 border border-blue-800/60 text-[11px] space-y-1">
                  <div className="font-bold text-blue-300">
                    Rute Singgah: Pos Montir → {selectedStore.name} → Anda
                  </div>
                  <div className="text-slate-400 text-[10px]">
                    Alamat: {selectedStore.address}
                  </div>
                  <div className="flex justify-between text-slate-300 pt-0.5">
                    <span>Est. Harga {selectedIssue.partName}:</span>
                    <span className="font-bold text-amber-300">
                      {selectedIssue.partPriceRange}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Catatan Patokan / Merk Motor */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Catatan Patokan / Merk Motor
              </label>
              <input
                type="text"
                value={notes}
                disabled={!!activeOrder}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Honda Beat Hitam, depan gerbang Kampus UBB samping fotocopy"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-70"
              />
            </div>
          </div>

          {/* Card 2: Estimasi Tarif Spasial Transparan */}
          <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <span>2. Estimasi Tarif Spasial Transparan</span>
              </div>
              <span className="text-[11px] text-slate-400">Standar Wilayah Bangka</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-400">Zona Geofence:</span>
                <span
                  className={`font-bold flex items-center gap-1.5 text-right ${
                    detectedZone.id === 1 ? 'text-emerald-400' : 'text-blue-400'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      detectedZone.id === 1 ? 'bg-emerald-400' : 'bg-blue-400'
                    }`}
                  ></span>
                  {detectedZone.name}
                </span>
              </div>

              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-400">Montir Optimal:</span>
                <strong className="text-white text-right">
                  {dispatchCalculation.mechanic.name}
                </strong>
              </div>

              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-400 flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5 text-slate-400" /> Kondisi Lalu Lintas:
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${getTrafficBadgeStyle(
                    dispatchCalculation.trafficLevel
                  )}`}
                >
                  {dispatchCalculation.trafficLabel}
                </span>
              </div>

              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-400 flex items-center gap-1">
                  <Route className="w-3.5 h-3.5 text-slate-400" />
                  {selectedStore ? 'Total Jarak Jalan (Singgah):' : 'Jarak Jalur Jalan:'}
                </span>
                <strong className="text-amber-300 font-mono">
                  {dispatchCalculation.totalKm.toFixed(2)} km
                </strong>
              </div>

              {selectedStore && (
                <div className="bg-slate-900/70 border border-slate-700/70 rounded-xl p-2.5 text-[11px] space-y-1 text-slate-300">
                  <div className="flex justify-between">
                    <span>• Pos Montir → Toko Sparepart:</span>
                    <span className="font-mono text-sky-300">
                      {dispatchCalculation.leg1Km.toFixed(2)} km
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>• Toko Sparepart → Titik Mogok:</span>
                    <span className="font-mono text-red-300">
                      {dispatchCalculation.leg2Km.toFixed(2)} km
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> Estimasi Tiba (ETA):
                </span>
                <strong className="text-emerald-400">
                  ~{dispatchCalculation.etaMinutes} Menit
                  {selectedStore ? ' (termasuk ambil part)' : ''}
                </strong>
              </div>

              <div className="pt-2 border-t border-slate-700/70 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">Tarif Dasar Posko:</span>
                  <span className="text-slate-200 font-mono">
                    Rp {detectedZone.base_rate.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">
                    Tarif Jarak ({dispatchCalculation.totalKm.toFixed(2)} km):
                  </span>
                  <span className="text-slate-200 font-mono">
                    Rp {dispatchCalculation.distanceCost.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Biaya Jasa ({selectedIssue.label}):</span>
                  <span className="text-amber-300 font-mono font-semibold">
                    Rp {selectedIssue.fee.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>

            {/* Total Box */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-red-950/70 via-slate-900 to-slate-900 border border-red-900/50 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-300">Total Tarif Jasa & Jarak:</div>
                <div className="text-2xl font-black text-white tracking-tight">
                  Rp {dispatchCalculation.totalCost.toLocaleString('id-ID')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold text-emerald-400">
                  Tarif Pasti & Transparan
                </div>
                <div className="text-[10px] text-slate-400">
                  {selectedStore
                    ? 'Harga part dibayar sesuai struk'
                    : 'Bayar langsung ke montir'}
                </div>
              </div>
            </div>

            {selectedStore && (
              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/70 text-[11px] text-slate-300 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Estimasi biaya {selectedIssue.partName} ({selectedIssue.partPriceRange}) dibayarkan terpisah sesuai nota pembelian resmi dari{' '}
                  <strong className="text-white">{selectedStore.name}</strong>.
                </span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="button"
              onClick={handleDispatchOrder}
              disabled={submitting || !!activeOrder}
              className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-xs sm:text-sm uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-xl ${
                activeOrder
                  ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                  : 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-red-950/60'
              }`}
            >
              {activeOrder ? (
                <span>Pesanan Darurat Sedang Berjalan</span>
              ) : submitting ? (
                <span>Menghubungkan Montir Terdekat...</span>
              ) : (
                <>
                  <span>Panggil Mekanik & Kirim WA</span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}