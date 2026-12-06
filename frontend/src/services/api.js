import axios from 'axios';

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
const STORAGE_MECHANICS_KEY = 'titikkunci_shared_mechanics_v1';
const STORAGE_STORES_KEY = 'titikkunci_shared_stores_v1';
const STORAGE_PLANS_KEY = 'titikkunci_partner_plans_v1';
const LOCAL_SYNC_EVENT = 'titikkunci:shared-sync';
const LEGACY_ORDERS_KEY = 'titikkunci_shared_orders_v1';
const DEFAULT_WATCHED_KEYS = [
  STORAGE_MECHANICS_KEY,
  STORAGE_STORES_KEY,
  STORAGE_PLANS_KEY,
];

// Bersihkan sisa snapshot order lama. Order kini hanya hidup di MySQL.
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem(LEGACY_ORDERS_KEY);
  } catch (e) {
    // localStorage bisa tidak tersedia pada mode privat.
  }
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

  const requestedKeys = Array.isArray(options.watchedKeys)
    ? options.watchedKeys
    : DEFAULT_WATCHED_KEYS;
  const watchedKeys = new Set(requestedKeys);

  const handleCrossTabStorage = (event) => {
    if (!event.key || watchedKeys.has(event.key)) {
      onSync({ source: 'cross-tab', key: event.key || 'all' });
    }
  };

  const handleSameTabSync = (event) => {
    const changedKey = event.detail?.key || 'all';
    if (changedKey === 'all' || watchedKeys.has(changedKey)) {
      onSync({ source: 'same-tab', key: changedKey });
    }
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

// ---------------------------------------------------------------------------
// PARTNER PLAN STORAGE (terpisah dari direktori mitra)
// Key ini menyimpan paket B2B tanpa mencampur data akun/identitas simulasi.
// ---------------------------------------------------------------------------
function partnerPlanKey(kind, id) {
  return `${kind === 'store' ? 'store' : 'mechanic'}:${Number(id)}`;
}

export function readPartnerPlans() {
  try {
    const raw = localStorage.getItem(STORAGE_PLANS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writePartnerPlans(plans) {
  localStorage.setItem(STORAGE_PLANS_KEY, JSON.stringify(plans || {}));
}

export function getPartnerPlan(kind, id) {
  const plans = readPartnerPlans();
  const value = plans[partnerPlanKey(kind, id)];
  return value === 'pro' ? 'pro' : 'reguler';
}

export function emitSync(key = 'all') {
  emitLocalSyncSignal(key);
}

function withPartnerPlan(entity, kind) {
  if (!entity) return entity;
  return { ...entity, partner_plan: getPartnerPlan(kind, entity.id) };
}

// Koordinat tidak valid tetap null (bukan 0) agar tidak muncul marker di laut.
function toCoord(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeMechanicEntity(entity) {
  if (!entity) return null;
  const id = Number(entity.id ?? entity.mechanic_id);
  if (!Number.isFinite(id)) return null;
  return withPartnerPlan(
    {
      ...entity,
      id,
      name: entity.name ?? entity.full_name ?? 'Pos Montir',
      phone: entity.phone ?? entity.phone_number ?? '',
      status: entity.status ?? entity.status_active ?? 'SIAGA',
      lat: toCoord(entity.lat),
      lng: toCoord(entity.lng),
    },
    'mechanic'
  );
}

function normalizeStoreEntity(entity) {
  if (!entity) return null;
  const id = Number(entity.id ?? entity.store_id);
  if (!Number.isFinite(id)) return null;
  const rawIsOpen = entity.is_open;
  return withPartnerPlan(
    {
      ...entity,
      id,
      name: entity.name ?? entity.store_name ?? 'Toko Sparepart',
      address: entity.address ?? '',
      is_open:
        rawIsOpen === undefined || rawIsOpen === null
          ? true
          : rawIsOpen === true || rawIsOpen === 1 || rawIsOpen === '1',
      jam_operasional: entity.jam_operasional || '08:00 - 20:00 WIB',
      lat: toCoord(entity.lat),
      lng: toCoord(entity.lng),
    },
    'store'
  );
}

// Cache direktori nyata dari backend (bukan seed akun simulasi).
function readCachedList(storageKey, normalizer) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizer).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

function readLocalMechanics() {
  return readCachedList(STORAGE_MECHANICS_KEY, normalizeMechanicEntity);
}

function writeLocalMechanics(list) {
  localStorage.setItem(STORAGE_MECHANICS_KEY, JSON.stringify(list));
  emitLocalSyncSignal(STORAGE_MECHANICS_KEY);
}

function readLocalStores() {
  return readCachedList(STORAGE_STORES_KEY, normalizeStoreEntity);
}

function writeLocalStores(list) {
  localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(list));
  emitLocalSyncSignal(STORAGE_STORES_KEY);
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toBooleanFlag(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function normalizeRouteLine(rawRouteLine) {
  if (!Array.isArray(rawRouteLine) || rawRouteLine.length < 2) return [];
  const points = rawRouteLine.map((point) => {
    if (Array.isArray(point)) {
      return [toNumberOrNull(point[0]), toNumberOrNull(point[1])];
    }
    return [toNumberOrNull(point?.lat), toNumberOrNull(point?.lng)];
  });
  return points.every(([lat, lng]) => lat !== null && lng !== null) ? points : [];
}

// Order murni dari backend. Tidak ada pembacaan/penggabungan localStorage,
// tidak ada ID acak, dan tidak ada rute yang dikarang dari cache direktori.
function normalizeOrderRecord(rawOrder) {
  if (!rawOrder) return null;

  const lat = toCoord(rawOrder.incident_location?.lat ?? rawOrder.incident_lat);
  const lng = toCoord(rawOrder.incident_location?.lng ?? rawOrder.incident_lng);
  const hasIncidentPoint = lat !== null && lng !== null;
  const createdAt = rawOrder.created_at || new Date().toISOString();
  const routeLegs =
    rawOrder.route_legs && typeof rawOrder.route_legs === 'object'
      ? rawOrder.route_legs
      : null;

  return {
    ...rawOrder,
    order_id: Number(rawOrder.order_id ?? rawOrder.id ?? 0),
    user_id: Number(rawOrder.user_id ?? 0),
    customer_name: rawOrder.customer_name || 'Pelanggan TitikKunci',
    customer_phone: rawOrder.customer_phone || '',
    mechanic_id: Number(rawOrder.mechanic_id ?? 0),
    mechanic_name: rawOrder.mechanic_name || 'Montir TitikKunci',
    mechanic_phone: rawOrder.mechanic_phone || '',
    store_id: toNumberOrNull(rawOrder.store_id),
    store_name: rawOrder.store_name || null,
    store_address: rawOrder.store_address || null,
    incident_lat: lat,
    incident_lng: lng,
    incident_location: hasIncidentPoint ? { lat, lng } : null,
    issue_type: rawOrder.issue_type || 'Lainnya',
    notes: rawOrder.notes || '',
    total_cost: toNumberOrNull(rawOrder.total_cost) ?? 0,
    total_km: toNumberOrNull(rawOrder.total_km),
    eta_minutes: toNumberOrNull(rawOrder.eta_minutes),
    traffic_label: rawOrder.traffic_label || null,
    is_road_snapped: toBooleanFlag(rawOrder.is_road_snapped),
    zone_name: rawOrder.zone_name || null,
    pass_active: toBooleanFlag(rawOrder.pass_active),
    pass_savings: toNumberOrNull(rawOrder.pass_savings) ?? 0,
    base_rate_applied: toNumberOrNull(rawOrder.base_rate_applied),
    route_revision: toNumberOrNull(rawOrder.route_revision) ?? 0,
    waypoint_source: rawOrder.waypoint_source || 'customer',
    waypoint_label: rawOrder.waypoint_label || null,
    order_status: rawOrder.order_status || 'PENDING',
    route_line: normalizeRouteLine(rawOrder.route_line),
    route_legs: routeLegs,
    created_at: createdAt,
    updated_at: rawOrder.updated_at || createdAt,
  };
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
  /**
   * Ambil direktori mitra langsung dari backend (satu sumber data).
   * Mendukung AbortController + timeout 8 detik dari PartnerDirectoryContext.
   */
  getInitialData: async (options = {}) => {
    const res = await api.get('/map/initial-data', {
      timeout: options.timeoutMs || 8000,
      signal: options.signal,
    });

    if (!res.data?.success || !res.data?.data) {
      throw new Error(res.data?.message || 'Respons direktori mitra tidak valid.');
    }

    const raw = res.data.data || {};
    const mechanics = (Array.isArray(raw.mechanics) ? raw.mechanics : [])
      .map(normalizeMechanicEntity)
      .filter(Boolean);
    const stores = (Array.isArray(raw.stores) ? raw.stores : [])
      .map(normalizeStoreEntity)
      .filter(Boolean);
    const zones = Array.isArray(raw.zones) ? raw.zones : [];

    // Cache direktori nyata untuk kebutuhan enrichment rute/offline.
    // Sengaja memakai setItem langsung (bukan emit) agar tidak memicu loop sinkron.
    try {
      localStorage.setItem(STORAGE_MECHANICS_KEY, JSON.stringify(mechanics));
      localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(stores));
    } catch (e) {
      // localStorage bisa tidak tersedia pada mode privat.
    }

    return {
      data: {
        success: true,
        data: {
          mechanics,
          stores,
          zones,
          meta: raw.meta || res.data.meta || null,
        },
      },
    };
  },

  getNearestMechanics: (coords) =>
    api.post('/emergency/nearest-mechanics', coords),
  checkGeofence: (data) => api.post('/emergency/check-geofence', data),

  updateMechanicStatus: async (id, status) => {
    const targetId = Number(id);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID posko tidak valid.');
    }

    // Mutasi hanya dianggap sukses bila backend benar-benar menerima.
    const res = await api.patch(`/mechanics/${targetId}/status`, { status });
    if (!res.data?.success) {
      throw new Error(res.data?.message || 'Gagal memperbarui status posko.');
    }

    const updatedList = readLocalMechanics().map((m) =>
      Number(m.id) === targetId ? { ...m, status } : m
    );
    writeLocalMechanics(updatedList);

    return res;
  },

  updateStoreStatus: async (id, isOpen) => {
    const targetId = Number(id);
    const nextIsOpen = Boolean(isOpen);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID toko tidak valid.');
    }

    const res = await api.patch(`/stores/${targetId}/status`, {
      is_open: nextIsOpen,
    });
    if (!res.data?.success) {
      throw new Error(res.data?.message || 'Gagal memperbarui status toko.');
    }

    const updatedList = readLocalStores().map((s) =>
      Number(s.id) === targetId ? { ...s, is_open: nextIsOpen } : s
    );
    writeLocalStores(updatedList);

    return res;
  },

  /**
   * Paket kemitraan B2B disimpan di key terpisah `titikkunci_partner_plans_v1`.
   * Tidak ada fallback sukses palsu: operasi lokal ini selalu atomik dan
   * menyiarkan emitSync agar panel lain langsung memuat ulang direktori.
   */
  updatePartnerPlan: async (id, plan, kind = 'mechanic') => {
    const targetId = Number(id);
    const nextPlan = plan === 'pro' ? 'pro' : 'reguler';
    const isStore = kind === 'store';
    if (!Number.isFinite(targetId)) {
      return { data: { success: false, message: 'ID mitra tidak valid.' } };
    }

    const plans = readPartnerPlans();
    plans[partnerPlanKey(kind, targetId)] = nextPlan;
    writePartnerPlans(plans);
    emitLocalSyncSignal(STORAGE_PLANS_KEY);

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
// EMERGENCY ORDERS ENDPOINTS (Full MySQL - tanpa localStorage)
// ============================================================================
export const orderAPI = {
  createOrder: async (orderData) => {
    const res = await api.post('/orders', orderData);
    if (!res.data?.success || !res.data.order) {
      throw new Error(res.data?.message || 'Gagal membuat pesanan darurat.');
    }
    return {
      data: {
        success: true,
        order: normalizeOrderRecord(res.data.order),
      },
    };
  },

  getAllOrders: async (options = {}) => {
    const res = await api.get('/orders', {
      timeout: options.timeoutMs || 8000,
      signal: options.signal,
    });
    if (!res.data?.success || !Array.isArray(res.data.orders)) {
      throw new Error(res.data?.message || 'Respons daftar pesanan tidak valid.');
    }
    return {
      data: {
        success: true,
        orders: res.data.orders.map(normalizeOrderRecord).filter(Boolean),
      },
    };
  },

  getOrderById: async (id) => {
    const targetId = Number(id);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID pesanan tidak valid.');
    }
    const res = await api.get(`/orders/${targetId}`);
    if (!res.data?.success || !res.data.order) {
      throw new Error(res.data?.message || 'Pesanan tidak ditemukan.');
    }
    return {
      data: { success: true, order: normalizeOrderRecord(res.data.order) },
    };
  },

  updateOrderStatus: async (id, status) => {
    const targetId = Number(id);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID pesanan tidak valid.');
    }
    const res = await api.patch(`/orders/${targetId}/status`, { status });
    if (!res.data?.success) {
      throw new Error(res.data?.message || 'Gagal memperbarui status pesanan.');
    }
    return res;
  },

  /**
   * Ubah titik singgah toko oleh montir.
   * store_id = null -> stok posko, rute langsung; sebaliknya rute multi-stop.
   */
  updateWaypoint: async (id, payload = {}) => {
    const targetId = Number(id);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID pesanan tidak valid.');
    }

    const usePoskoStock =
      payload.store_id === null ||
      payload.store_id === undefined ||
      payload.store_id === '';
    const cleanStoreId = usePoskoStock ? null : Number(payload.store_id);
    if (!usePoskoStock && !Number.isFinite(cleanStoreId)) {
      throw new Error('ID toko tidak valid.');
    }

    // OSRM server-side bisa memakan waktu hingga ~4 detik per segmen.
    const res = await api.patch(
      `/orders/${targetId}/waypoint`,
      {
        store_id: cleanStoreId,
        store_name: cleanStoreId ? payload.store_name || null : null,
        store_address: cleanStoreId ? payload.store_address || null : null,
      },
      { timeout: 12000 }
    );

    if (!res.data?.success || !res.data.order) {
      throw new Error(res.data?.message || 'Gagal memperbarui waypoint pesanan.');
    }

    return {
      data: {
        success: true,
        message: res.data.message,
        order: normalizeOrderRecord(res.data.order),
      },
    };
  },
};

export default api;