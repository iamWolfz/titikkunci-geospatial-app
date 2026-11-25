import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import {
  calculateDistanceSphere,
  isPointInPolygon,
  parseWktPoint,
  parseWktPolygon,
  parseWktLineString,
  formatWktPoint,
  formatWktLineString,
} from '../utils/spatial.js';

dotenv.config();

// Seed lama memakai [lat, lng]; entitas baru memakai {lat, lng}.
// Seluruh konversi WKT/GeoJSON disatukan ke urutan (longitude, latitude).
function normalizeRoutePoints(points) {
  return (Array.isArray(points) ? points : []).map((point) =>
    Array.isArray(point)
      ? { lat: Number(point[0]), lng: Number(point[1]) }
      : { lat: Number(point.lat), lng: Number(point.lng) }
  );
}

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'titikkunci_db',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

// Seed dataset extracted from titikkunci_database.sql
const inMemoryData = {
  pelanggan: [
    { user_id: 1, full_name: 'Rizky Pratama', phone_number: '081271829301', created_at: '2026-10-28 01:44:54' },
    { user_id: 2, full_name: 'Nabila Putri', phone_number: '085267123489', created_at: '2026-10-28 01:44:54' },
    { user_id: 3, full_name: 'Fajar Ramadhan', phone_number: '081928374650', created_at: '2026-10-28 01:44:54' },
  ],
  mekanik: [
    {
      mechanic_id: 1,
      full_name: 'Budi Santoso (Pos Pangkalpinang)',
      phone_number: '081368123456',
      status_active: 'SIAGA',
      lat: -2.128712,
      lng: 106.113045,
      created_at: new Date().toISOString(),
    },
    {
      mechanic_id: 2,
      full_name: 'Agus Prasetyo (Pos Selindung Baru)',
      phone_number: '082179882211',
      status_active: 'SIAGA',
      lat: -2.09815,
      lng: 106.1124,
      created_at: new Date().toISOString(),
    },
    {
      mechanic_id: 3,
      full_name: 'Hendra Wijaya (Pos Merawang/UBB)',
      phone_number: '085381229900',
      status_active: 'SIBUK',
      lat: -2.0825,
      lng: 106.1021,
      created_at: new Date().toISOString(),
    },
  ],
  toko_sparepart: [
    {
      store_id: 1,
      store_name: 'Toko Sparepart Motor Selindung',
      address: 'Jl. Raya Sungailiat - Pangkalpinang, Selindung Baru',
      lat: -2.0952,
      lng: 106.1118,
      is_open: true,
      jam_operasional: '08:00 - 20:00 WIB',
    },
    {
      store_id: 2,
      store_name: 'Bengkel & Sparepart Central Motor',
      address: 'Jl. Ahmad Yani, Pangkalpinang',
      lat: -2.122,
      lng: 106.1085,
      is_open: true,
      jam_operasional: '08:00 - 20:00 WIB',
    },
    {
      store_id: 3,
      store_name: 'Toko Aki & Busi Balunijuk',
      address: 'Jl. Raya Balunijuk, Kec. Merawang',
      lat: -2.0851,
      lng: 106.0995,
      is_open: true,
      jam_operasional: '08:00 - 20:00 WIB',
    },
    {
      store_id: 4,
      store_name: 'Cahaya Jaya Motor Semabung',
      address: 'Jl. Depati Hamzah No.3A, Semabung Baru',
      lat: -2.1385,
      lng: 106.1280,
      is_open: true,
      jam_operasional: '08:00 - 20:00 WIB',
    },
  ],
  zona_geofence: [
    {
      zone_id: 1,
      zone_name: 'Zona 1 - Kampus UBB & Balunijuk',
      base_rate: 8000.0,
      rate_per_km: 2500.0,
      boundary_wkt: 'POLYGON((-2.070000 106.090000, -2.070000 106.115000, -2.092000 106.115000, -2.092000 106.090000, -2.070000 106.090000))',
      boundary_coords: [
        [-2.07, 106.09],
        [-2.07, 106.115],
        [-2.092, 106.115],
        [-2.092, 106.09],
        [-2.07, 106.09],
      ],
      created_at: '2026-10-28 01:46:25',
    },
    {
      zone_id: 2,
      zone_name: 'Zona 2 - Jalur Lintas Selindung-Pangkalpinang',
      base_rate: 12000.0,
      rate_per_km: 3000.0,
      boundary_wkt: 'POLYGON((-2.092000 106.095000, -2.092000 106.130000, -2.150000 106.130000, -2.150000 106.095000, -2.092000 106.095000))',
      boundary_coords: [
        [-2.092, 106.095],
        [-2.092, 106.13],
        [-2.15, 106.13],
        [-2.15, 106.095],
        [-2.092, 106.095],
      ],
      created_at: '2026-10-28 01:46:25',
    },
  ],
  pesanan_darurat: [
    {
      order_id: 1,
      user_id: 1,
      mechanic_id: 2,
      store_id: 1,
      incident_lat: -2.0912,
      incident_lng: 106.1098,
      route_points: [
        [-2.09815, 106.1124],
        [-2.0952, 106.1118],
        [-2.0912, 106.1098],
      ],
      total_cost: 18500.0,
      order_status: 'SELESAI',
      issue_type: 'Ban Bocor',
      created_at: '2026-10-28 01:46:25',
    },
    {
      order_id: 2,
      user_id: 2,
      mechanic_id: 1,
      store_id: null,
      incident_lat: -2.115,
      incident_lng: 106.111,
      route_points: [
        [-2.128712, 106.113045],
        [-2.115, 106.111],
      ],
      total_cost: 15000.0,
      order_status: 'PROSES',
      issue_type: 'Kelistrikan/Aki',
      created_at: '2026-10-28 01:46:25',
    },
  ],
};

