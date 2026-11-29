import axios from 'axios';
import { findOptimalDispatchRoute } from './routingEngine.js';

// Base Axios instance pointing to the Express backend
const api = axios.create({
  baseURL: '/api',
  timeout: 2500,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('titikkunci_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn('Sesi otentikasi telah berakhir.');
    }
    return Promise.reject(error);
  }
);

// ============================================================================
// SHARED SYNC ENGINE (Sinkronisasi Real-Time Frontend - Backend - Mobile)
// ============================================================================
const STORAGE_ORDERS_KEY = 'titikkunci_shared_orders_v1';
const STORAGE_MECHANICS_KEY = 'titikkunci_shared_mechanics_v1';
const STORAGE_STORES_KEY = 'titikkunci_shared_stores_v1';
const LOCAL_SYNC_EVENT = 'titikkunci:shared-sync';

const DEFAULT_MECHANICS = [
  {
    id: 1,
    name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
    zone: 'Zona 1 - Kampus UBB & Balunijuk',
    phone: '0812-7182-9301',
    status: 'SIAGA',
    partner_plan: 'reguler',
    lat: -2.064500,
    lng: 106.074100,
  },
  {
    id: 2,
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    zone: 'Zona 2 - Koridor Utara (Selindung - Gabek)',
    phone: '0813-6890-4412',
    status: 'SIAGA',
    partner_plan: 'pro',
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
    partner_plan: 'pro',
    lat: -2.141500,
    lng: 106.134500,
  },
];

const DEFAULT_STORES = [
  {
    id: 1,
    name: 'Toko Sparepart Balunijuk (Ko Afong)',
    address: 'Jl. Raya Balunijuk (Depan Apotik Fikri)',
    lat: -2.064200,
    lng: 106.073000,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
    partner_plan: 'reguler',
  },
  {
    id: 2,
    name: 'Honda Babel Partshop Selindung',
    address: 'Jl. Raya Pangkalpinang - Sungailiat',
    lat: -2.098200,
    lng: 106.107800,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
    partner_plan: 'reguler',
  },
  {
    id: 3,
    name: 'Sumber Jaya Motor (Onderdil Pusat Kota)',
    address: 'Jl. Masjid Jamik / Tamansari, Pusat Kota Pangkalpinang',
    lat: -2.126500,
    lng: 106.113500,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
    partner_plan: 'pro',
  },
  {
    id: 4,
    name: 'Cahaya Jaya Motor Semabung',
    address: 'Jl. Depati Hamzah No.3A, Semabung Baru',
    lat: -2.138500,
    lng: 106.128000,
    is_open: true,
    jam_operasional: '08:00 - 20:00 WIB',
    partner_plan: 'reguler',
  },
];

// Fallback tarif saat backend offline dan montir mengubah waypoint secara lokal.
// Selaras dengan GEOFENCE_ZONES di CustomerEmergency.jsx & ISSUE_OPTIONS.
const LOCAL_ZONE_RATES = [
  { key: 'Zona 1', base_rate: 10000, rate_per_km: 3000 },
  { key: 'Zona 2', base_rate: 13000, rate_per_km: 3200 },
  { key: 'Zona 3', base_rate: 15000, rate_per_km: 3500 },
  { key: 'Zona 4', base_rate: 17000, rate_per_km: 3800 },
  { key: 'Luar', base_rate: 20000, rate_per_km: 4000 },
];

const LOCAL_ISSUE_FEES = {
  'Ban Bocor / Kempes': 25000,
  'Kelistrikan / Aki Mati': 30000,
  'Rantai / Rem Rusak': 30000,
  'Mesin Mogok / Busi': 40000,
  'Mogok Parah (Jasa Stut)': 50000,
};

function zoneRateForOrder(order) {
  return (
    LOCAL_ZONE_RATES.find((z) => String(order?.zone_name || '').includes(z.key)) ||
    LOCAL_ZONE_RATES[LOCAL_ZONE_RATES.length - 1]
  );
}

