import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import EmergencyMap from '../components/Map/EmergencyMap.jsx';
import { usePartnerDirectory } from '../context/PartnerDirectoryContext.jsx';
import { orderAPI, subscribeSharedSync } from '../services/api.js';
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
  Clock,
  CheckCircle2,
  ExternalLink,
  XCircle,
  RefreshCw,
  ShieldCheck,
  Info,
  Route,
  Phone,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
} from 'lucide-react';

// Master 4 Poligon Geofence Koridor Balunijuk UBB - Pangkalpinang (Shared Vertices)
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

const ISSUE_OPTIONS = [
  {
    id: 'ban_bocor',
    label: 'Ban Bocor / Kempes',
    fee: 25000,
    feeTag: '+Rp 25rb',
    desc: 'Tambal tubeless / bongkar ganti ban dalam di lokasi',
    symptom: 'Tekanan ban turun, ban soft/bonceng terasa oleng.',
    duration: '~15–25 mnt',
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
    symptom: 'Starter lemah, lampu redup, indikator mati total.',
    duration: '~15–20 mnt',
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
    symptom: 'Rantai selip/putus, tuas rem keras atau blong.',
    duration: '~20–30 mnt',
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
    symptom: 'Mesin sulit hidup, brengsek, atau mati saat gas.',
    duration: '~25–35 mnt',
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
    symptom: 'Mesin tidak menyala sama sekali, perlu evakuasi.',
    duration: '~25–40 mnt',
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

function normalizeIndonesianPhone(rawPhone) {
  return String(rawPhone || '').replace(/\D/g, '');
}

function isValidIndonesianPhone(rawPhone) {
  const digits = normalizeIndonesianPhone(rawPhone);
  return /^(08\d{8,11}|628\d{8,11})$/.test(digits);
}

function getOrderId(order) {
  const id = Number(order?.order_id ?? order?.id);
  return Number.isFinite(id) ? id : 0;
}

function normalizePhoneForMatch(rawPhone) {
  const digits = normalizeIndonesianPhone(rawPhone);
  if (!digits) return '';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('62')) return digits;
  return '62' + digits;
}

function orderSnapshotKey(order) {
  if (!order) return '';
  return [
    getOrderId(order),
    order.order_status || '',
    order.route_revision ?? 0,
    order.total_cost ?? 0,
    order.total_km ?? 0,
    order.eta_minutes ?? 0,
    order.store_id ?? 'posko',
    order.store_name || '',
    order.mechanic_id ?? 0,
    order.updated_at || '',
  ].join('|');
}

function routeSignatureOf(order) {
  if (!order) return '';
  return [
    order.store_id || 'posko',
    Number(order.total_km || 0).toFixed(2),
    Number(order.total_cost || 0),
  ].join('|');
}

function readCustomerIdentity() {
  if (typeof window === 'undefined') return { name: '', phone: '' };
  try {
    const parsed = JSON.parse(localStorage.getItem('titikkunci_customer_identity') || 'null');
    if (parsed && typeof parsed === 'object') {
      return {
        name: String(parsed.name || ''),
        phone: String(parsed.phone || ''),
      };
    }
  } catch (e) {
    // abaikan data rusak
  }
  return { name: '', phone: '' };
}

export default function CustomerEmergency() {
  const { user } = useAuth();
  const {
    mechanics,
    stores,
    zones: directoryZones,
  } = usePartnerDirectory();

  // Koordinat awal di depan Kampus UBB Balunijuk
  const [incidentPoint, setIncidentPoint] = useState({
    lat: -2.065500,
    lng: 106.074500,
  });

  // Zona geofence memakai data server; 4 poligon resmi tetap jadi fallback peta.
  const zones = useMemo(
    () =>
      Array.isArray(directoryZones) && directoryZones.length > 0
        ? directoryZones
        : GEOFENCE_ZONES,
    [directoryZones]
  );

  // State Guided Step Card (Langkah 1: Kendala & Onderdil, Langkah 2: Patokan & Konfirmasi)
  const [formStep, setFormStep] = useState(1);
  const [selectedIssueId, setSelectedIssueId] = useState('ban_bocor');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [notes, setNotes] = useState('');

  // Guest-First: field selalu kosong kecuali identitas pernah disimpan di perangkat ini.
  // Identitas akun demo (Rizky Pratama / 081278901234) tidak boleh mengisi form otomatis.
  const initialIdentity = useMemo(() => {
    const saved = readCustomerIdentity();
    return {
      name: saved.name || '',
      phone: saved.phone || '',
    };
  }, []);

  const [customerName, setCustomerName] = useState(initialIdentity.name);
  const [customerPhone, setCustomerPhone] = useState(initialIdentity.phone);

  // Simulasi langganan B2C: TitikKunci Pass membebaskan tarif dasar zona.
  const [usePass, setUsePass] = useState(false);

  // State hasil optimasi rute jalan raya nyata (OSRM + bobot kepadatan & waktu)
  const [roadRouteResult, setRoadRouteResult] = useState(null);
  const [isRouting, setIsRouting] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [waypointNotice, setWaypointNotice] = useState(null);
  const [whatsAppFallbackUrl, setWhatsAppFallbackUrl] = useState(null);

  const lastActiveOrderRef = useRef(null);
  const lastRouteRevisionRef = useRef(0);
  const lastRouteSignatureRef = useRef('');
  const syncInFlightRef = useRef(false);
  const requestSeqRef = useRef(0);
  const lastResumeSyncRef = useRef(0);
  const emptyOngoingStrikesRef = useRef(0);

  const syncMapAndActiveOrder = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    const requestSeq = ++requestSeqRef.current;

    try {
      const ordersRes = await orderAPI.getAllOrders();
      if (requestSeq !== requestSeqRef.current) return;
      if (!ordersRes.data?.success || !Array.isArray(ordersRes.data.orders)) return;

      // Guest-first: hanya order milik nomor WhatsApp yang tersimpan di
      // perangkat ini. Tanpa identitas, form SPK Baru tetap tampil dan order
      // pelanggan lain tidak pernah dipakai.
      const savedIdentity = readCustomerIdentity();
      const myPhone = normalizePhoneForMatch(savedIdentity.phone);
      const ownOrders = myPhone
        ? ordersRes.data.orders.filter(
            (order) =>
              normalizePhoneForMatch(order.customer_phone) === myPhone
          )
        : [];

      const ongoingOrder =
        ownOrders.find(
          (order) =>
            order.order_status === 'PENDING' || order.order_status === 'PROSES'
        ) || null;
      const prevOrder = lastActiveOrderRef.current;

      if (ongoingOrder) {
        emptyOngoingStrikesRef.current = 0;
        const nextRevision = Number(ongoingOrder.route_revision || 0);
        const nextSignature = routeSignatureOf(ongoingOrder);
        const sameOrder =
          Boolean(prevOrder) && getOrderId(prevOrder) === getOrderId(ongoingOrder);

        if (!sameOrder) {
          setWaypointNotice(null);
          lastRouteRevisionRef.current = 0;
          lastRouteSignatureRef.current = '';
        }

        const prevSignature =
          lastRouteSignatureRef.current || routeSignatureOf(prevOrder);
        const waypointChanged =
          sameOrder &&
          (nextRevision > Number(prevOrder.route_revision || 0) ||
            (prevSignature !== nextSignature &&
              ['mechanic', 'local'].includes(ongoingOrder.waypoint_source)));

        if (waypointChanged) {
          const poskoMode = !ongoingOrder.store_id;
          const latestCost = Number(ongoingOrder.total_cost || 0);
          setWaypointNotice({
            poskoMode,
            storeName: ongoingOrder.store_name || null,
            totalCost: latestCost,
            totalKm: Number(ongoingOrder.total_km || 0),
          });
          setStatusBanner(
            poskoMode
              ? `Rute diperbarui montir: menggunakan stok posko tanpa singgah toko. Total terbaru Rp ${latestCost.toLocaleString('id-ID')}.`
              : `Rute diperbarui montir: singgah ${ongoingOrder.store_name}. Total terbaru Rp ${latestCost.toLocaleString('id-ID')}.`
          );
        } else if (
          sameOrder &&
          prevOrder.order_status === 'PENDING' &&
          ongoingOrder.order_status === 'PROSES'
        ) {
          setStatusBanner(
            `Montir (${ongoingOrder.mechanic_name}) telah menerima panggilan #${getOrderId(
              ongoingOrder
            )} dan sedang menuju lokasi!`
          );
        }

        lastRouteRevisionRef.current = nextRevision;
        lastRouteSignatureRef.current = nextSignature;
        lastActiveOrderRef.current = ongoingOrder;

        // Hindari setState bila snapshot primitif tidak berubah.
        if (
          !prevOrder ||
          orderSnapshotKey(prevOrder) !== orderSnapshotKey(ongoingOrder)
        ) {
          setActiveOrder(ongoingOrder);
        }

        const incidentLat = Number(ongoingOrder.incident_location?.lat);
        const incidentLng = Number(ongoingOrder.incident_location?.lng);
        if (Number.isFinite(incidentLat) && Number.isFinite(incidentLng)) {
          setIncidentPoint((prev) =>
            prev.lat === incidentLat && prev.lng === incidentLng
              ? prev
              : { lat: incidentLat, lng: incidentLng }
          );
        }
      } else if (prevOrder) {
        const finishedMatch = ownOrders.find(
          (order) =>
            getOrderId(order) === getOrderId(prevOrder) &&
            (order.order_status === 'SELESAI' || order.order_status === 'BATAL')
        );

        // Konfirmasi dua siklus sukses sebelum melepas order agar respons kosong
        // sesaat tidak membuat kartu berkedip kembali ke form.
        if (!finishedMatch) {
          emptyOngoingStrikesRef.current += 1;
          if (emptyOngoingStrikesRef.current < 2) return;
        }

        if (finishedMatch?.order_status === 'SELESAI') {
          setStatusBanner(
            `Perbaikan untuk Pesanan #${getOrderId(
              finishedMatch
            )} telah SELESAI! Terima kasih telah menggunakan layanan TitikKunci.`
          );
        } else if (finishedMatch?.order_status === 'BATAL') {
          setStatusBanner(
            `Pesanan #${getOrderId(finishedMatch)} telah dibatalkan.`
          );
        }

        emptyOngoingStrikesRef.current = 0;
        lastActiveOrderRef.current = null;
        setWaypointNotice(null);
        lastRouteRevisionRef.current = 0;
        lastRouteSignatureRef.current = '';
        setFormStep(1);
        setActiveOrder((prev) => (prev ? null : prev));
      }
    } catch (err) {
      if (requestSeq === requestSeqRef.current) {
        console.warn(
          'Sinkronisasi pelanggan gagal:',
          err?.response?.data?.message || err?.message || err
        );
      }
    } finally {
      if (requestSeq === requestSeqRef.current) {
        syncInFlightRef.current = false;
      }
    }
  }, []);

  const requestSync = useCallback(
    (event = {}) => {
      if (event.source === 'visibility' || event.source === 'focus') {
        const now = Date.now();
        if (now - lastResumeSyncRef.current < 800) return;
        lastResumeSyncRef.current = now;
      }
      syncMapAndActiveOrder();
    },
    [syncMapAndActiveOrder]
  );

  useEffect(() => {
    syncMapAndActiveOrder();

    // Order hanya berasal dari backend. Event direktori tidak memicu fetch order,
    // dan listener ini tidak pernah memancarkan emitSync balik.
    const unsubscribe = subscribeSharedSync(requestSync, {
      pollIntervalMs: 8000,
      watchedKeys: [],
    });
    const handleFocus = () => requestSync({ source: 'focus' });
    window.addEventListener('focus', handleFocus);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleFocus);
    };
  }, [syncMapAndActiveOrder, requestSync]);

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

  const selectedStore = useMemo(() => {
    if (!selectedStoreId) return null;
    const match = storesWithDistance.find(
      (s) => Number(s.id) === Number(selectedStoreId)
    );
    return match && match.is_open !== false ? match : null;
  }, [selectedStoreId, storesWithDistance]);

  // Simpan identitas pelanggan secara otomatis saat input valid (Guest-First)
  useEffect(() => {
    const name = customerName.trim();
    const phone = normalizeIndonesianPhone(customerPhone);
    if (name && isValidIndonesianPhone(phone)) {
      try {
        localStorage.setItem(
          'titikkunci_customer_identity',
          JSON.stringify({ name, phone })
        );
      } catch (e) {
        // localStorage tidak tersedia — tetap lanjut dengan state
      }
    }
  }, [customerName, customerPhone]);

  // Lepaskan toko yang ditutup Admin saat order belum dikirim
  useEffect(() => {
    if (selectedStoreId && (!selectedStore || selectedStore.is_open === false)) {
      setSelectedStoreId('');
    }
  }, [selectedStoreId, selectedStore]);

  const detectedZone = useMemo(() => {
    for (const z of GEOFENCE_ZONES) {
      if (isPointInsidePolygon(incidentPoint, z.coords)) {
        return { ...z, is_covered: true };
      }
    }
    return {
      id: 5,
      name: 'Zona Luar Koridor Utama Bangka',
      base_rate: 20000,
      rate_per_km: 4000,
      is_covered: false,
    };
  }, [incidentPoint]);

  const isOutsideCoverage =
    !detectedZone.is_covered || detectedZone.name.includes('Luar');

  // Kalkulasi instan (synchronous fallback) selagi rute jalan raya dimuat
  const instantFallbackDispatch = useMemo(() => {
    const candidatePool = siagaMechanics.length > 0 ? siagaMechanics : mechanics;
    if (candidatePool.length === 0) return null;
    const traffic = evaluateTrafficContext(incidentPoint.lat, incidentPoint.lng);

    let bestMechanic = candidatePool[0];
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

  const activeOrderId = getOrderId(activeOrder);
  const activeOrderStatus = activeOrder?.order_status || '';
  const isOrderLocked =
    activeOrderId > 0 &&
    (activeOrderStatus === 'PENDING' || activeOrderStatus === 'PROSES');

  useEffect(() => {
    if (isOrderLocked) {
      setIsRouting((prev) => (prev ? false : prev));
      return;
    }

    const abortController = new AbortController();
    setIsRouting((prev) => (prev ? prev : true));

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
  }, [
    isOrderLocked,
    activeOrderId,
    activeOrderStatus,
    currentRequestSignature,
    mechanics,
    incidentPoint,
    selectedStore,
  ]);

  // Gabungkan hasil rute jalan nyata dengan tarif zona & jasa kerusakan
  const dispatchCalculation = useMemo(() => {
    const activeRouteSource =
      roadRouteResult?.signature === currentRequestSignature
        ? roadRouteResult.data
        : instantFallbackDispatch;

    if (!activeRouteSource) {
      // Tidak ada posko di direktori: nilai netral, tanpa memalsukan montir.
      return {
        mechanic: null,
        totalKm: 0,
        leg1Km: 0,
        leg2Km: 0,
        etaMinutes: 0,
        trafficLabel: '',
        trafficLevel: '',
        routeLine: [],
        routeLegs: null,
        isRoadSnapped: false,
        distanceCost: 0,
        baseRateApplied: 0,
        passSavings: 0,
        totalCost: 0,
      };
    }

    const distanceCost = Math.round(
      activeRouteSource.totalKm * detectedZone.rate_per_km
    );
    const baseRateApplied = usePass ? 0 : detectedZone.base_rate;
    const totalCost = baseRateApplied + distanceCost + selectedIssue.fee;

    return {
      ...activeRouteSource,
      distanceCost,
      baseRateApplied,
      passSavings: usePass ? detectedZone.base_rate : 0,
      totalCost,
    };
  }, [
    roadRouteResult,
    currentRequestSignature,
    instantFallbackDispatch,
    detectedZone,
    selectedIssue,
    usePass,
  ]);

  const isCustomerIdentityValid =
    Boolean(customerName.trim()) && isValidIndonesianPhone(customerPhone);

  const buildWhatsAppUrl = (orderObj) => {
    const waPhone = formatWaNumber(orderObj.mechanic_phone);
    const mapsPin = `https://www.google.com/maps?q=${orderObj.incident_lat},${orderObj.incident_lng}`;
    const kmInfo = orderObj.total_km
      ? ` (${Number(orderObj.total_km).toFixed(2)} km jalur jalan)`
      : '';
    const text = [
      `*PANGGILAN MONTIR DARURAT - TITIKKUNCI #${orderObj.order_id}*`,
      `Pelanggan: ${orderObj.customer_name}`,
      `Kendala: ${orderObj.issue_type}`,
      `Singgah Toko Onderdil: ${orderObj.store_name || 'Langsung ke lokasi'}`,
      `Patokan / Motor: ${orderObj.notes || '-'}`,
      `Estimasi Total Jasa & Jarak${kmInfo}: Rp ${Number(orderObj.total_cost).toLocaleString('id-ID')}`,
      ...(orderObj.pass_active
        ? [`TitikKunci Pass Aktif — hemat Rp ${Number(orderObj.pass_savings || 0).toLocaleString('id-ID')} (tarif dasar zona Rp 0).`]
        : []),
      `Titik Lokasi GPS: ${mapsPin}`,
    ].join('\n');

    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  // Kirim pesanan ke Shared Sync Engine + Buka WhatsApp Montir
  const handleDispatchOrder = async () => {
    if (submitting || activeOrder || isOutsideCoverage) return;
    const cleanName = customerName.trim();
    const cleanPhone = normalizeIndonesianPhone(customerPhone);
    if (!cleanName || !isValidIndonesianPhone(cleanPhone)) {
      setStatusBanner('Lengkapi Nama Pelanggan dan Nomor WhatsApp Aktif yang valid.');
      return;
    }
    setSubmitting(true);
    setStatusBanner('');

    const chosenMech = dispatchCalculation.mechanic;
    if (!chosenMech?.id) {
      setSubmitting(false);
      setStatusBanner('Tidak ada montir siaga tersedia saat ini. Coba lagi nanti.');
      return;
    }
    const payload = {
      user_id: user?.id || 1,
      customer_name: cleanName,
      customer_phone: cleanPhone,
      mechanic_id: chosenMech.id,
      mechanic_name: chosenMech.name,
      mechanic_phone: chosenMech.phone,
      store_id: selectedStore ? selectedStore.id : null,
      store_name: selectedStore ? selectedStore.name : null,
      store_address: selectedStore ? selectedStore.address : null,
      zone_name: detectedZone.name,
      incident_lat: incidentPoint.lat,
      incident_lng: incidentPoint.lng,
      incident_location: {
        lat: incidentPoint.lat,
        lng: incidentPoint.lng,
      },
      issue_type: selectedIssue.label,
      notes: notes.trim(),
      pass_active: usePass,
      pass_savings: dispatchCalculation.passSavings,
      base_rate_applied: dispatchCalculation.baseRateApplied,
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
      if (!res.data?.success || !res.data.order) {
        throw new Error(res.data?.message || 'Gagal membuat pesanan darurat.');
      }

      const savedOrder = res.data.order;
      lastActiveOrderRef.current = savedOrder;
      setActiveOrder(savedOrder);
      setFormStep(1);
      setStatusBanner(
        `Pesanan #${getOrderId(savedOrder)} tercatat & diteruskan ke ${chosenMech.name}!`
      );

      // Simpan identitas agar sinkronisasi berikutnya hanya membaca order milik
      // nomor WhatsApp ini.
      try {
        localStorage.setItem(
          'titikkunci_customer_identity',
          JSON.stringify({ name: cleanName, phone: cleanPhone })
        );
      } catch (e) {
        // localStorage tidak tersedia — order tetap tersimpan di MySQL.
      }

      const waUrl = buildWhatsAppUrl(savedOrder);
      setWhatsAppFallbackUrl(waUrl);
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        null;
      setStatusBanner(
        serverMessage
          ? `Pesanan gagal dikirim: ${serverMessage}`
          : 'Pesanan gagal dikirim ke server. Periksa koneksi lalu coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Batalkan pesanan aktif
  const handleCancelActiveOrder = async () => {
    if (!activeOrder) return;
    const cancelledOrder = activeOrder;
    lastActiveOrderRef.current = null;
    try {
      await orderAPI.updateOrderStatus(cancelledOrder.order_id, 'BATAL');
      setActiveOrder(null);
      setFormStep(1);
      setWhatsAppFallbackUrl(null);
      setStatusBanner('Pesanan darurat dibatalkan. Anda dapat menentukan titik baru.');
      await syncMapAndActiveOrder();
    } catch (err) {
      lastActiveOrderRef.current = cancelledOrder;
      setActiveOrder(cancelledOrder);
      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        null;
      setStatusBanner(
        serverMessage
          ? `Gagal membatalkan pesanan: ${serverMessage}`
          : 'Gagal membatalkan pesanan. Coba lagi.'
      );
    }
  };

  const activeRouteLine =
    activeOrder?.route_line?.length >= 2
      ? activeOrder.route_line
      : dispatchCalculation.routeLine;

  const activeRouteLegs =
    activeOrder?.route_legs || dispatchCalculation.routeLegs;

  const getZoneDotColor = (zoneId) => {
    if (zoneId === 1) return 'bg-emerald-600';
    if (zoneId === 2) return 'bg-blue-600';
    if (zoneId === 3) return 'bg-amber-600';
    if (zoneId === 4) return 'bg-violet-600';
    return 'bg-rose-600';
  };

  // Data Telemetry Strip (Sinkron dengan activeOrder jika panggilan sedang berjalan)
  const telemetryZoneName = activeOrder?.zone_name || detectedZone.name;
  const telemetryMechanicName =
    activeOrder?.mechanic_name ||
    dispatchCalculation.mechanic?.name ||
    'Belum ada posko tersedia';
  const telemetryKm = activeOrder?.total_km
    ? Number(activeOrder.total_km)
    : dispatchCalculation.totalKm;
  const telemetryEta = activeOrder?.eta_minutes
    ? Number(activeOrder.eta_minutes)
    : dispatchCalculation.etaMinutes;
  const telemetryTrafficLabel =
    activeOrder?.traffic_label || dispatchCalculation.trafficLabel;
  const telemetryCost = activeOrder
    ? Number(activeOrder.total_cost || 0)
    : dispatchCalculation.totalCost;

  // Progress stage index untuk Tracker Progres 3 Tahap
  const trackerStageIndex =
    activeOrder?.order_status === 'SELESAI'
      ? 3
      : activeOrder?.order_status === 'PROSES'
      ? 2
      : 1;

  const geofenceWarningBanner = !activeOrder && isOutsideCoverage && (
    <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2.5">
      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        <div className="font-extrabold text-red-900">
          Titik di Luar Jangkauan Layanan (4 Zona Geofence)
        </div>
        <p className="text-[11px] text-red-700 leading-relaxed">
          Pindahkan pin merah ke dalam area poligon Zona 1 (UBB), Zona 2 (Selindung–Gabek), Zona 3 (Pusat Kota), atau Zona 4 (Semabung–Air Itam) untuk melanjutkan panggilan montir.
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Badge montir siaga & instruksi singkat dipindah ke bilah atas peta (above the fold) */}

      {/* Notifikasi Status */}
      {mechanics.length === 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 shadow-xs">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span className="font-medium">
            Belum ada pos montir di direktori server. Panggilan darurat bisa dibuat
            setelah mitra montir terdaftar.
          </span>
        </div>
      )}

      {statusBanner && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="min-w-0 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium min-w-0 break-words">{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-emerald-700 hover:text-emerald-900 font-bold px-1.5 py-0.5"
            aria-label="Tutup notifikasi"
          >
            ×
          </button>
        </div>
      )}

      {whatsAppFallbackUrl && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-medium min-w-0 break-words">
              Pesanan tercatat. Jika WhatsApp tidak terbuka otomatis, buka manual.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={whatsAppFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors"
            >
              Buka WhatsApp Sekarang
            </a>
            <button
              type="button"
              onClick={() => setWhatsAppFallbackUrl(null)}
              className="text-amber-700 hover:text-amber-900 font-bold px-1.5 py-0.5"
              aria-label="Tutup tautan WhatsApp"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Main Content Grid: Map-First Left (7 Cols) + Guided Card / Active Tracker Right (5 Cols) */}      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Map-First Viewport + 1-Row Telemetry Strip */}
        <div className="lg:col-span-7 space-y-2.5">
          {/* Bilah atas peta: identitas + montir siaga + instruksi singkat */}
          <div className="flex items-center justify-between gap-2.5 px-1">
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                GIS Darurat • Pangkalpinang–UBB
              </span>
              <p className="text-xs text-zinc-600 hidden sm:block">
                Tap pin merah untuk lokasi motor mogok.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-white border border-zinc-300/80 shadow-xs px-2.5 py-1.5 rounded-md shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-bold text-zinc-900 whitespace-nowrap">
                {siagaMechanics.length} Montir Siaga
              </span>
            </div>
          </div>
          {/* Peta Interaktif Daylight Mode */}
          <div className="h-[340px] md:h-[clamp(360px,56vh,540px)]">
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
              height="100%"
              activeOrder={activeOrder}
              theme="light"
            />
          </div>

          {/* Strip 1 Baris: Zona & Posko Terdekat | Jarak/ETA | Estimasi Tarif */}
          <div
            className={`bg-white rounded-lg border shadow-sm px-3.5 py-2.5 sm:px-4 ${
              !activeOrder && isOutsideCoverage
                ? 'border-red-300'
                : 'border-zinc-300/80'
            }`}
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {/* Kolom kiri: identitas zona & posko — tidak dipangkas elipsis */}
              <div className="min-w-0 space-y-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${getZoneDotColor(
                      detectedZone.id
                    )}`}
                  />
                  <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                    Zona
                  </span>
                </div>
                <p
                  className={`break-words leading-tight font-semibold ${
                    !activeOrder && isOutsideCoverage
                      ? 'text-red-600'
                      : 'text-zinc-900'
                  }`}
                >
                  {telemetryZoneName}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                  Pos Montir
                </p>
                <p className="break-words leading-tight font-bold text-zinc-900">
                  {!activeOrder && isOutsideCoverage
                    ? 'Di Luar Jangkauan'
                    : telemetryMechanicName}
                </p>
              </div>

              {/* Kolom kanan: metrik rute & tarif — label di atas angka */}
              <div className="min-w-0 space-y-1.5 text-right">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                    Jarak / ETA
                  </p>
                  <p className="metric font-bold text-zinc-900">
                    {telemetryKm.toFixed(2)} km{' '}
                    <span className="text-emerald-700">~{telemetryEta} mnt</span>
                  </p>
                  {telemetryTrafficLabel && (
                    <p className="text-[10px] font-semibold text-zinc-500">
                      {telemetryTrafficLabel}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                    Estimasi Tarif
                  </p>
                  <p
                    className={`metric text-base sm:text-lg font-black tracking-tight ${
                      !activeOrder && isOutsideCoverage
                        ? 'text-zinc-400'
                        : 'text-zinc-900'
                    }`}
                  >
                    {!activeOrder && isOutsideCoverage
                      ? 'Di Luar Zona'
                      : `Rp ${telemetryCost.toLocaleString('id-ID')}`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Mode Pelacakan Aktif ATAU Formulir Darurat 2 Tahap */}
        <div className="lg:col-span-5">
          {activeOrder ? (
            /* ================================================================
               MODE PELACAKAN AKTIF: Tracker Progres 3 Tahap
               ================================================================ */
            <div className="bg-white rounded-lg border-2 border-zinc-900 shadow-md p-5 sm:p-6 space-y-5">
              {/* Header SPK */}
              <div className="bg-zinc-900 text-white -mx-5 sm:-mx-6 -mt-5 sm:-mt-6 px-5 sm:px-6 py-3 flex items-center justify-between border-b-2 border-dashed border-zinc-700">
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  SPK #{activeOrder.order_id} • DISPOSISI AKTIF
                </span>
                <span className="text-[10px] font-bold bg-red-600 px-2 py-0.5 rounded-sm">LIVE</span>
              </div>
              {/* Header Order Aktif */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-500 metric">
                      ORDER #{activeOrder.order_id}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Sync
                    </span>
                    {activeOrder.pass_active && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3" />
                        <span className="metric">
                          TitikKunci Pass · Hemat Rp{' '}
                          {Number(activeOrder.pass_savings || 0).toLocaleString('id-ID')}
                        </span>
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-2 px-3 py-2 rounded-md text-center text-sm font-black uppercase tracking-wide ${
                      activeOrder.order_status === 'PROSES'
                        ? 'bg-amber-500 text-zinc-900'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {activeOrder.order_status === 'PROSES'
                      ? 'MONTIR MENUJU LOKASI'
                      : 'MENUNGGU KONFIRMASI'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={syncMapAndActiveOrder}
                  className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-zinc-700 transition-colors shrink-0"
                  title="Cek pembaruan status"
                  aria-label="Cek status pesanan"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {/* Transparansi perubahan rute/tarif oleh montir (mode daylight) */}
              {waypointNotice && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <Route className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-bold">
                      {waypointNotice.poskoMode
                        ? 'Montir memakai stok posko'
                        : `Montir mengubah rute ke ${waypointNotice.storeName || 'toko rekanan'}`}
                    </div>
                    <div className="text-[11px] text-amber-800 mt-0.5">
                      {waypointNotice.poskoMode
                        ? 'Langsung ke lokasi tanpa singgah toko.'
                        : 'Singgah toko rekanan untuk pengecekan/pembelian onderdil.'}{' '}
                      Total terbaru{' '}
                      <span className="font-extrabold">
                        Rp {Number(waypointNotice.totalCost).toLocaleString('id-ID')}
                      </span>
                      {waypointNotice.totalKm > 0 &&
                        ` · ${Number(waypointNotice.totalKm).toFixed(2)} km`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWaypointNotice(null)}
                    className="ml-auto text-amber-700 hover:text-amber-900 font-bold px-1"
                    aria-label="Tutup pemberitahuan rute"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Tracker Progres 3 Tahap */}
              <div className="bg-concrete rounded-lg p-4">
                <div className="grid grid-cols-3 gap-2 relative">
                  {[
                    { step: 1, label: 'Menunggu Konfirmasi' },
                    { step: 2, label: 'Montir Menuju Lokasi' },
                    { step: 3, label: 'Selesai' },
                  ].map((item) => {
                    const isCompleted = trackerStageIndex > item.step;
                    const isCurrent = trackerStageIndex === item.step;
                    return (
                      <div key={item.step} className="flex flex-col items-center text-center">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold transition-colors ${
                            isCompleted
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                              ? item.step === 2
                                ? 'bg-amber-500 text-white ring-4 ring-amber-100'
                                : 'bg-red-600 text-white ring-4 ring-red-100'
                              : 'bg-stone-200 text-zinc-500'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            item.step
                          )}
                        </div>
                        <span
                          className={`text-[11px] leading-tight mt-2 font-semibold ${
                            isCompleted || isCurrent
                              ? 'text-zinc-900'
                              : 'text-zinc-400'
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Informasi Montir, Rute, & Tarif */}
              <div className="bg-concrete rounded-lg p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-zinc-500">Montir Ditugaskan</div>
                    <div className="font-bold text-zinc-900 text-sm mt-0.5">
                      {activeOrder.mechanic_name}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 metric font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg shrink-0">
                    <Phone className="w-3 h-3" />
                    {activeOrder.mechanic_phone}
                  </span>
                </div>

                <div className="border-t border-zinc-300/80 pt-3 space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Kendala:</span>
                    <span className="font-bold text-zinc-900 text-right">
                      {activeOrder.issue_type}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500">Jalur Rute:</span>
                    <span className="font-medium text-zinc-800 text-right">
                      {activeOrder.store_name
                        ? `Singgah ${activeOrder.store_name}`
                        : 'Langsung ke lokasi'}
                      {activeOrder.total_km
                        ? ` (${Number(activeOrder.total_km).toFixed(2)} km)`
                        : ''}
                      {['mechanic', 'local'].includes(activeOrder.waypoint_source) && (
                        <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-700 text-[10px] font-bold align-middle">
                          Diperbarui Montir
                        </span>
                      )}
                    </span>
                  </div>
                  {activeOrder.notes && (
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500 shrink-0">Patokan:</span>
                      <span className="text-zinc-700 text-right">{activeOrder.notes}</span>
                    </div>
                  )}
                </div>

                <div className="border-t border-zinc-300/80 pt-3 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-500">Total Jasa &amp; Jarak</div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {activeOrder.store_name
                        ? 'Harga part dibayar sesuai struk toko'
                        : 'Tanpa biaya tersembunyi'}
                    </div>
                  </div>
                  <div className="text-xl font-black text-zinc-900">
                    Rp {Number(activeOrder.total_cost || 0).toLocaleString('id-ID')}
                  </div>
                </div>
              </div>

              {/* Tombol Besar WhatsApp & Batalkan */}
              <div className="space-y-2.5">
                <a
                  href={buildWhatsAppUrl(activeOrder)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <span>Chat WhatsApp Montir</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                {activeOrder.order_status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={handleCancelActiveOrder}
                    className="w-full py-3 px-4 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-zinc-300 hover:border-red-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Batalkan Panggilan</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* ================================================================
               FORMULIR DARURAT 2 TAHAP (Guided Step Card)
               ================================================================ */
            <div className="bg-white rounded-lg border-2 border-zinc-900 shadow-md p-4 sm:p-6 space-y-4">
              {/* Header SPK */}
              <div className="bg-zinc-900 text-white -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 px-4 sm:px-6 py-3 flex items-center justify-between border-b-2 border-dashed border-zinc-700">
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  SPK BARU • {formStep === 1 ? '01 / DIAGNOSA KENDALA' : '02 / DATA & DISPOSISI'}
                </span>
                <span className="text-[10px] font-bold bg-amber-500 text-zinc-900 px-2 py-0.5 rounded-sm">DRAFT</span>
              </div>
              {/* Step Indicator Bar */}
              <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-zinc-200">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                      formStep === 1
                        ? 'bg-zinc-900 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {formStep === 1 ? '1' : '✓'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFormStep(1)}
                    className={`text-xs font-bold ${
                      formStep === 1 ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    Kendala
                  </button>
                  <span className="text-zinc-300">/</span>
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                      formStep === 2
                        ? 'bg-zinc-900 text-white'
                        : 'bg-stone-100 text-zinc-500'
                    }`}
                  >
                    2
                  </span>
                  <button
                    type="button"
                    disabled={isOutsideCoverage}
                    onClick={() => {
                      if (!isOutsideCoverage) setFormStep(2);
                    }}
                    className={`text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed ${
                      formStep === 2 ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    Konfirmasi
                  </button>
                </div>

                <span className="text-[11px] font-semibold text-zinc-400">
                  Langkah {formStep} dari 2
                </span>
              </div>

              {/* Banner Peringatan Geofence jika titik berada di luar 4 zona layanan */}
              {geofenceWarningBanner}

              {formStep === 1 ? (
                /* ------------------------------------------------------------
                   LANGKAH 1: Pilih Kendala (Work-Order Rows) & Opsi Onderdil
                   ------------------------------------------------------------ */
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-zinc-900 flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-zinc-900 shrink-0" />
                      <span>Pilih Kendala Motor</span>
                    </h2>
                    <span className="text-[11px] text-zinc-500 font-medium">
                      Ketuk salah satu
                    </span>
                  </div>

                  {/* Work-order rows: kendala, gejala teknis, durasi servis, tarif jasa */}
                  <div className="space-y-1.5">
                    {ISSUE_OPTIONS.map((issue, index) => {
                      const isSelected = selectedIssueId === issue.id;

                      return (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() => setSelectedIssueId(issue.id)}
                          className={`w-full rounded-lg border text-left transition-colors px-3 py-2.5 flex items-center gap-3 ${
                            isSelected
                              ? 'border-zinc-900 bg-amber-50/70 border-l-4 border-l-amber-500 shadow-xs'
                              : 'border-zinc-300/70 bg-concrete hover:bg-stone-100/80'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-300 bg-zinc-100 metric text-xs font-bold ${
                              isSelected ? 'bg-zinc-900 text-amber-400 border-zinc-900' : 'text-zinc-500'
                            }`}
                          >
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="font-bold text-xs text-zinc-900 leading-tight">
                                {issue.label}
                              </span>
                              <span className="metric text-[10px] font-semibold text-amber-700">
                                {issue.duration}
                              </span>
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] leading-snug text-zinc-500">
                              {issue.symptom}
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-[9px] font-bold uppercase tracking-wide text-zinc-500">
                              Tarif Jasa
                            </span>
                            <span
                              className={`metric text-xs font-extrabold ${
                                isSelected ? 'text-zinc-900' : 'text-zinc-900'
                              }`}
                            >
                              Rp {issue.fee.toLocaleString('id-ID')}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Opsi Mampir Toko Sparepart */}
                  <div className="space-y-1.5 pt-0.5">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-800">
                      <Store className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Mampir Toko Sparepart (Opsional)</span>
                    </label>
                    <select
                      value={selectedStoreId}
                      onChange={(e) => setSelectedStoreId(e.target.value)}
                      className="w-full px-3 py-2.5 bg-concrete border border-zinc-300 rounded-xl text-xs sm:text-sm font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Tanpa Tambahan Onderdil (Langsung ke Lokasi)</option>
                      {storesWithDistance.map((st, idx) => (
                        <option key={st.id} value={st.id} disabled={st.is_open === false}>
                          {idx === 0 ? '★ Terdekat • ' : ''}
                          {st.name} — {st.is_open === false ? 'Tutup' : 'Buka'} (
                          {st.jam_operasional || '08:00 - 20:00 WIB'}) (~
                          {st.distanceFromIncident.toFixed(2)} km)
                        </option>
                      ))}
                    </select>

                    {selectedStore && (
                      <div className="p-2.5 rounded-lg bg-blue-50/80 text-xs space-y-1">
                        <div className="font-bold text-blue-900">
                          Rute Singgah: Pos Montir → {selectedStore.name} → Anda
                        </div>
                        <div className="text-zinc-600 text-[11px]">
                          {selectedStore.address}
                        </div>
                        <div className="flex justify-between text-zinc-700 pt-0.5 text-[11px]">
                          <span>Est. Harga {selectedIssue.partName}:</span>
                          <span className="font-bold text-blue-900">
                            {selectedIssue.partPriceRange}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tombol Utama Langkah 1 (Terkunci jika di luar 4 zona layanan) */}
                  <button
                    type="button"
                    disabled={isOutsideCoverage}
                    onClick={() => setFormStep(2)}
                    className="w-full py-3.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 active:bg-zinc-950 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors disabled:bg-stone-200 disabled:text-zinc-400 disabled:cursor-not-allowed disabled:shadow-none"
                  >
                    <span>
                      {isOutsideCoverage
                        ? 'Pindahkan Pin ke Dalam Zona Layanan'
                        : 'Lanjut Detail & Patokan'}
                    </span>
                    {!isOutsideCoverage && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              ) : (
                /* ------------------------------------------------------------
                   LANGKAH 2: Patokan & Konfirmasi Panggilan
                   ------------------------------------------------------------ */
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setFormStep(1)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-600 hover:text-zinc-900 py-1 px-2 -ml-2 rounded-lg hover:bg-stone-100 transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Ubah Kendala</span>
                    </button>

                    <span className="text-xs font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-full truncate max-w-[60%]">
                      {selectedIssue.label}
                    </span>
                  </div>

                  {/* Identitas Pelanggan — wajib, tersimpan otomatis */}
                  <div className="space-y-2.5">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-zinc-800">
                        Nama Pelanggan <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Contoh: Nabila Putri"
                        maxLength={60}
                        className="w-full px-3.5 py-3 bg-concrete border border-zinc-300 rounded-xl text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-zinc-800">
                        Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0812xxxx / 62812xxxx"
                        className="w-full px-3.5 py-3 bg-concrete border border-zinc-300 rounded-xl text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                      <p className="text-[11px] text-zinc-500">
                        Format Indonesia: diawali 08... atau 628..., minimal 10 digit. Nomor ini dipakai montir untuk konfirmasi.
                      </p>
                    </div>
                  </div>

                  {/* Input Patokan / Merk Motor */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-zinc-800">
                      Catatan Patokan / Merk Motor
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Contoh: Honda Beat Hitam, depan gerbang UBB"
                      className="w-full px-3.5 py-3 bg-concrete border border-zinc-300 rounded-xl text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  {/* Simulasi langganan B2C — TitikKunci Pass */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={usePass}
                    onClick={() => setUsePass((prev) => !prev)}
                    className={`w-full rounded-xl border px-4 py-4 text-left transition-colors flex items-start gap-4 ${
                      usePass
                        ? 'border-emerald-600 bg-emerald-50/80 shadow-sm'
                        : 'border-zinc-300 bg-concrete hover:bg-stone-100/80'
                    }`}
                  >
                    <ShieldCheck
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        usePass ? 'text-emerald-600' : 'text-zinc-500'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                        <span className="text-xs font-bold text-zinc-900">
                          Gunakan TitikKunci Pass
                        </span>
                        {usePass ? (
                          <span className="metric text-[10px] font-extrabold text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                            Gratis Tarif Dasar (Rp 0)
                          </span>
                        ) : (
                          <span className="metric text-[10px] font-extrabold text-zinc-500">
                            Tarif dasar Rp 0
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-[11px] leading-snug text-zinc-500">
                        Member Ojol / Mahasiswa UBB — simulasi langganan; tarif dasar zona jadi Rp 0.
                      </span>
                    </span>
                    <span
                      className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${
                        usePass ? 'bg-emerald-600' : 'bg-zinc-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
                          usePass ? 'left-[18px]' : 'left-0.5'
                        }`}
                      />
                    </span>
                  </button>

                  {/* Rincian Biaya Transparan — gaya struk bengkel */}
                  <div className="bg-white border border-dashed border-zinc-400 rounded-md p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-zinc-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-blue-600" />
                        <span>Rincian Tarif Transparan</span>
                      </span>
                      <span className="text-[11px] text-zinc-500">Standar Bangka</span>
                    </div>

                    <div className="space-y-1.5 pt-1 text-zinc-600">
                      <div className="flex justify-between gap-2">
                        <span>Montir Optimal:</span>
                        <span className="font-bold text-zinc-900 text-right">
                          {dispatchCalculation.mechanic?.name || 'Belum ada pos montir'}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <Route className="w-3.5 h-3.5 text-zinc-400" />
                          <span>
                            {selectedStore ? 'Total Rute Singgah:' : 'Jarak Jalur Jalan:'}
                          </span>
                        </span>
                        <span className="metric font-bold text-zinc-900">
                          {dispatchCalculation.totalKm.toFixed(2)} km (~
                          {dispatchCalculation.etaMinutes} mnt)
                        </span>
                      </div>

                      {selectedStore && (
                        <div className="pl-2 border-l-2 border-blue-300 space-y-0.5 text-[11px] text-zinc-500">
                          <div className="flex justify-between">
                            <span>Pos Montir → Toko Part:</span>
                            <span className="metric text-zinc-700">
                              {dispatchCalculation.leg1Km.toFixed(2)} km
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Toko Part → Lokasi Anda:</span>
                            <span className="metric text-zinc-700">
                              {dispatchCalculation.leg2Km.toFixed(2)} km
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    <details className="group border-t border-zinc-300/80 pt-2.5">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] font-bold text-zinc-700 [&::-webkit-details-marker]:hidden">
                        <span>Lihat rincian komponen tarif</span>
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-zinc-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-2 space-y-1.5 text-zinc-600">
                        <div className="flex justify-between gap-2">
                          <span>
                            Tarif Dasar ({detectedZone.name.split(' - ')[0]}):
                            {usePass && (
                              <span className="ml-1.5 font-bold text-emerald-700">
                                Pass Aktif
                              </span>
                            )}
                          </span>
                          <span className="metric font-semibold">
                            {usePass && (
                              <span className="mr-1.5 text-zinc-400 line-through">
                                Rp {detectedZone.base_rate.toLocaleString('id-ID')}
                              </span>
                            )}
                            <span className="text-zinc-900">
                              Rp {dispatchCalculation.baseRateApplied.toLocaleString('id-ID')}
                            </span>
                          </span>
                        </div>
                        {usePass && (
                          <div className="flex justify-between gap-2 text-emerald-700">
                            <span>Penghematan TitikKunci Pass:</span>
                            <span className="metric font-bold">
                              -Rp {dispatchCalculation.passSavings.toLocaleString('id-ID')}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between gap-2">
                          <span>
                            Tarif Jarak ({dispatchCalculation.totalKm.toFixed(2)} km):
                          </span>
                          <span className="metric font-semibold text-zinc-900">
                            Rp {dispatchCalculation.distanceCost.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Biaya Jasa ({selectedIssue.label}):</span>
                          <span className="metric font-semibold text-zinc-900">
                            Rp {selectedIssue.fee.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </details>

                    <div className="border-t border-zinc-300 pt-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-zinc-500">
                          Total Estimasi Biaya
                        </div>
                        <div className="text-[10px] text-emerald-700 font-semibold">
                          {selectedStore
                            ? 'Harga part sesuai struk toko'
                            : 'Bayar langsung ke montir'}
                        </div>
                      </div>
                      <div className="metric text-2xl font-black text-emerald-700 tracking-tight bg-emerald-50 border border-emerald-600 px-3 py-1 rounded-md -rotate-1">
                        Rp {dispatchCalculation.totalCost.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-blue-50/80 text-[11px] text-zinc-700 flex items-start gap-2">
                    <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      Estimasi tarif hanya mencakup tarif dasar zona, jarak rute jalan, dan
                      biaya jasa. Onderdil/biaya part fisik dibayar terpisah sesuai nota resmi
                      toko rekanan
                      {selectedStore
                        ? ` (${selectedStore.name}: ${selectedIssue.partPriceRange}).`
                        : '.'}
                    </span>
                  </div>

                  {/* Tombol Aksi Utama SOS (Terkunci jika di luar 4 zona layanan) */}
                  <button
                    type="button"
                    onClick={handleDispatchOrder}
                    disabled={submitting || isOutsideCoverage || !isCustomerIdentityValid}
                    className="w-full py-4 px-4 rounded-lg bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-extrabold text-sm tracking-wide shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 transition-colors disabled:bg-stone-200 disabled:text-zinc-400 disabled:cursor-not-allowed disabled:shadow-none"
                  >
                    {submitting ? (
                      <span>Menghubungkan Montir Terdekat...</span>
                    ) : isOutsideCoverage ? (
                      <span>Titik di Luar 4 Zona Layanan</span>
                    ) : !isCustomerIdentityValid ? (
                      <span>Isi Nama &amp; WhatsApp Aktif</span>
                    ) : (
                      <>
                        <span>Panggil Mekanik &amp; Kirim WA</span>
                        <Clock className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}