let rawPool = null;
let isConnectedToRealMySQL = false;

try {
  rawPool = mysql.createPool(dbConfig);
} catch (err) {
  console.warn('MySQL pool initialization deferred:', err.message);
}

/**
 * Tests connection to MySQL database with spatial extension check
 */
export async function testConnection() {
  if (!rawPool) return false;
  try {
    const connection = await rawPool.getConnection();
    const [rows] = await connection.query("SELECT VERSION() AS version, ST_AsText(ST_GeomFromText('POINT(0 0)', 4326)) AS spatial_test");
    connection.release();
    isConnectedToRealMySQL = true;
    console.log('Connected to MySQL Spatial database:', rows[0]?.version);
    return true;
  } catch (error) {
    console.info('MySQL host not reachable on ' + dbConfig.host + ':' + dbConfig.port + '. Utilizing active In-Memory Spatial Engine matching MySQL 8.0 schema.');
    isConnectedToRealMySQL = false;
    return false;
  }
}

/**
 * Spatial query execution wrapper with seamless fallback
 */
export const pool = {
  async query(sql, params = []) {
    // If real MySQL is connected, execute directly
    if (isConnectedToRealMySQL && rawPool) {
      try {
        return await rawPool.query(sql, params);
      } catch (err) {
        console.warn('Query failed on MySQL, evaluating fallback:', err.message);
      }
    }

    // In-Memory Spatial Engine executing queries seamlessly matching MySQL ST_* functions
    return executeInMemoryQuery(sql, params);
  },
  async execute(sql, params = []) {
    return this.query(sql, params);
  },
  async end() {
    if (rawPool) {
      await rawPool.end();
    }
  },
};

/**
 * Emulates MySQL Spatial engine queries for in-memory store
 */
