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
    lat: -2.064500,
    lng: 106.074100,
  },
  {
    id: 2,
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    zone: 'Zona 2 - Koridor Utara (Selindung - Gabek)',
    phone: '0813-6890-4412',
    status: 'SIAGA',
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
      lat: Number(defItem.lat),
      lng: Number(defItem.lng),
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
                  return localMatch ? { ...bm, status: localMatch.status } : bm;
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
          return enrichOrderRecord({
            ...bo,
            route_line:
              existingLocal?.route_line?.length > 2
                ? existingLocal.route_line
                : bo.route_line,
            route_legs: existingLocal?.route_legs || bo.route_legs,
            total_km: existingLocal?.total_km ?? bo.total_km,
            eta_minutes: existingLocal?.eta_minutes ?? bo.eta_minutes,
            traffic_label: existingLocal?.traffic_label || bo.traffic_label,
            is_road_snapped:
              existingLocal?.is_road_snapped || bo.is_road_snapped,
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
        localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(merged));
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
    const localMatch = readLocalOrders().find(
      (o) => Number(o.order_id) === targetId
    );
    if (localMatch) {
      return { data: { success: true, order: localMatch } };
    }
    return api.get(`/orders/${targetId}`);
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
};

export default api;