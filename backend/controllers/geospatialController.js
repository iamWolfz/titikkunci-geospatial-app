// ============================================================================
// TITIKKUNCI GEOSPATIAL CONTROLLER (ES MODULE - EXPRESS + MYSQL / FALLBACK)
// Sinkronisasi 4 Zona Spasial, 6 Bengkel Motor, & 4 Toko Sparepart Motor
// ============================================================================

let cachedDb = undefined;

async function getDb() {
  if (cachedDb !== undefined) return cachedDb;
  for (const candidatePath of ['../config/db.js', '../config/database.js', '../db.js']) {
    try {
      const mod = await import(candidatePath);
      cachedDb = mod.default || mod.pool || mod.db || mod;
      if (cachedDb) return cachedDb;
    } catch (err) {
      // Lanjut ke kandidat path berikutnya
    }
  }
  cachedDb = null;
  return null;
}

// Helper untuk membangun string WKT POLYGON tertutup dari array [lat, lng]
function buildClosedWktPolygon(coords) {
  if (!Array.isArray(coords) || coords.length < 3) return '';
  const ring = [...coords];
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  // Standar WKT Spasial memakai urutan (longitude latitude)
  const wktPairs = ring.map(([lat, lng]) => `${lng} ${lat}`).join(', ');
  return `POLYGON((${wktPairs}))`;
}

// Master 4 Zona Geofence dengan titik simpul perbatasan bersama (tanpa celah)
export const MASTER_ZONES = [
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
].map((z) => ({
  ...z,
  boundary_wkt: buildClosedWktPolygon(z.coords),
}));

// Master 6 Pos Bengkel Motor Roda Dua
const MASTER_MECHANICS = [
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

// Master 4 Toko Sparepart Motor Rekanan
const MASTER_STORES = [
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

// State in-memory untuk sinkronisasi cepat saat MySQL tidak aktif
let memoryMechanics = MASTER_MECHANICS.map((m) => ({ ...m }));
let memoryStores = MASTER_STORES.map((s) => ({ ...s }));

function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function isPointInsidePolygon(point, polygon) {
  const x = Number(point.lat);
  const y = Number(point.lng);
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

async function safeDbQuery(sql, params = []) {
  const db = await getDb();
  if (!db) return null;
  try {
    if (typeof db.query === 'function') {
      const result = await db.query(sql, params);
      return Array.isArray(result) ? result[0] : result;
    }
    if (typeof db.execute === 'function') {
      const result = await db.execute(sql, params);
      return Array.isArray(result) ? result[0] : result;
    }
  } catch (err) {
    return null;
  }
  return null;
}

function normalizeMechanicRow(row) {
  if (!row) return null;
  return {
    ...row,
    id: row.id ?? row.mechanic_id,
    name: row.name ?? row.full_name,
    phone: row.phone ?? row.phone_number,
    status: row.status ?? row.status_active,
  };
}

function mergeMechanicsWithMaster(dbRows) {
  const dbMap = new Map(
    (Array.isArray(dbRows) ? dbRows : [])
      .map(normalizeMechanicRow)
      .filter(Boolean)
      .map((r) => [Number(r.id), r])
  );
  const memMap = new Map(memoryMechanics.map((m) => [Number(m.id), m]));

  return MASTER_MECHANICS.map((master) => {
    const dbItem = dbMap.get(Number(master.id));
    const memItem = memMap.get(Number(master.id));
    return {
      ...master,
      status: dbItem?.status || memItem?.status || master.status,
    };
  });
}

function normalizeStoreRow(row) {
  if (!row) return null;
  const rawIsOpen = row.is_open;
  return {
    ...row,
    id: row.id ?? row.store_id,
    name: row.name ?? row.store_name,
    is_open:
      rawIsOpen === undefined || rawIsOpen === null
        ? undefined
        : rawIsOpen === true || rawIsOpen === 1,
  };
}

function mergeStoresWithMaster(dbRows) {
  const memMap = new Map(memoryStores.map((s) => [Number(s.id), s]));
  const dbMap = new Map(
    (Array.isArray(dbRows) ? dbRows : [])
      .map(normalizeStoreRow)
      .filter(Boolean)
      .map((r) => [Number(r.id), r])
  );

  return MASTER_STORES.map((master) => {
    const dbItem = dbMap.get(Number(master.id));
    const memItem = memMap.get(Number(master.id));
    const statusSource = dbItem?.is_open !== undefined ? dbItem : memItem;
    return {
      ...master,
      is_open:
        statusSource?.is_open !== undefined ? statusSource.is_open : master.is_open,
      jam_operasional:
        statusSource?.jam_operasional || master.jam_operasional,
    };
  });
}

// ============================================================================
// GET /api/map/initial-data
// ============================================================================
export const getInitialMapData = async (req, res) => {
  try {
    const dbMechs = await safeDbQuery('SELECT * FROM mechanics');
    const dbStores = await safeDbQuery(
      'SELECT store_id AS id, store_name AS name, is_open, jam_operasional FROM toko_sparepart'
    );

    const mechanics = mergeMechanicsWithMaster(dbMechs);
    const stores = mergeStoresWithMaster(dbStores);
    const zones = MASTER_ZONES;

    memoryMechanics = mechanics.map((m) => ({ ...m }));
    memoryStores = stores.map((s) => ({ ...s }));

    return res.status(200).json({
      success: true,
      data: {
        mechanics,
        stores,
        zones,
      },
    });
  } catch (error) {
    console.error('Error getInitialMapData:', error);
    return res.status(200).json({
      success: true,
      data: {
        mechanics: memoryMechanics,
        stores: memoryStores,
        zones: MASTER_ZONES,
      },
    });
  }
};

// ============================================================================
// POST /api/emergency/nearest-mechanics
// ============================================================================
export const getNearestMechanics = async (req, res) => {
  try {
    const lat = Number(req.body?.lat ?? req.body?.incident_lat);
    const lng = Number(req.body?.lng ?? req.body?.incident_lng);

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat lat dan lng wajib diisi dengan angka yang valid.',
      });
    }

    const dbMechs = await safeDbQuery('SELECT * FROM mechanics');
    const allMechanics = mergeMechanicsWithMaster(dbMechs);
    const siagaPool = allMechanics.filter((m) => m.status === 'SIAGA');
    const pool = siagaPool.length > 0 ? siagaPool : allMechanics;

    const ranked = pool
      .map((m) => {
        const straightKm = calculateHaversineKm(lat, lng, Number(m.lat), Number(m.lng));
        const estimatedRoadKm = parseFloat((straightKm * 1.25).toFixed(2));
        return {
          ...m,
          distance_km: estimatedRoadKm,
          eta_minutes: Math.max(3, Math.round(estimatedRoadKm * 2.5)),
        };
      })
      .sort((a, b) => a.distance_km - b.distance_km);

    return res.status(200).json({
      success: true,
      data: {
        nearest: ranked[0] || null,
        mechanics: ranked,
      },
    });
  } catch (error) {
    console.error('Error getNearestMechanics:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghitung posko montir terdekat.',
    });
  }
};