function executeInMemoryQuery(sql, params) {
  const normalized = sql.replace(/\s+/g, ' ').trim();

  // 1. Initial Map Data: mekanik
  if (normalized.includes('FROM mekanik') && !normalized.includes('WHERE')) {
    const rows = inMemoryData.mekanik.map((m) => ({
      mechanic_id: m.mechanic_id,
      full_name: m.full_name,
      phone_number: m.phone_number,
      status_active: m.status_active,
      lat: m.lat,
      lng: m.lng,
      location_geojson: JSON.stringify({ type: 'Point', coordinates: [m.lng, m.lat] }),
      created_at: m.created_at,
    }));
    return [rows];
  }

  // 2. Initial Map Data: toko_sparepart (plus lookup toko untuk rute multi-stop)
  if (normalized.includes('FROM toko_sparepart')) {
    let sourceStores = inMemoryData.toko_sparepart;
    if (normalized.includes('WHERE store_id = ?')) {
      const storeId = Number(params[0]);
      sourceStores = sourceStores.filter((s) => Number(s.store_id) === storeId);
    }
    const rows = sourceStores.map((s) => ({
      store_id: s.store_id,
      store_name: s.store_name,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      is_open: s.is_open,
      jam_operasional: s.jam_operasional,
      location_geojson: JSON.stringify({ type: 'Point', coordinates: [s.lng, s.lat] }),
    }));
    return [rows];
  }

  // 3. Initial Map Data: zona_geofence
  if (normalized.includes('FROM zona_geofence') && !normalized.includes('ST_Contains')) {
    const rows = inMemoryData.zona_geofence.map((z) => ({
      zone_id: z.zone_id,
      zone_name: z.zone_name,
      base_rate: z.base_rate,
      rate_per_km: z.rate_per_km,
      boundary_wkt: z.boundary_wkt,
      boundary_geojson: JSON.stringify({
        type: 'Polygon',
        coordinates: [z.boundary_coords.map((c) => [c[1], c[0]])], // GeoJSON standard: [lng, lat]
      }),
      created_at: z.created_at,
    }));
    return [rows];
  }

  // 4. Nearest active mechanics: ST_Distance_Sphere
  if (normalized.includes('ST_Distance_Sphere') && normalized.includes('FROM mekanik')) {
    const pointStr = params[0] || '';
    const incidentPoint = parseWktPoint(pointStr);
    if (!incidentPoint) return [[]];

    const activeMechanics = inMemoryData.mekanik
      .filter((m) => m.status_active === 'SIAGA')
      .map((m) => {
        const distMeters = calculateDistanceSphere(m.lat, m.lng, incidentPoint.lat, incidentPoint.lng);
        const distKm = parseFloat((distMeters / 1000).toFixed(2));
        return {
          mechanic_id: m.mechanic_id,
          full_name: m.full_name,
          phone_number: m.phone_number,
          status_active: m.status_active,
          lat: m.lat,
          lng: m.lng,
          distance_km: distKm,
          location_geojson: JSON.stringify({ type: 'Point', coordinates: [m.lng, m.lat] }),
        };
      })
      .sort((a, b) => a.distance_km - b.distance_km);

    return [activeMechanics];
  }

  // 5. Geofence checking: ST_Contains(boundary, ST_GeomFromText(?, 4326))
  if (normalized.includes('ST_Contains') && normalized.includes('zona_geofence')) {
    const pointStr = params[0] || '';
    const incidentPoint = parseWktPoint(pointStr);
    if (!incidentPoint) return [[]];

    for (const zone of inMemoryData.zona_geofence) {
      const inside = isPointInPolygon(incidentPoint, zone.boundary_coords);
      if (inside) {
        return [
          [
            {
              zone_id: zone.zone_id,
              zone_name: zone.zone_name,
              base_rate: zone.base_rate,
              rate_per_km: zone.rate_per_km,
              is_inside: 1,
            },
          ],
        ];
      }
    }
    return [[]];
  }

  // 6. Orders: INSERT INTO pesanan_darurat
  if (normalized.startsWith('INSERT INTO pesanan_darurat')) {
    // params: [user_id, mechanic_id, store_id, incidentPointWkt, routeWkt, total_cost,
    //          customer_name, customer_phone, issue_type, notes,
    //          total_km, eta_minutes, route_legs]
    const userId = Number(params[0]);
    const mechanicId = Number(params[1]);
    const storeId = params[2] ? Number(params[2]) : null;
    const incidentPoint = parseWktPoint(params[3]) || { lat: -2.115, lng: 106.111 };
    const routePoints = parseWktLineString(params[4]);
    const totalCost = Number(params[5]) || 0;
    const customerName = params[6] || 'Pelanggan TitikKunci';
    const customerPhone = params[7] || '';
    const issueType = params[8] || 'Lainnya';
    const notes = params[9] || '';
    const totalKm = params[10] === null || params[10] === undefined ? null : Number(params[10]);
    const etaMinutes = params[11] === null || params[11] === undefined ? null : Number(params[11]);
    let routeLegs = null;
    if (params[12]) {
      try {
        routeLegs = typeof params[12] === 'string' ? JSON.parse(params[12]) : params[12];
      } catch (error) {
        routeLegs = null;
      }
    }

    const newOrderId = inMemoryData.pesanan_darurat.length + 1;
    const newOrder = {
      order_id: newOrderId,
      user_id: userId,
      customer_name: customerName,
      customer_phone: customerPhone,
      mechanic_id: mechanicId,
      store_id: storeId,
      incident_lat: incidentPoint.lat,
      incident_lng: incidentPoint.lng,
      route_points: routePoints.length > 0 ? routePoints : [
        { lng: incidentPoint.lng, lat: incidentPoint.lat },
      ],
      total_cost: totalCost,
      total_km: totalKm,
      eta_minutes: etaMinutes,
      route_legs: routeLegs,
      route_revision: 0,
      waypoint_source: 'customer',
      order_status: 'PENDING',
      issue_type: issueType,
      notes,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    inMemoryData.pesanan_darurat.unshift(newOrder);

    // Update mechanic status to SIBUK
    const mech = inMemoryData.mekanik.find((m) => m.mechanic_id === mechanicId);
    if (mech) mech.status_active = 'SIBUK';

    return [{ insertId: newOrderId, affectedRows: 1 }];
  }

  // 7. Orders: SELECT ALL or by id/user/mechanic
  if (normalized.includes('FROM pesanan_darurat')) {
    let orders = [...inMemoryData.pesanan_darurat];

    if (normalized.includes('WHERE p.order_id = ?') || normalized.includes('WHERE order_id = ?')) {
      const id = Number(params[0]);
      orders = orders.filter((o) => o.order_id === id);
    } else if (normalized.includes('WHERE p.user_id = ?') || normalized.includes('WHERE user_id = ?')) {
      const uid = Number(params[0]);
      orders = orders.filter((o) => o.user_id === uid);
    } else if (normalized.includes('WHERE p.mechanic_id = ?') || normalized.includes('WHERE mechanic_id = ?')) {
      const mid = Number(params[0]);
      orders = orders.filter((o) => o.mechanic_id === mid);
    }

    const rows = orders.map((o) => {
      const customer = inMemoryData.pelanggan.find((p) => p.user_id === o.user_id) || { full_name: 'Pelanggan', phone_number: '-' };
      const mechanic = inMemoryData.mekanik.find((m) => m.mechanic_id === o.mechanic_id) || { full_name: 'Mekanik', phone_number: '-' };
      const store = o.store_id ? inMemoryData.toko_sparepart.find((s) => s.store_id === o.store_id) : null;
      const normalizedPoints = normalizeRoutePoints(o.route_points);

      return {
        order_id: o.order_id,
        user_id: o.user_id,
        mechanic_id: o.mechanic_id,
        store_id: o.store_id ? Number(o.store_id) : null,
        total_cost: o.total_cost,
        total_km: o.total_km === undefined ? null : o.total_km,
        eta_minutes: o.eta_minutes === undefined ? null : o.eta_minutes,
        route_legs: o.route_legs || null,
        route_revision: Number(o.route_revision || 0),
        waypoint_source: o.waypoint_source || 'customer',
        order_status: o.order_status,
        created_at: o.created_at,
        updated_at: o.updated_at || o.created_at,
        customer_name: o.customer_name || customer.full_name,
        customer_phone: o.customer_phone || customer.phone_number,
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        mechanic_name: mechanic.full_name,
        mechanic_phone: mechanic.phone_number,
        store_name: store ? store.store_name : null,
        store_is_open: store ? store.is_open : undefined,
        incident_lat: o.incident_lat,
        incident_lng: o.incident_lng,
        incident_geojson: JSON.stringify({ type: 'Point', coordinates: [o.incident_lng, o.incident_lat] }),
        route_geojson: JSON.stringify({
          type: 'LineString',
          coordinates: normalizedPoints.map((pt) => [pt.lng, pt.lat]),
        }),
        route_wkt: formatWktLineString(normalizedPoints),
      };
    });

    return [rows];
  }

  // 8. Order Status Update
  if (normalized.startsWith('UPDATE pesanan_darurat SET order_status = ?')) {
    const status = params[0];
    const orderId = Number(params[1]);
    const order = inMemoryData.pesanan_darurat.find((o) => o.order_id === orderId);
    if (order) {
      order.order_status = status;
      // If completed or cancelled, release mechanic back to SIAGA
      if (status === 'SELESAI' || status === 'BATAL') {
        const mech = inMemoryData.mekanik.find((m) => m.mechanic_id === order.mechanic_id);
        if (mech) mech.status_active = 'SIAGA';
      }
      return [{ affectedRows: 1 }];
    }
    return [{ affectedRows: 0 }];
  }

  // 8a. Waypoint Update (Montir): store_id = NULL dipertahankan untuk stok posko
  if (normalized.startsWith('UPDATE pesanan_darurat SET store_id = ?')) {
    const storeId = params[0] ? Number(params[0]) : null;
    const routeWkt = params[1];
    const orderId = Number(params[params.length - 1]);
    const order = inMemoryData.pesanan_darurat.find((o) => o.order_id === orderId);
    if (!order) return [{ affectedRows: 0 }];

    order.store_id = storeId;
    order.route_points = parseWktLineString(routeWkt);
    order.total_km = params[2] === null || params[2] === undefined ? null : Number(params[2]);
    order.eta_minutes = params[3] === null || params[3] === undefined ? null : Number(params[3]);
    try {
      order.route_legs = typeof params[4] === 'string' ? JSON.parse(params[4]) : params[4];
    } catch (error) {
      order.route_legs = null;
    }
    order.total_cost = Number(params[5]);
    order.route_revision = Number(params[6]);
    order.waypoint_source = 'mechanic';
    order.updated_at = new Date().toISOString();
    return [{ affectedRows: 1 }];
  }

  // 8b. Store Status Update
  if (normalized.startsWith('UPDATE toko_sparepart SET is_open = ?')) {
    const isOpen = params[0] === true || params[0] === 1;
    const storeId = Number(params[1]);
    const store = inMemoryData.toko_sparepart.find((s) => s.store_id === storeId);
    if (store) {
      store.is_open = isOpen;
      return [{ affectedRows: 1 }];
    }
    return [{ affectedRows: 0 }];
  }

  // 9. Mechanic Status Update
  if (normalized.startsWith('UPDATE mekanik SET status_active = ?')) {
    const status = params[0];
    const mechId = Number(params[1]);
    const mech = inMemoryData.mekanik.find((m) => m.mechanic_id === mechId);
    if (mech) {
      mech.status_active = status;
      return [{ affectedRows: 1 }];
    }
    return [{ affectedRows: 0 }];
  }

  // 9b. Partner Registration: INSERT INTO mekanik
  if (normalized.startsWith('INSERT INTO mekanik')) {
    const fullName = params[0];
    const phone = params[1] ? String(params[1]).replace(/\D/g, '') : '';
    const point = parseWktPoint(params[2]) || { lat: -2.0645, lng: 106.0741 };
    const newId =
      inMemoryData.mekanik.reduce((max, m) => Math.max(max, Number(m.mechanic_id) || 0), 0) + 1;
    inMemoryData.mekanik.push({
      mechanic_id: newId,
      full_name: fullName,
      phone_number: phone,
      status_active: 'SIAGA',
      lat: point.lat,
      lng: point.lng,
      created_at: new Date().toISOString(),
    });
    return [{ insertId: newId, affectedRows: 1 }];
  }

  // 9c. Partner Registration: INSERT INTO toko_sparepart
  if (normalized.startsWith('INSERT INTO toko_sparepart')) {
    const storeName = params[0];
    const address = params[1];
    const point = parseWktPoint(params[2]) || { lat: -2.0982, lng: 106.1078 };
    const hours = params[3] || '08:00 - 20:00 WIB';
    const newId =
      inMemoryData.toko_sparepart.reduce((max, s) => Math.max(max, Number(s.store_id) || 0), 0) + 1;
    inMemoryData.toko_sparepart.push({
      store_id: newId,
      store_name: storeName,
      address,
      lat: point.lat,
      lng: point.lng,
      is_open: true,
      jam_operasional: hours,
    });
    return [{ insertId: newId, affectedRows: 1 }];
  }

  // 10. Pelanggan by Phone / Register / Login
  if (normalized.includes('FROM pelanggan WHERE phone_number = ?')) {
    const phone = params[0];
    const match = inMemoryData.pelanggan.filter((p) => p.phone_number === phone);
    return [match];
  }

  if (normalized.startsWith('INSERT INTO pelanggan')) {
    const fullName = params[0];
    const phone = params[1];
    const newId = inMemoryData.pelanggan.length + 1;
    const newCust = {
      user_id: newId,
      full_name: fullName,
      phone_number: phone,
      created_at: new Date().toISOString(),
    };
    inMemoryData.pelanggan.push(newCust);
    return [{ insertId: newId, affectedRows: 1 }];
  }

  // 11a. Mekanik by ID (posko awal rute jalan)
  if (
    normalized.includes('FROM mekanik WHERE mechanic_id = ?') ||
    normalized.includes('FROM mekanik WHERE m.mechanic_id = ?')
  ) {
    const mechanicId = Number(params[params.length - 1]);
    const match = inMemoryData.mekanik
      .filter((m) => Number(m.mechanic_id) === mechanicId)
      .map((m) => ({ lat: m.lat, lng: m.lng, ...m }));
    return [match];
  }

  // 11. Mekanik by Phone
  if (normalized.includes('FROM mekanik WHERE phone_number = ?')) {
    const phone = params[0];
    const match = inMemoryData.mekanik.filter((m) => m.phone_number === phone);
    return [match];
  }

  return [[]];
}

export { inMemoryData };
export default pool;