// Backend belum menyimpan flag pass; saat waypoint diubah, hitung ulang tarif
// dengan tetap mempertahankan diskon tarif dasar TitikKunci Pass.
function applyPassToCost(totalCost, order) {
  if (!order?.pass_active) return Number(totalCost);
  return Math.max(0, Number(totalCost) - zoneRateForOrder(order).base_rate);
}

function emitLocalSyncSignal(changedKey) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(LOCAL_SYNC_EVENT, {
        detail: { key: changedKey, timestamp: Date.now() },
      })
    );
  } catch (e) {
    // ignore event dispatch failure
  }
}

/**
 * Subscribe perubahan data secara real-time baik dari tab browser lain (storage event)
 * maupun dari aksi di tab saat ini.
 */
export function subscribeSharedSync(onSync, options = {}) {
  if (typeof window === 'undefined' || typeof onSync !== 'function') {
    return () => {};
  }

  const watchedKeys = new Set([
    STORAGE_ORDERS_KEY,
    STORAGE_MECHANICS_KEY,
    STORAGE_STORES_KEY,
  ]);

  const handleCrossTabStorage = (event) => {
    if (!event.key || watchedKeys.has(event.key)) {
      onSync({ source: 'cross-tab', key: event.key || 'all' });
    }
  };

  const handleSameTabSync = (event) => {
    onSync({ source: 'same-tab', key: event.detail?.key || 'all' });
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      onSync({ source: 'visibility', key: 'all' });
    }
  };

  window.addEventListener('storage', handleCrossTabStorage);
  window.addEventListener(LOCAL_SYNC_EVENT, handleSameTabSync);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  const pollMs = Number(options.pollIntervalMs || 0);
  let intervalId = null;
  if (pollMs > 0) {
    intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        onSync({ source: 'poll', key: 'all' });
      }
    }, pollMs);
  }

  return () => {
    window.removeEventListener('storage', handleCrossTabStorage);
    window.removeEventListener(LOCAL_SYNC_EVENT, handleSameTabSync);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    if (intervalId !== null) {
      window.clearInterval(intervalId);
    }
  };
}

/**
 * Menggabungkan entitas master terbaru (seperti Zona 4, Pos Montir 6, Toko 4)
 * ke daftar lama tanpa menghilangkan status aktif (SIAGA/SIBUK) yang tersimpan.
 */
function mergeEntitiesWithDefaults(
  savedList,
  defaultList,
  preserveStatus = false,
  preserveStoreFields = false
) {
  const savedMap = new Map(
    (Array.isArray(savedList) ? savedList : []).map((item) => [Number(item.id), item])
  );

  const merged = defaultList.map((defItem) => {
    const existing = savedMap.get(Number(defItem.id));
    if (!existing) return { ...defItem };
    return {
      ...defItem,
      ...existing,
      name: defItem.name,
      zone: defItem.zone || existing.zone,
      address: defItem.address || existing.address,
      lat: Number.isFinite(Number(existing.lat))
        ? Number(existing.lat)
        : Number(defItem.lat),
      lng: Number.isFinite(Number(existing.lng))
        ? Number(existing.lng)
        : Number(defItem.lng),
      // Paket mitra (demo) selalu dipertahankan dari shared storage
      partner_plan: existing.partner_plan || defItem.partner_plan || 'reguler',
      ...(preserveStatus && existing.status ? { status: existing.status } : {}),
      ...(preserveStoreFields
        ? {
            is_open:
              existing.is_open !== undefined && existing.is_open !== null
                ? Boolean(existing.is_open)
                : defItem.is_open !== false,
            jam_operasional:
              existing.jam_operasional ||
              defItem.jam_operasional ||
              '08:00 - 20:00 WIB',
          }
        : {}),
    };
  });

  // Pertahankan entitas tambahan dari backend jika memiliki ID di luar master default
  const defaultIds = new Set(defaultList.map((d) => Number(d.id)));
  (Array.isArray(savedList) ? savedList : []).forEach((item) => {
    if (!defaultIds.has(Number(item.id))) {
      merged.push(item);
    }
  });

  return merged;
}

