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

// State in-memory untuk sinkronisasi cepat saat MySQL tidak aktif.
// Tidak ada lagi data master hardcoded: sumber tunggal adalah tabel `mekanik`
// dan `toko_sparepart` (fallback in-memory ada di config/db.js).
let memoryMechanics = [];
let memoryStores = [];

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

// Normalisasi hasil query agar tetap kompatibel dengan alias SQL baru
// (`mechanic_id AS id`) maupun fallback in-memory yang memakai nama kolom asli.
function normalizeMechanicRow(row) {
  if (!row) return null;
  const id = Number(row.id ?? row.mechanic_id);
  if (!Number.isFinite(id)) return null;
  const lat = Number(row.lat ?? row.latitude);
  const lng = Number(row.lng ?? row.longitude);
  return {
    id,
    name: row.name ?? row.full_name ?? 'Pos Montir',
    phone: row.phone ?? row.phone_number ?? '',
    status: row.status ?? row.status_active ?? 'SIAGA',
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

function normalizeStoreRow(row) {
  if (!row) return null;
  const id = Number(row.id ?? row.store_id);
  if (!Number.isFinite(id)) return null;
  const lat = Number(row.lat ?? row.latitude);
  const lng = Number(row.lng ?? row.longitude);
  const rawIsOpen = row.is_open;
  return {
    id,
    name: row.name ?? row.store_name ?? 'Toko Sparepart',
    address: row.address ?? '',
    is_open:
      rawIsOpen === undefined || rawIsOpen === null
        ? true
        : rawIsOpen === true || rawIsOpen === 1 || rawIsOpen === '1',
    jam_operasional: row.jam_operasional ?? '08:00 - 20:00 WIB',
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

function mapMechanicRows(rows) {
  return (Array.isArray(rows) ? rows : []).map(normalizeMechanicRow).filter(Boolean);
}

function mapStoreRows(rows) {
  return (Array.isArray(rows) ? rows : []).map(normalizeStoreRow).filter(Boolean);
}

// ============================================================================
// GET /api/map/initial-data
// ============================================================================
export const getInitialMapData = async (req, res) => {
  try {
    const [dbMechs, dbStores] = await Promise.all([
      safeDbQuery(
        `SELECT mechanic_id AS id, full_name AS name, phone_number AS phone,
                status_active AS status,
                ST_Latitude(current_location) AS lat,
                ST_Longitude(current_location) AS lng
         FROM mekanik`
      ),
      safeDbQuery(
        `SELECT store_id AS id, store_name AS name, address, is_open, jam_operasional,
                ST_Latitude(location) AS lat,
                ST_Longitude(location) AS lng
         FROM toko_sparepart`
      ),
    ]);

    // Sumber tunggal = tabel DB. Fallback in-memory hanya dipakai bila query
    // benar-benar tidak tersedia (safeDbQuery mengembalikan null).
    const mechanics = dbMechs === null ? memoryMechanics : mapMechanicRows(dbMechs);
    const stores = dbStores === null ? memoryStores : mapStoreRows(dbStores);

    memoryMechanics = mechanics.map((m) => ({ ...m }));
    memoryStores = stores.map((s) => ({ ...s }));

    const meta = {
      source: dbMechs !== null || dbStores !== null ? 'database' : 'in-memory',
      generated_at: new Date().toISOString(),
    };

    return res.status(200).json({
      success: true,
      data: {
        mechanics,
        stores,
        zones: MASTER_ZONES,
        meta,
      },
      meta,
    });
  } catch (error) {
    console.error('Error getInitialMapData:', error);
    const meta = { source: 'error', generated_at: new Date().toISOString() };
    return res.status(200).json({
      success: true,
      data: {
        mechanics: memoryMechanics,
        stores: memoryStores,
        zones: MASTER_ZONES,
        meta,
      },
      meta,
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

    const dbMechs = await safeDbQuery(
      `SELECT mechanic_id AS id, full_name AS name, phone_number AS phone,
              status_active AS status,
              ST_Latitude(current_location) AS lat,
              ST_Longitude(current_location) AS lng
       FROM mekanik`
    );
    const allMechanics =
      dbMechs === null ? memoryMechanics : mapMechanicRows(dbMechs);
    const siagaPool = allMechanics.filter((m) => m.status === 'SIAGA');
    const pool = siagaPool.length > 0 ? siagaPool : allMechanics;

    const ranked = pool
      .filter((m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)))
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

    await safeDbQuery(
      'UPDATE mekanik SET status_active = ? WHERE mechanic_id = ?',
      [status, mechanicId]
    );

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