// ============================================================================
// POST /api/emergency/check-geofence
// ============================================================================
export const checkGeofence = async (req, res) => {
  try {
    const lat = Number(req.body?.lat ?? req.body?.incident_lat);
    const lng = Number(req.body?.lng ?? req.body?.incident_lng);

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat lat dan lng tidak valid.',
      });
    }

    const matchedZone = MASTER_ZONES.find((z) =>
      isPointInsidePolygon({ lat, lng }, z.coords)
    );

    if (matchedZone) {
      return res.status(200).json({
        success: true,
        inside: true,
        zone: {
          id: matchedZone.id,
          name: matchedZone.name,
          base_rate: matchedZone.base_rate,
          rate_per_km: matchedZone.rate_per_km,
        },
      });
    }

    return res.status(200).json({
      success: true,
      inside: false,
      zone: {
        id: 5,
        name: 'Zona Luar Koridor Utama Bangka',
        base_rate: 20000,
        rate_per_km: 4000,
      },
    });
  } catch (error) {
    console.error('Error checkGeofence:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memeriksa zona geofence.',
    });
  }
};

// ============================================================================
// PATCH /api/mechanics/:id/status
// ============================================================================
export const updateMechanicStatus = async (req, res) => {
  try {
    const mechanicId = Number(req.params.id);
    const status = String(req.body?.status || '').toUpperCase();
    const allowedStatuses = ['SIAGA', 'SIBUK', 'OFFLINE'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status posko harus salah satu dari: SIAGA, SIBUK, atau OFFLINE.',
      });
    }

    memoryMechanics = memoryMechanics.map((m) =>
      Number(m.id) === mechanicId ? { ...m, status } : m
    );

    await safeDbQuery('UPDATE mechanics SET status = ? WHERE id = ?', [
      status,
      mechanicId,
    ]);

    return res.status(200).json({
      success: true,
      mechanic_id: mechanicId,
      status,
    });
  } catch (error) {
    console.error('Error updateMechanicStatus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status posko montir.',
    });
  }
};

// ============================================================================
// PATCH /api/stores/:id/status
// ============================================================================
export const updateStoreStatus = async (req, res) => {
  try {
    const storeId = Number(req.params.id);
    const rawIsOpen = req.body?.is_open;
    if (!Number.isFinite(storeId)) {
      return res.status(400).json({
        success: false,
        message: 'ID toko tidak valid.',
      });
    }
    if (typeof rawIsOpen !== 'boolean' && rawIsOpen !== 1 && rawIsOpen !== 0) {
      return res.status(400).json({
        success: false,
        message: 'Field is_open wajib berupa boolean.',
      });
    }
    const isOpen = rawIsOpen === true || rawIsOpen === 1;

    memoryStores = memoryStores.map((s) =>
      Number(s.id) === storeId ? { ...s, is_open: isOpen } : s
    );

    await safeDbQuery('UPDATE toko_sparepart SET is_open = ? WHERE store_id = ?', [
      isOpen ? 1 : 0,
      storeId,
    ]);

    return res.status(200).json({
      success: true,
      store_id: storeId,
      is_open: isOpen,
    });
  } catch (error) {
    console.error('Error updateStoreStatus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status toko.',
    });
  }
};

// Alias kompatibilitas
export const getInitialData = getInitialMapData;
export const getZones = (req, res) =>
  res.status(200).json({ success: true, data: MASTER_ZONES });
export const getStores = (req, res) =>
  res.status(200).json({ success: true, data: memoryStores });
export const getMechanics = (req, res) =>
  res.status(200).json({ success: true, data: memoryMechanics });

export default {
  getInitialMapData,
  getInitialData,
  getNearestMechanics,
  checkGeofence,
  updateMechanicStatus,
  updateStoreStatus,
  getZones,
  getStores,
  getMechanics,
};