function readLocalMechanics() {
  try {
    const raw = localStorage.getItem(STORAGE_MECHANICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const synced = mergeEntitiesWithDefaults(parsed, DEFAULT_MECHANICS, true);
        if (synced.length !== parsed.length) {
          localStorage.setItem(STORAGE_MECHANICS_KEY, JSON.stringify(synced));
        }
        return synced;
      }
    }
  } catch (e) {
    // ignore parse error
  }
  localStorage.setItem(STORAGE_MECHANICS_KEY, JSON.stringify(DEFAULT_MECHANICS));
  return [...DEFAULT_MECHANICS];
}

function writeLocalMechanics(list) {
  localStorage.setItem(STORAGE_MECHANICS_KEY, JSON.stringify(list));
  emitLocalSyncSignal(STORAGE_MECHANICS_KEY);
}

function readLocalStores() {
  try {
    const raw = localStorage.getItem(STORAGE_STORES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const synced = mergeEntitiesWithDefaults(parsed, DEFAULT_STORES, false, true);
        if (synced.length !== parsed.length) {
          localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(synced));
        }
        return synced;
      }
    }
  } catch (e) {
    // ignore
  }
  localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(DEFAULT_STORES));
  return [...DEFAULT_STORES];
}

function writeLocalStores(list) {
  localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(list));
  emitLocalSyncSignal(STORAGE_STORES_KEY);
}

function enrichOrderRecord(rawOrder) {
  const mechanics = readLocalMechanics();
  const stores = readLocalStores();

  const mech =
    mechanics.find((m) => Number(m.id) === Number(rawOrder.mechanic_id)) ||
    mechanics[0];
  const store = rawOrder.store_id
    ? stores.find((s) => Number(s.id) === Number(rawOrder.store_id)) || null
    : rawOrder.store_name
    ? stores.find((s) => s.name === rawOrder.store_name) || null
    : null;

  const lat = Number(
    rawOrder.incident_location?.lat ?? rawOrder.incident_lat ?? -2.0655
  );
  const lng = Number(
    rawOrder.incident_location?.lng ?? rawOrder.incident_lng ?? 106.0745
  );

  const mechPoint = [Number(mech.lat), Number(mech.lng)];
  const storePoint = store ? [Number(store.lat), Number(store.lng)] : null;
  const incidentPt = [lat, lng];

  const builtRoute =
    Array.isArray(rawOrder.route_line) && rawOrder.route_line.length >= 2
      ? rawOrder.route_line
      : storePoint
      ? [mechPoint, storePoint, incidentPt]
      : [mechPoint, incidentPt];

  const hasValidRouteLegs =
    rawOrder.route_legs &&
    typeof rawOrder.route_legs === 'object' &&
    Array.isArray(rawOrder.route_legs.leg1Coords) &&
    rawOrder.route_legs.leg1Coords.length >= 2;

  const builtRouteLegs = hasValidRouteLegs
    ? rawOrder.route_legs
    : storePoint
    ? {
        type: 'multi-stop',
        leg1Coords: [mechPoint, storePoint],
        leg2Coords: [storePoint, incidentPt],
        mechanicPoint: mechPoint,
        storePoint,
        incidentPoint: incidentPt,
      }
    : {
        type: 'direct',
        leg1Coords: builtRoute,
        leg2Coords: [],
        mechanicPoint: mechPoint,
        storePoint: null,
        incidentPoint: incidentPt,
      };

  return {
    ...rawOrder,
    order_id: Number(rawOrder.order_id || rawOrder.id || Date.now()),
    user_id: Number(rawOrder.user_id || 1),
    customer_name: rawOrder.customer_name || 'Pelanggan TitikKunci',
    customer_phone: rawOrder.customer_phone || '',
    mechanic_id: Number(rawOrder.mechanic_id || mech.id),
    mechanic_name: rawOrder.mechanic_name || mech.name,
    mechanic_phone: rawOrder.mechanic_phone || mech.phone,
    store_id: store ? Number(store.id) : null,
    store_name: rawOrder.store_name || (store ? store.name : null),
    store_address: rawOrder.store_address || (store ? store.address : null),
    incident_lat: lat,
    incident_lng: lng,
    incident_location: { lat, lng },
    issue_type: rawOrder.issue_type || 'Ban Bocor',
    notes: rawOrder.notes || '',
    total_cost: Number(rawOrder.total_cost || 0),
    total_km: rawOrder.total_km !== undefined ? Number(rawOrder.total_km) : null,
    eta_minutes:
      rawOrder.eta_minutes !== undefined ? Number(rawOrder.eta_minutes) : null,
    traffic_label: rawOrder.traffic_label || null,
    is_road_snapped: Boolean(rawOrder.is_road_snapped),
    zone_name: rawOrder.zone_name || null,
    // TitikKunci Pass ikut dibawa di snapshot order agar langsung tampil di panel mitra/admin.
    pass_active: Boolean(rawOrder.pass_active),
    pass_savings: Number(rawOrder.pass_savings || 0),
    base_rate_applied:
      rawOrder.base_rate_applied !== undefined && rawOrder.base_rate_applied !== null
        ? Number(rawOrder.base_rate_applied)
        : null,
    route_revision: Number(rawOrder.route_revision || 0),
    waypoint_source: rawOrder.waypoint_source || 'customer',
    waypoint_label: rawOrder.waypoint_label || null,
    order_status: rawOrder.order_status || 'PENDING',
    route_line: builtRoute,
    route_legs: builtRouteLegs,
    created_at: rawOrder.created_at || new Date().toISOString(),
    updated_at: rawOrder.updated_at || new Date().toISOString(),
  };
}

