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
  Gauge,
  Route,
  Phone,
  ArrowRight,
  ArrowLeft,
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
    name: 'Pos Montir 4 - Pusat Kota Tamansari (Adil)',
    phone: '0812-7499-6753',
    status: 'SIAGA',
    lat: -2.124000,
    lng: 106.111500,
  },
  {
    id: 5,
    name: 'Pos Montir 5 - Kacang Pedang Gerunggang (Jaya Motor)',
    phone: '0852-6741-8820',
    status: 'SIAGA',
    lat: -2.118500,
    lng: 106.098500,
  },
  {
    id: 6,
    name: 'Pos Montir 6 - Semabung & Bukit Intan (Sumber Rezeki Motor)',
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

function normalizeIndonesianPhone(rawPhone) {
  return String(rawPhone || '').replace(/\D/g, '');
}

function isValidIndonesianPhone(rawPhone) {
  const digits = normalizeIndonesianPhone(rawPhone);
  return /^(08\d{8,11}|628\d{8,11})$/.test(digits);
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

  // Koordinat awal di depan Kampus UBB Balunijuk
  const [incidentPoint, setIncidentPoint] = useState({
    lat: -2.065500,
    lng: 106.074500,
  });

  const [mechanics, setMechanics] = useState(FALLBACK_MECHANICS);
  const [stores, setStores] = useState(FALLBACK_STORES);
  const [zones, setZones] = useState(GEOFENCE_ZONES);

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

  // State hasil optimasi rute jalan raya nyata (OSRM + bobot kepadatan & waktu)
  const [roadRouteResult, setRoadRouteResult] = useState(null);
  const [isRouting, setIsRouting] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [waypointNotice, setWaypointNotice] = useState(null);

  const lastActiveOrderRef = useRef(null);
  const lastRouteRevisionRef = useRef(0);
  const lastRouteSignatureRef = useRef('');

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
              const isOpen =
                st.is_open === undefined || st.is_open === null
                  ? meta?.is_open !== false
                  : st.is_open === true || st.is_open === 1;
              return {
                ...meta,
                ...st,
                is_open: isOpen,
                jam_operasional:
                  st.jam_operasional || meta?.jam_operasional || '08:00 - 20:00 WIB',
              };
            })
          );
        }
        if (mapRes.data.data.zones?.length >= GEOFENCE_ZONES.length) {
          setZones(mapRes.data.data.zones);
        } else {
          setZones(GEOFENCE_ZONES);
        }
      }

      if (ordersRes.data?.success && Array.isArray(ordersRes.data.orders)) {
        const ongoingOrder = ordersRes.data.orders.find(
          (o) => o.order_status === 'PENDING' || o.order_status === 'PROSES'
        );

        const prevOrder = lastActiveOrderRef.current;

        if (ongoingOrder) {
          const nextRevision = Number(ongoingOrder.route_revision || 0);
          const nextSignature = routeSignatureOf(ongoingOrder);
          const sameOrder =
            prevOrder && Number(prevOrder.order_id) === Number(ongoingOrder.order_id);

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
              `Montir (${ongoingOrder.mechanic_name}) telah menerima panggilan #${ongoingOrder.order_id} dan sedang menuju lokasi!`
            );
          }

          lastRouteRevisionRef.current = nextRevision;
          lastRouteSignatureRef.current = nextSignature;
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
            setWaypointNotice(null);
            lastRouteRevisionRef.current = 0;
            lastRouteSignatureRef.current = '';
            setFormStep(1);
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
    // Polling ringan: waypoint/tarif bisa berubah dari panel montir tanpa storage event.
    const unsubscribe = subscribeSharedSync(
      () => {
        syncMapAndActiveOrder();
      },
      { pollIntervalMs: 8000 }
    );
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
        setFormStep(1);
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
    setFormStep(1);
    setStatusBanner('Pesanan darurat dibatalkan. Anda dapat menentukan titik baru.');
    await syncMapAndActiveOrder();
  };

  const activeRouteLine =
    activeOrder?.route_line?.length >= 2
      ? activeOrder.route_line
      : dispatchCalculation.routeLine;

  const activeRouteLegs =
    activeOrder?.route_legs || dispatchCalculation.routeLegs;

  const getTrafficPillStyle = (level) => {
    if (level === 'high') {
      return 'bg-amber-50 text-amber-800';
    }
    if (level === 'medium') {
      return 'bg-sky-50 text-sky-800';
    }
    return 'bg-emerald-50 text-emerald-800';
  };

  const getZoneDotColor = (zoneId) => {
    if (zoneId === 1) return 'bg-emerald-600';
    if (zoneId === 2) return 'bg-blue-600';
    if (zoneId === 3) return 'bg-amber-600';
    if (zoneId === 4) return 'bg-violet-600';
    return 'bg-rose-600';
  };

  // Data Telemetry Strip (Sinkron dengan activeOrder jika panggilan sedang berjalan)
  const telemetryZoneName = activeOrder?.zone_name || detectedZone.name;
  const telemetryMechanicName = activeOrder?.mechanic_name || dispatchCalculation.mechanic.name;
  const telemetryKm = activeOrder?.total_km
    ? Number(activeOrder.total_km)
    : dispatchCalculation.totalKm;
  const telemetryEta = activeOrder?.eta_minutes
    ? Number(activeOrder.eta_minutes)
    : dispatchCalculation.etaMinutes;
  const telemetryTrafficLabel =
    activeOrder?.traffic_label || dispatchCalculation.trafficLabel;
  const telemetryTrafficLevel = activeOrder ? 'low' : dispatchCalculation.trafficLevel;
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
    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2.5">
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
      {/* Compact Clean Daylight Header (Judul jelas tanpa pemotongan teks di layar HP) */}
      <div className="flex items-center justify-between gap-2.5 px-0.5">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
            Layanan Darurat Motor
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 hidden sm:block mt-0.5">
            Tap lokasi motor mogok pada peta GIS Pangkalpinang &amp; Balunijuk untuk melihat montir dan rute tercepat.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-white border border-slate-200/80 shadow-xs px-2.5 sm:px-3 py-1.5 rounded-full shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] sm:text-xs font-bold text-slate-900 whitespace-nowrap">
            {siagaMechanics.length} Montir Siaga
          </span>
        </div>
      </div>

      {/* Notifikasi Status */}
      {statusBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{statusBanner}</span>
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

      {/* Main Content Grid: Map-First Left (7 Cols) + Guided Card / Active Tracker Right (5 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column: Map-First Viewport + 1-Row Telemetry Strip */}
        <div className="lg:col-span-7 space-y-2.5">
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

          {/* Telemetry Strip (1 Baris Ringkas menonjolkan 3 angka utama tanpa perlu scroll) */}
          <div
            className={`bg-white rounded-2xl border shadow-sm px-3.5 py-3 sm:px-4 ${
              !activeOrder && isOutsideCoverage
                ? 'border-red-300'
                : 'border-slate-200/80'
            }`}
          >
            <div className="grid grid-cols-12 sm:divide-x sm:divide-slate-100 gap-y-2.5 sm:gap-y-0 items-center">
              {/* Angka/Info 1: Zona Geofence & Montir Optimal */}
              <div className="col-span-12 sm:col-span-5 sm:pr-3 min-w-0">
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                    !activeOrder && isOutsideCoverage
                      ? 'text-red-600'
                      : 'text-slate-500'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${getZoneDotColor(
                      detectedZone.id
                    )}`}
                  />
                  <span className="truncate">{telemetryZoneName}</span>
                </div>
                <div className="text-xs sm:text-[13px] font-bold text-slate-900 truncate mt-0.5">
                  {!activeOrder && isOutsideCoverage
                    ? 'Di Luar Jangkauan 4 Zona Aktif'
                    : telemetryMechanicName}
                </div>
              </div>

              {/* Angka/Info 2: Jarak Jalur Jalan, ETA, & Status Lalu Lintas */}
              <div className="col-span-7 sm:col-span-4 sm:px-3 min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-sm sm:text-base font-extrabold text-slate-900 font-mono">
                    {telemetryKm.toFixed(2)} km
                  </span>
                  <span className="text-xs font-bold text-emerald-700">
                    ~{telemetryEta} mnt
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold ${getTrafficPillStyle(
                      telemetryTrafficLevel
                    )}`}
                  >
                    <Gauge className="w-3 h-3 shrink-0" />
                    <span>{telemetryTrafficLabel}</span>
                  </span>
                </div>
              </div>

              {/* Angka/Info 3: Total Estimasi Tarif Jasa */}
              <div className="col-span-5 sm:col-span-3 sm:pl-3 text-right">
                <div className="text-[10px] sm:text-[11px] font-medium text-slate-500">
                  Estimasi Tarif
                </div>
                <div
                  className={`text-base sm:text-lg font-black tracking-tight ${
                    !activeOrder && isOutsideCoverage
                      ? 'text-slate-400'
                      : 'text-red-600'
                  }`}
                >
                  {!activeOrder && isOutsideCoverage
                    ? 'Di Luar Zona'
                    : `Rp ${telemetryCost.toLocaleString('id-ID')}`}
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Coordinates Metadata (Desktop / Secondary Detail) */}
          <div className="hidden sm:flex items-center justify-between px-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-red-600" />
              <span>
                Titik Pin:{' '}
                <strong className="font-mono text-slate-700">
                  {incidentPoint.lat.toFixed(6)}, {incidentPoint.lng.toFixed(6)}
                </strong>
              </span>
            </span>
            <span className="font-mono text-emerald-700 font-medium">
              {dispatchCalculation.isRoadSnapped
                ? 'Rute Jalan OSRM • SRID 4326'
                : 'WGS 84 Spasial • SRID 4326'}
            </span>
          </div>
        </div>

        {/* Right Column: Mode Pelacakan Aktif ATAU Formulir Darurat 2 Tahap */}
        <div className="lg:col-span-5">
          {activeOrder ? (
            /* ================================================================
               MODE PELACAKAN AKTIF: Tracker Progres 3 Tahap
               ================================================================ */
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-5 sm:p-6 space-y-5">
              {/* Header Order Aktif */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 font-mono">
                      ORDER #{activeOrder.order_id}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Sync
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
                    {activeOrder.order_status === 'PROSES'
                      ? 'Montir Sedang Menuju Lokasi'
                      : 'Menunggu Konfirmasi Montir'}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={syncMapAndActiveOrder}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0"
                  title="Cek pembaruan status"
                  aria-label="Cek status pesanan"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {/* Transparansi perubahan rute/tarif oleh montir (mode daylight) */}
              {waypointNotice && (
                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-start gap-2">
                  <Route className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-bold">
                      {waypointNotice.poskoMode
                        ? 'Montir memakai stok posko'
                        : `Montir mengubah rute ke ${waypointNotice.storeName || 'toko rekanan'}`}
                    </div>
                    <div className="text-[11px] text-sky-800 mt-0.5">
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
                    className="ml-auto text-sky-700 hover:text-sky-900 font-bold px-1"
                    aria-label="Tutup pemberitahuan rute"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Tracker Progres 3 Tahap */}
              <div className="bg-slate-50 rounded-2xl p-4">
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
                              : 'bg-slate-200 text-slate-500'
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
                              ? 'text-slate-900'
                              : 'text-slate-400'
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
              <div className="bg-slate-50 rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">Montir Ditugaskan</div>
                    <div className="font-bold text-slate-900 text-sm mt-0.5">
                      {activeOrder.mechanic_name}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg shrink-0">
                    <Phone className="w-3 h-3" />
                    {activeOrder.mechanic_phone}
                  </span>
                </div>

                <div className="border-t border-slate-200/80 pt-3 space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Kendala:</span>
                    <span className="font-bold text-slate-900 text-right">
                      {activeOrder.issue_type}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Jalur Rute:</span>
                    <span className="font-medium text-slate-800 text-right">
                      {activeOrder.store_name
                        ? `Singgah ${activeOrder.store_name}`
                        : 'Langsung ke lokasi'}
                      {activeOrder.total_km
                        ? ` (${Number(activeOrder.total_km).toFixed(2)} km)`
                        : ''}
                      {['mechanic', 'local'].includes(activeOrder.waypoint_source) && (
                        <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[10px] font-bold align-middle">
                          Diperbarui Montir
                        </span>
                      )}
                    </span>
                  </div>
                  {activeOrder.notes && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 shrink-0">Patokan:</span>
                      <span className="text-slate-700 text-right">{activeOrder.notes}</span>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200/80 pt-3 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-slate-500">Total Jasa &amp; Jarak</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {activeOrder.store_name
                        ? 'Harga part dibayar sesuai struk toko'
                        : 'Tanpa biaya tersembunyi'}
                    </div>
                  </div>
                  <div className="text-xl font-black text-slate-900">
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
                  className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <span>Chat WhatsApp Montir</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                {activeOrder.order_status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={handleCancelActiveOrder}
                    className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-red-50 text-red-600 border border-slate-200 hover:border-red-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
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
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-4 sm:p-6 space-y-4">
              {/* Step Indicator Bar */}
              <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                      formStep === 1
                        ? 'bg-red-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {formStep === 1 ? '1' : '✓'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFormStep(1)}
                    className={`text-xs font-bold ${
                      formStep === 1 ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Kendala
                  </button>
                  <span className="text-slate-300">/</span>
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                      formStep === 2
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-100 text-slate-500'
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
                      formStep === 2 ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Konfirmasi
                  </button>
                </div>

                <span className="text-[11px] font-semibold text-slate-400">
                  Langkah {formStep} dari 2
                </span>
              </div>

              {/* Banner Peringatan Geofence jika titik berada di luar 4 zona layanan */}
              {geofenceWarningBanner}

              {formStep === 1 ? (
                /* ------------------------------------------------------------
                   LANGKAH 1: Pilih Kendala (Grid 2 Kolom Padat) & Opsi Onderdil
                   ------------------------------------------------------------ */
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-red-600 shrink-0" />
                      <span>Pilih Kendala Motor</span>
                    </h2>
                    <span className="text-[11px] text-slate-500 font-medium">
                      Ketuk salah satu
                    </span>
                  </div>

                  {/* Grid 2 Kolom Padat & Ergonomis dengan Deskripsi Singkat */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {ISSUE_OPTIONS.map((issue) => {
                      const Icon = issue.icon;
                      const isSelected = selectedIssueId === issue.id;
                      const isFullWidth = issue.id === 'mogok_stut';

                      return (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() => setSelectedIssueId(issue.id)}
                          className={`rounded-2xl text-left transition-all p-3 flex flex-col justify-between ${
                            isFullWidth ? 'col-span-2' : ''
                          } ${
                            isSelected
                              ? 'bg-red-50/90 ring-2 ring-red-600 text-slate-900 shadow-xs'
                              : 'bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 text-slate-700'
                          }`}
                        >
                          {isFullWidth ? (
                            <>
                              <div className="flex items-center justify-between gap-2 w-full">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Icon
                                    className={`w-4 h-4 shrink-0 ${
                                      isSelected ? 'text-red-600' : 'text-slate-500'
                                    }`}
                                  />
                                  <span className="font-bold text-xs text-slate-900 leading-tight">
                                    {issue.label}
                                  </span>
                                </div>
                                <span
                                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0 ${
                                    isSelected
                                      ? 'bg-red-600 text-white'
                                      : 'bg-white text-slate-600'
                                  }`}
                                >
                                  {issue.feeTag}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 leading-snug mt-1 line-clamp-2">
                                {issue.desc}
                              </p>
                            </>
                          ) : (
                            <>
                              <div>
                                <div className="flex items-center justify-between gap-1.5 w-full">
                                  <Icon
                                    className={`w-4 h-4 shrink-0 ${
                                      isSelected ? 'text-red-600' : 'text-slate-500'
                                    }`}
                                  />
                                  <span
                                    className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0 ${
                                      isSelected
                                        ? 'bg-red-600 text-white'
                                        : 'bg-white text-slate-600'
                                    }`}
                                  >
                                    {issue.feeTag}
                                  </span>
                                </div>
                                <div className="font-bold text-xs text-slate-900 leading-snug mt-1.5">
                                  {issue.label}
                                </div>
                              </div>
                              <p className="text-[11px] text-slate-500 leading-snug mt-1 line-clamp-2">
                                {issue.desc}
                              </p>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Opsi Mampir Toko Sparepart */}
                  <div className="space-y-1.5 pt-0.5">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Store className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Mampir Toko Sparepart (Opsional)</span>
                    </label>
                    <select
                      value={selectedStoreId}
                      onChange={(e) => setSelectedStoreId(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                      <div className="p-2.5 rounded-2xl bg-blue-50/80 text-xs space-y-1">
                        <div className="font-bold text-blue-900">
                          Rute Singgah: Pos Montir → {selectedStore.name} → Anda
                        </div>
                        <div className="text-slate-600 text-[11px]">
                          {selectedStore.address}
                        </div>
                        <div className="flex justify-between text-slate-700 pt-0.5 text-[11px]">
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
                    className="w-full py-3.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed disabled:shadow-none"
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
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 py-1 px-2 -ml-2 rounded-lg hover:bg-slate-100 transition-colors"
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
                      <label className="block text-xs font-bold text-slate-800">
                        Nama Pelanggan <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Contoh: Nabila Putri"
                        maxLength={60}
                        className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">
                        Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0812xxxx / 62812xxxx"
                        className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                      <p className="text-[11px] text-slate-500">
                        Format Indonesia: diawali 08... atau 628..., minimal 10 digit. Nomor ini dipakai montir untuk konfirmasi.
                      </p>
                    </div>
                  </div>

                  {/* Input Patokan / Merk Motor */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800">
                      Catatan Patokan / Merk Motor
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Contoh: Honda Beat Hitam, depan gerbang UBB"
                      className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  {/* Rincian Biaya Transparan */}
                  <div className="bg-slate-50 rounded-2xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-blue-600" />
                        <span>Rincian Tarif Transparan</span>
                      </span>
                      <span className="text-[11px] text-slate-500">Standar Bangka</span>
                    </div>

                    <div className="space-y-1.5 pt-1 text-slate-600">
                      <div className="flex justify-between gap-2">
                        <span>Montir Optimal:</span>
                        <span className="font-bold text-slate-900 text-right">
                          {dispatchCalculation.mechanic.name}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-1">
                          <Route className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {selectedStore ? 'Total Rute Singgah:' : 'Jarak Jalur Jalan:'}
                          </span>
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {dispatchCalculation.totalKm.toFixed(2)} km (~
                          {dispatchCalculation.etaMinutes} mnt)
                        </span>
                      </div>

                      {selectedStore && (
                        <div className="pl-2 border-l-2 border-blue-300 space-y-0.5 text-[11px] text-slate-500">
                          <div className="flex justify-between">
                            <span>Pos Montir → Toko Part:</span>
                            <span className="font-mono text-slate-700">
                              {dispatchCalculation.leg1Km.toFixed(2)} km
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Toko Part → Lokasi Anda:</span>
                            <span className="font-mono text-slate-700">
                              {dispatchCalculation.leg2Km.toFixed(2)} km
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-slate-200/80 pt-2.5 space-y-1.5">
                      <div className="flex justify-between text-slate-600">
                        <span>Tarif Dasar ({detectedZone.name.split(' - ')[0]}):</span>
                        <span className="font-mono font-semibold text-slate-900">
                          Rp {detectedZone.base_rate.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>
                          Tarif Jarak ({dispatchCalculation.totalKm.toFixed(2)} km):
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          Rp {dispatchCalculation.distanceCost.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Biaya Jasa ({selectedIssue.label}):</span>
                        <span className="font-mono font-semibold text-slate-900">
                          Rp {selectedIssue.fee.toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">
                          Total Estimasi Biaya
                        </div>
                        <div className="text-[10px] text-emerald-700 font-semibold">
                          {selectedStore
                            ? 'Harga part sesuai struk toko'
                            : 'Bayar langsung ke montir'}
                        </div>
                      </div>
                      <div className="text-2xl font-black text-slate-900 tracking-tight">
                        Rp {dispatchCalculation.totalCost.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-blue-50/80 text-[11px] text-slate-700 flex items-start gap-2">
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
                    className="w-full py-4 px-4 rounded-2xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-extrabold text-sm tracking-wide shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 transition-colors disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed disabled:shadow-none"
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