function readLocalOrders() {
  try {
    const raw = localStorage.getItem(STORAGE_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(enrichOrderRecord);
      }
    }
  } catch (e) {
    // ignore
  }
  return [];
}

function writeLocalOrders(list) {
  localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(list));
  emitLocalSyncSignal(STORAGE_ORDERS_KEY);
}

// ============================================================================
// AUTHENTICATION ENDPOINTS
// ============================================================================
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

// ============================================================================
// GEOSPATIAL GIS ENDPOINTS (Sinkron Backend + Local Store)
// ============================================================================
export const mapAPI = {
  getInitialData: async () => {
    const localMechs = readLocalMechanics();
    const localStores = readLocalStores();

    try {
      const res = await api.get('/map/initial-data');
      if (res.data?.success && res.data.data) {
        const backendMechs = res.data.data.mechanics || [];
        const mergedMechs =
          backendMechs.length > 0
            ? mergeEntitiesWithDefaults(
                backendMechs.map((bm) => {
                  const localMatch = localMechs.find(
                    (lm) => Number(lm.id) === Number(bm.id)
                  );
                  return localMatch
                    ? {
                        ...bm,
                        status: localMatch.status,
                        partner_plan:
                          localMatch.partner_plan || bm.partner_plan || 'reguler',
                      }
                    : bm;
                }),
                DEFAULT_MECHANICS,
                true
              )
            : localMechs;

        const backendStores = (res.data.data.stores || []).map((bs) => {
          const meta = DEFAULT_STORES.find((d) => Number(d.id) === Number(bs.id));
          const localMatch = localStores.find(
            (ls) => Number(ls.id) === Number(bs.id)
          );
          const hasBackendStatus =
            bs.is_open === true ||
            bs.is_open === false ||
            bs.is_open === 1 ||
            bs.is_open === 0;
          return {
            ...bs,
            is_open: hasBackendStatus
              ? Boolean(bs.is_open)
              : (localMatch?.is_open ?? meta?.is_open ?? true),
            jam_operasional:
              bs.jam_operasional ||
              localMatch?.jam_operasional ||
              meta?.jam_operasional ||
              '08:00 - 20:00 WIB',
            partner_plan:
              localMatch?.partner_plan || bs.partner_plan || meta?.partner_plan || 'reguler',
          };
        });
        const mergedStores =
          backendStores.length > 0
            ? mergeEntitiesWithDefaults(backendStores, DEFAULT_STORES, false, true)
            : localStores;

        localStorage.setItem(STORAGE_MECHANICS_KEY, JSON.stringify(mergedMechs));
        localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(mergedStores));

        return {
          data: {
            success: true,
            data: {
              mechanics: mergedMechs,
              stores: mergedStores,
              zones: res.data.data.zones || [],
            },
          },
        };
      }
    } catch (err) {
      // Fallback ke data lokal terpusat
    }

    return {
      data: {
        success: true,
        data: {
          mechanics: localMechs,
          stores: localStores,
          zones: [],
        },
      },
    };
  },

  getNearestMechanics: (coords) =>
    api.post('/emergency/nearest-mechanics', coords),
  checkGeofence: (data) => api.post('/emergency/check-geofence', data),

  updateMechanicStatus: async (id, status) => {
    const targetId = Number(id);
    const updatedList = readLocalMechanics().map((m) =>
      Number(m.id) === targetId ? { ...m, status } : m
    );
    writeLocalMechanics(updatedList);

    try {
      await api.patch(`/mechanics/${targetId}/status`, { status });
    } catch (err) {
      // Tetap sukses menggunakan shared local store
    }

    return {
      data: {
        success: true,
        mechanic_id: targetId,
        status,
      },
    };
  },

  updateStoreStatus: async (id, isOpen) => {
    const targetId = Number(id);
    const nextIsOpen = Boolean(isOpen);
    const updatedList = readLocalStores().map((s) =>
      Number(s.id) === targetId ? { ...s, is_open: nextIsOpen } : s
    );
    writeLocalStores(updatedList);

    try {
      await api.patch(`/stores/${targetId}/status`, { is_open: nextIsOpen });
    } catch (err) {
      // Backend offline / role bukan admin — status tetap tersimpan lokal
    }

    return {
      data: {
        success: true,
        store_id: targetId,
        is_open: nextIsOpen,
      },
    };
  },

  /**
   * Paket kemitraan B2B (demo-first). Tidak mengubah backend/schema MySQL.
   * Status PRO disimpan di shared storage dan langsung disiarkan ke panel lain.
   */
  updatePartnerPlan: async (id, plan, kind = 'mechanic') => {
    const targetId = Number(id);
    const nextPlan = plan === 'pro' ? 'pro' : 'reguler';
    const isStore = kind === 'store';
    const list = isStore ? readLocalStores() : readLocalMechanics();
    const target = list.find((item) => Number(item.id) === targetId);
    if (!target) {
      return { data: { success: false, message: 'Mitra tidak ditemukan.' } };
    }

    const updatedList = list.map((item) =>
      Number(item.id) === targetId ? { ...item, partner_plan: nextPlan } : item
    );
    if (isStore) writeLocalStores(updatedList);
    else writeLocalMechanics(updatedList);

    // Best-effort: backend lama tidak memiliki endpoint ini, jadi ditelan saja.
    try {
      await api.patch(
        `/${isStore ? 'stores' : 'mechanics'}/${targetId}/partner-plan`,
        { partner_plan: nextPlan }
      );
    } catch (err) {
      // Paket tetap aktif sebagai simulasi lokal.
    }

    return {
      data: {
        success: true,
        id: targetId,
        kind: isStore ? 'store' : 'mechanic',
        partner_plan: nextPlan,
      },
    };
  },
};

// ============================================================================
// EMERGENCY ORDERS ENDPOINTS (Sinkron Backend + Local Store)
// ============================================================================
export const orderAPI = {
  createOrder: async (orderData) => {
    let activeUser = null;
    try {
      activeUser = JSON.parse(localStorage.getItem('titikkunci_user') || 'null');
    } catch (e) {
      activeUser = null;
    }

    let backendOrder = null;
    try {
      const res = await api.post('/orders', orderData);
      if (res.data?.success && res.data.order) {
        backendOrder = res.data.order;
      }
    } catch (err) {
      // Backend offline / gagal insert -> gunakan fallback ID lokal
    }

    const generatedId =
      backendOrder?.order_id ||
      backendOrder?.id ||
      Math.floor(1000 + Math.random() * 9000);

    const preservedRouteLine =
      Array.isArray(orderData.route_line) && orderData.route_line.length >= 2
        ? orderData.route_line
        : backendOrder?.route_line;

    const preservedRouteLegs = orderData.route_legs || backendOrder?.route_legs;

    const completeOrder = enrichOrderRecord({
      ...(backendOrder || {}),
      ...orderData,
      order_id: generatedId,
      customer_name:
        orderData.customer_name ||
        backendOrder?.customer_name ||
        activeUser?.full_name ||
        'Pelanggan TitikKunci',
      customer_phone:
        orderData.customer_phone ||
        backendOrder?.customer_phone ||
        activeUser?.phone_number ||
        '',
      order_status: backendOrder?.order_status || 'PENDING',
      pass_active: Boolean(
        orderData.pass_active ?? backendOrder?.pass_active ?? false
      ),
      pass_savings: Number(
        orderData.pass_savings ?? backendOrder?.pass_savings ?? 0
      ),
      base_rate_applied:
        orderData.base_rate_applied ?? backendOrder?.base_rate_applied ?? null,
      route_line: preservedRouteLine,
      route_legs: preservedRouteLegs,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const existingOrders = readLocalOrders().filter(
      (o) => Number(o.order_id) !== Number(completeOrder.order_id)
    );
    writeLocalOrders([completeOrder, ...existingOrders]);

    return {
      data: {
        success: true,
        order: completeOrder,
      },
    };
  },

  getAllOrders: async () => {
    const localOrders = readLocalOrders();
    const localMap = new Map(
      localOrders.map((o) => [Number(o.order_id), o])
    );

    try {
      const res = await api.get('/orders');
      if (
        res.data?.success &&
        Array.isArray(res.data.orders) &&
        res.data.orders.length > 0
      ) {
        const enrichedBackend = res.data.orders.map((bo) => {
          const existingLocal = localMap.get(Number(bo.order_id || bo.id));
          const backendRevision = Number(bo.route_revision || 0);
          const localRevision = Number(existingLocal?.route_revision || 0);
          // Backend adalah source of truth. Snapshot lokal hanya dipakai bila
          // revisinya lebih baru (mis. waypoint diubah saat backend offline).
          const localIsNewer = localRevision > backendRevision;
          const routeSource = localIsNewer ? existingLocal : bo;

          return enrichOrderRecord({
            ...(existingLocal || {}),
            ...bo,
            route_line:
              Array.isArray(routeSource?.route_line) && routeSource.route_line.length >= 2
                ? routeSource.route_line
                : existingLocal?.route_line,
            route_legs: routeSource?.route_legs || bo.route_legs || existingLocal?.route_legs,
            total_km:
              routeSource?.total_km !== undefined && routeSource?.total_km !== null
                ? routeSource.total_km
                : bo.total_km ?? existingLocal?.total_km,
            eta_minutes:
              routeSource?.eta_minutes !== undefined && routeSource?.eta_minutes !== null
                ? routeSource.eta_minutes
                : bo.eta_minutes ?? existingLocal?.eta_minutes,
            store_id:
              routeSource?.store_id !== undefined && routeSource?.store_id !== null
                ? Number(routeSource.store_id)
                : null,
            store_name: routeSource?.store_name || null,
            total_cost:
              routeSource?.total_cost !== undefined && routeSource?.total_cost !== null
                ? routeSource.total_cost
                : bo.total_cost ?? existingLocal?.total_cost,
            zone_name: bo.zone_name || existingLocal?.zone_name || null,
            route_revision: Math.max(backendRevision, localRevision),
            waypoint_source:
              (localIsNewer ? existingLocal?.waypoint_source : bo.waypoint_source) ||
              existingLocal?.waypoint_source ||
              'customer',
            traffic_label: bo.traffic_label || existingLocal?.traffic_label,
            is_road_snapped: bo.is_road_snapped || existingLocal?.is_road_snapped,
            pass_active: bo.pass_active ?? existingLocal?.pass_active ?? false,
            pass_savings: Number(
              bo.pass_savings ?? existingLocal?.pass_savings ?? 0
            ),
            base_rate_applied:
              bo.base_rate_applied ?? existingLocal?.base_rate_applied ?? null,
            updated_at: bo.updated_at || existingLocal?.updated_at,
          });
        });

        const backendIds = new Set(
          enrichedBackend.map((o) => Number(o.order_id))
        );
        const localOnly = localOrders.filter(
          (o) => !backendIds.has(Number(o.order_id))
        );
        const merged = [...localOnly, ...enrichedBackend].sort(
          (a, b) => new Date(b.created_at) - new Date(a.created_at)
        );
        writeLocalOrders(merged);
        return {
          data: {
            success: true,
            orders: merged,
          },
        };
      }
    } catch (err) {
      // Fallback ke daftar pesanan lokal terpusat
    }

    return {
      data: {
        success: true,
        orders: localOrders,
      },
    };
  },

  getOrderById: async (id) => {
    const targetId = Number(id);
    let backendError = null;
    try {
      const res = await api.get(`/orders/${targetId}`);
      if (res.data?.success && res.data.order) {
        return {
          data: { success: true, order: enrichOrderRecord(res.data.order) },
        };
      }
    } catch (err) {
      backendError = err;
    }

    const localMatch = readLocalOrders().find(
      (o) => Number(o.order_id) === targetId
    );
    if (localMatch) {
      return { data: { success: true, order: localMatch } };
    }
    if (backendError) throw backendError;
    return { data: { success: false, order: null } };
  },

  updateOrderStatus: async (id, status) => {
    const targetId = Number(id);
    const currentOrders = readLocalOrders();
    let targetOrder = null;

    const updatedOrders = currentOrders.map((o) => {
      if (Number(o.order_id) === targetId) {
        targetOrder = {
          ...o,
          order_status: status,
          updated_at: new Date().toISOString(),
        };
        return targetOrder;
      }
      return o;
    });

    writeLocalOrders(updatedOrders);

    if (targetOrder?.mechanic_id) {
      const nextMechStatus =
        status === 'PROSES'
          ? 'SIBUK'
          : status === 'SELESAI' || status === 'BATAL'
          ? 'SIAGA'
          : null;

      if (nextMechStatus) {
        const updatedMechs = readLocalMechanics().map((m) =>
          Number(m.id) === Number(targetOrder.mechanic_id)
            ? { ...m, status: nextMechStatus }
            : m
        );
        writeLocalMechanics(updatedMechs);
      }
    }

    try {
      await api.patch(`/orders/${targetId}/status`, { status });
    } catch (err) {
      // Tetap sukses menggunakan shared local store
    }

    return {
      data: {
        success: true,
        order_id: targetId,
        order_status: status,
      },
    };
  },

  /**
   * Ubah titik singgah toko oleh montir.
   * store_id = null -> stok posko, rute langsung; sebaliknya rute multi-stop.
   */
  updateWaypoint: async (id, payload = {}) => {
    const targetId = Number(id);
    const usePoskoStock =
      payload.store_id === null ||
      payload.store_id === undefined ||
      payload.store_id === '';
    const cleanStoreId = usePoskoStock ? null : Number(payload.store_id);
    if (!usePoskoStock && !Number.isFinite(cleanStoreId)) {
      return { data: { success: false, message: 'ID toko tidak valid.' } };
    }

    let backendOrder = null;
    try {
      // OSRM server-side bisa memakan waktu hingga ~4 detik per segmen
      const res = await api.patch(
        `/orders/${targetId}/waypoint`,
        {
          store_id: cleanStoreId,
          store_name: cleanStoreId ? payload.store_name || null : null,
          store_address: cleanStoreId ? payload.store_address || null : null,
        },
        { timeout: 8000 }
      );
      if (res.data?.success && res.data.order) backendOrder = res.data.order;
    } catch (err) {
      // Backend offline / otorisasi ditolak -> hitung ulang secara lokal
    }

    const target = readLocalOrders().find(
      (o) => Number(o.order_id) === targetId
    );
    let routeSnapshot = {};

    if (backendOrder) {
      if (Array.isArray(backendOrder.route_line)) {
        routeSnapshot.route_line = backendOrder.route_line;
      }
      if (backendOrder.route_legs) routeSnapshot.route_legs = backendOrder.route_legs;
      if (backendOrder.total_km !== undefined) routeSnapshot.total_km = backendOrder.total_km;
      if (backendOrder.eta_minutes !== undefined) {
        routeSnapshot.eta_minutes = backendOrder.eta_minutes;
      }
      if (backendOrder.total_cost !== undefined) {
        routeSnapshot.total_cost = applyPassToCost(backendOrder.total_cost, target);
      }
      if (backendOrder.zone_name) routeSnapshot.zone_name = backendOrder.zone_name;
      if (backendOrder.traffic_label) {
        routeSnapshot.traffic_label = backendOrder.traffic_label;
      }
      if (backendOrder.is_road_snapped !== undefined) {
        routeSnapshot.is_road_snapped = backendOrder.is_road_snapped;
      }
    } else if (target) {
      const mechanicPool = readLocalMechanics();
      const mechanic = mechanicPool.find(
        (m) => Number(m.id) === Number(target.mechanic_id)
      ) || mechanicPool[0];
      const store = cleanStoreId
        ? readLocalStores().find((s) => Number(s.id) === cleanStoreId)
        : null;

      try {
        const optimal = await findOptimalDispatchRoute({
          mechanics: mechanic ? [mechanic] : [],
          incidentPoint: {
            lat: Number(target.incident_lat),
            lng: Number(target.incident_lng),
          },
          selectedStore: store,
        });
        if (optimal) {
          const zone =
            LOCAL_ZONE_RATES.find((z) =>
              String(target.zone_name || '').includes(z.key)
            ) || LOCAL_ZONE_RATES[LOCAL_ZONE_RATES.length - 1];
          const distanceCost = Math.round(Number(optimal.totalKm) * zone.rate_per_km);

          routeSnapshot = {
            route_line: optimal.routeLine,
            route_legs: optimal.routeLegs,
            total_km: optimal.totalKm,
            eta_minutes: optimal.etaMinutes,
            total_cost: applyPassToCost(
              zone.base_rate + distanceCost + (LOCAL_ISSUE_FEES[target.issue_type] || 0),
              target
            ),
            traffic_label: optimal.trafficLabel,
            is_road_snapped: optimal.isRoadSnapped,
          };
        }
      } catch (err) {
        // Pertahankan rute lama bila OSRM dan fallback lokal sama-sama gagal
      }
    }

    // Saat backend merespons, revisinya yang dipakai agar snapshot lokal tidak
    // terus menganggap dirinya lebih baru dari data server. Pengecualian: order
    // dengan TitikKunci Pass perlu revisi lokal lebih baru agar diskon tetap menang.
    const passActive = Boolean(target?.pass_active);
    const nextRevision = passActive
      ? Math.max(
          Number(backendOrder?.route_revision || 0),
          Number(target?.route_revision || 0)
        ) + 1
      : backendOrder
      ? Number(backendOrder.route_revision || 0)
      : Math.max(Number(target?.route_revision || 0) + 1, 1);

    const updatedOrders = readLocalOrders().map((order) => {
      if (Number(order.order_id) !== targetId) return order;
      return enrichOrderRecord({
        ...order,
        ...routeSnapshot,
        store_id: cleanStoreId,
        store_name: cleanStoreId ? payload.store_name || null : null,
        store_address: cleanStoreId ? payload.store_address || null : null,
        route_revision: nextRevision,
        waypoint_source: passActive ? 'local' : backendOrder ? 'mechanic' : 'local',
        updated_at: new Date().toISOString(),
      });
    });

    writeLocalOrders(updatedOrders);
    const updated = updatedOrders.find(
      (o) => Number(o.order_id) === targetId
    ) || null;

    return { data: { success: true, order: updated } };
  },
};

export default api;