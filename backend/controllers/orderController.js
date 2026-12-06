import pool from '../config/db.js';
import { formatWktPoint, formatWktLineString } from '../utils/spatial.js';
import { MASTER_ZONES } from './geospatialController.js';
import {
  calculateWaypointRoute,
  resolveZone,
} from '../services/routingService.js';

function parseRouteLegs(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function toFiniteNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toBooleanFlag(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

// Frontend mengirim route_line dalam format Leaflet [lat, lng].
// Backend mengubahnya ke {lat, lng} agar format WKT tetap (longitude latitude).
function parseClientRouteLine(raw) {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const points = raw.map((point) => {
    if (Array.isArray(point)) {
      return { lat: Number(point[0]), lng: Number(point[1]) };
    }
    return {
      lat: Number(point?.lat),
      lng: Number(point?.lng),
    };
  });
  if (!points.every((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng))) {
    return null;
  }
  return points;
}

/**
 * Create a new emergency dispatch order
 * POST /api/orders
 * Generates POINT for incident_location and LINESTRING for route_line
 */
export const createOrder = async (req, res) => {
  try {
    const {
      user_id,
      mechanic_id,
      store_id = null,
      incident_lat,
      incident_lng,
      customer_name,
      customer_phone,
      issue_type = 'Lainnya',
      notes = '',
      total_cost,
      total_km = null,
      eta_minutes = null,
      route_legs = null,
      route_line = null,
      zone_name = null,
      pass_active = false,
      pass_savings = 0,
      base_rate_applied = null,
      traffic_label = null,
      is_road_snapped = false,
    } = req.body;

    const cleanUserId = toFiniteNumber(user_id);
    const cleanMechanicId = toFiniteNumber(mechanic_id);
    const numLat = toFiniteNumber(incident_lat);
    const numLng = toFiniteNumber(incident_lng);

    if (
      !cleanUserId ||
      !cleanMechanicId ||
      !Number.isFinite(numLat) ||
      !Number.isFinite(numLng)
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Data pesanan tidak lengkap: user_id, mechanic_id, dan titik koordinat insiden wajib diisi.',
      });
    }

    const cleanCustomerName = String(customer_name || '').trim();
    const cleanCustomerPhone = String(customer_phone || '').replace(/\D/g, '');
    if (!cleanCustomerName || !/^(08\d{8,11}|628\d{8,11})$/.test(cleanCustomerPhone)) {
      return res.status(400).json({
        success: false,
        message:
          'Nama pelanggan dan Nomor WhatsApp aktif (08... / 628..., min. 10 digit) wajib diisi.',
      });
    }

    // WKT SRID 4326 memakai urutan (longitude latitude)
    const incidentPointWkt = formatWktPoint({ lng: numLng, lat: numLat });

    // MySQL 8.4 mendefinisikan SRID 4326 dengan urutan axis (lat, lng).
    // ST_Latitude/ST_Longitude bebas axis-order sehingga tetap konsisten.
    const [mechanicRows] = await pool.query(
      `SELECT full_name AS mechanic_name, phone_number AS mechanic_phone,
              ST_Latitude(current_location) AS lat, ST_Longitude(current_location) AS lng
         FROM mekanik WHERE mechanic_id = ?`,
      [cleanMechanicId]
    );

    let mechanicLat = -2.128712;
    let mechanicLng = 106.113045;
    let mechanicName = 'Montir TitikKunci';
    let mechanicPhone = '';
    if (mechanicRows && mechanicRows.length > 0) {
      const row = mechanicRows[0];
      mechanicLat = toFiniteNumber(row.lat, mechanicLat);
      mechanicLng = toFiniteNumber(row.lng, mechanicLng);
      mechanicName = row.mechanic_name || mechanicName;
      mechanicPhone = row.mechanic_phone || '';
    }

    const cleanStoreId = toFiniteNumber(store_id);
    let storeName = null;
    let storeAddress = null;
    const serverRouteCoordinates = [{ lng: mechanicLng, lat: mechanicLat }];

    if (cleanStoreId !== null) {
      const [storeRows] = await pool.query(
        `SELECT store_name, address, is_open,
                ST_Latitude(location) AS lat, ST_Longitude(location) AS lng
           FROM toko_sparepart WHERE store_id = ?`,
        [cleanStoreId]
      );
      if (!storeRows || storeRows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Toko sparepart rekanan tidak ditemukan.',
        });
      }

      const storeRow = storeRows[0];
      if (!toBooleanFlag(storeRow.is_open)) {
        return res.status(400).json({
          success: false,
          message:
            'Toko sparepart sedang tutup. Pilih toko berstatus Buka atau gunakan stok posko.',
        });
      }

      storeName = storeRow.store_name || null;
      storeAddress = storeRow.address || null;
      serverRouteCoordinates.push({
        lng: toFiniteNumber(storeRow.lng, numLng),
        lat: toFiniteNumber(storeRow.lat, numLat),
      });
    }

    serverRouteCoordinates.push({ lng: numLng, lat: numLat });

    // Utamakan route_line OSRM dari frontend (format [lat, lng]).
    // Fallback hanya bila payload tidak mengirim rute yang valid.
    const clientRouteCoordinates = parseClientRouteLine(route_line);
    const routeCoordinates = clientRouteCoordinates || serverRouteCoordinates;
    const routeLineWkt = formatWktLineString(routeCoordinates);
    const routeLineForClient = routeCoordinates.map(({ lng, lat }) => [lat, lng]);

    const numericCost = toFiniteNumber(total_cost, 15000.0);
    const numericKm = toFiniteNumber(total_km);
    const numericEta = toFiniteNumber(eta_minutes);
    const numericPassSavings = toFiniteNumber(pass_savings, 0);
    const numericBaseRateApplied = toFiniteNumber(base_rate_applied);
    const passActive = toBooleanFlag(pass_active);
    const roadSnapped = toBooleanFlag(is_road_snapped);
    const cleanZoneName = zone_name ? String(zone_name).slice(0, 100) : null;
    const cleanTrafficLabel = traffic_label ? String(traffic_label).slice(0, 50) : null;

    let routeLegsJson = null;
    if (route_legs) {
      if (typeof route_legs === 'string') {
        try {
          routeLegsJson = JSON.stringify(JSON.parse(route_legs));
        } catch (error) {
          routeLegsJson = null;
        }
      } else {
        routeLegsJson = JSON.stringify(route_legs);
      }
    }

    // Insert into pesanan_darurat using ST_GeomFromText with SRID 4326
    const [result] = await pool.query(
      `
      INSERT INTO pesanan_darurat (
        user_id, mechanic_id, store_id, incident_location, route_line, total_cost,
        customer_name, customer_phone, issue_type, notes,
        total_km, eta_minutes, route_legs, order_status,
        zone_name, pass_active, pass_savings, base_rate_applied, traffic_label, is_road_snapped
      ) VALUES (
        ?, ?, ?, ST_GeomFromText(?, 4326), ST_GeomFromText(?, 4326), ?,
        ?, ?, ?, ?, ?, ?, ?, 'PENDING',
        ?, ?, ?, ?, ?, ?
      )
    `,
      [
        cleanUserId,
        cleanMechanicId,
        cleanStoreId,
        incidentPointWkt,
        routeLineWkt,
        numericCost,
        cleanCustomerName,
        cleanCustomerPhone,
        issue_type,
        notes,
        numericKm,
        numericEta,
        routeLegsJson,
        cleanZoneName,
        passActive ? 1 : 0,
        numericPassSavings,
        numericBaseRateApplied,
        cleanTrafficLabel,
        roadSnapped ? 1 : 0,
      ]
    );

    const newOrderId = result.insertId;
    const nowIso = new Date().toISOString();

    return res.status(201).json({
      success: true,
      message: 'Panggilan montir darurat berhasil dibuat. Montir sedang dikonfirmasi!',
      order: {
        order_id: newOrderId,
        user_id: cleanUserId,
        customer_name: cleanCustomerName,
        customer_phone: cleanCustomerPhone,
        mechanic_id: cleanMechanicId,
        mechanic_name: mechanicName,
        mechanic_phone: mechanicPhone,
        store_id: cleanStoreId,
        store_name: storeName,
        store_address: storeAddress,
        issue_type,
        notes,
        total_cost: numericCost,
        total_km: numericKm,
        eta_minutes: numericEta,
        route_legs: parseRouteLegs(routeLegsJson) || route_legs || null,
        route_revision: 0,
        waypoint_source: 'customer',
        order_status: 'PENDING',
        zone_name: cleanZoneName,
        pass_active: passActive,
        pass_savings: numericPassSavings,
        base_rate_applied: numericBaseRateApplied,
        traffic_label: cleanTrafficLabel,
        is_road_snapped: roadSnapped,
        incident_location: { lat: numLat, lng: numLng },
        incident_lat: numLat,
        incident_lng: numLng,
        route_line: routeLineForClient,
        created_at: nowIso,
        updated_at: nowIso,
      },
    });
  } catch (error) {
    console.error('Error creating emergency order:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat pesanan darurat.',
      error: error.message,
    });
  }
};

/**
 * Get all emergency orders (for Admin Spatial Overview & monitoring)
 * GET /api/orders
 * Returns parsed spatial columns via ST_AsGeoJSON, ST_Latitude, ST_Longitude, ST_AsText
 */
export const getAllOrders = async (req, res) => {
  try {
    const [orders] = await pool.query(`
      SELECT 
        p.order_id, p.user_id, p.mechanic_id, p.store_id,
        p.total_cost, p.total_km, p.eta_minutes, p.route_legs,
        p.route_revision, p.waypoint_source, p.updated_at,
        p.order_status, p.created_at,
        p.issue_type, p.notes,
        p.zone_name, p.pass_active, p.pass_savings, p.base_rate_applied,
        p.traffic_label, p.is_road_snapped,
        COALESCE(p.customer_name, u.full_name) AS customer_name,
        COALESCE(p.customer_phone, u.phone_number) AS customer_phone,
        m.full_name AS mechanic_name, m.phone_number AS mechanic_phone,
        s.store_name, s.address AS store_address, s.is_open AS store_is_open,
        ST_Latitude(p.incident_location) AS incident_lat,
        ST_Longitude(p.incident_location) AS incident_lng,
        ST_AsGeoJSON(p.incident_location) AS incident_geojson,
        ST_AsGeoJSON(p.route_line) AS route_geojson,
        ST_AsText(p.route_line) AS route_wkt
      FROM pesanan_darurat p
      LEFT JOIN pelanggan u ON p.user_id = u.user_id
      LEFT JOIN mekanik m ON p.mechanic_id = m.mechanic_id
      LEFT JOIN toko_sparepart s ON p.store_id = s.store_id
      ORDER BY p.order_id DESC
    `);

    const formatted = (orders || []).map((o) => {
      let routeCoords = [];
      try {
        if (o.route_geojson) {
          const parsed = typeof o.route_geojson === 'string' ? JSON.parse(o.route_geojson) : o.route_geojson;
          if (parsed && parsed.coordinates) {
            // GeoJSON coordinates are [lng, lat] -> convert to Leaflet [lat, lng]
            routeCoords = parsed.coordinates.map((c) => [c[1], c[0]]);
          }
        }
      } catch (err) {
        routeCoords = [];
      }

      return {
        order_id: o.order_id,
        user_id: o.user_id,
        customer_name: o.customer_name,
        customer_phone: o.customer_phone,
        mechanic_id: o.mechanic_id,
        mechanic_name: o.mechanic_name,
        mechanic_phone: o.mechanic_phone,
        store_id: o.store_id ? Number(o.store_id) : null,
        store_name: o.store_name || null,
        store_address: o.store_address || null,
        store_is_open: o.store_is_open,
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        total_cost: toFiniteNumber(o.total_cost, 0),
        total_km: toFiniteNumber(o.total_km),
        eta_minutes: toFiniteNumber(o.eta_minutes),
        route_legs: parseRouteLegs(o.route_legs),
        route_revision: Number(o.route_revision || 0),
        waypoint_source: o.waypoint_source || 'customer',
        zone_name: o.zone_name || null,
        pass_active: toBooleanFlag(o.pass_active),
        pass_savings: toFiniteNumber(o.pass_savings, 0),
        base_rate_applied: toFiniteNumber(o.base_rate_applied),
        traffic_label: o.traffic_label || null,
        is_road_snapped: toBooleanFlag(o.is_road_snapped),
        order_status: o.order_status,
        incident_location: {
          lat: toFiniteNumber(o.incident_lat),
          lng: toFiniteNumber(o.incident_lng),
        },
        incident_lat: toFiniteNumber(o.incident_lat),
        incident_lng: toFiniteNumber(o.incident_lng),
        route_line: routeCoords,
        created_at: o.created_at,
        updated_at: o.updated_at || o.created_at,
      };
    });

    return res.json({
      success: true,
      count: formatted.length,
      orders: formatted,
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat pesanan.',
      error: error.message,
    });
  }
};

/**
 * Get order by ID
 * GET /api/orders/:id
 */
export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `
      SELECT 
        p.order_id, p.user_id, p.mechanic_id, p.store_id,
        p.total_cost, p.total_km, p.eta_minutes, p.route_legs,
        p.route_revision, p.waypoint_source, p.updated_at,
        p.order_status, p.created_at,
        p.issue_type, p.notes,
        p.zone_name, p.pass_active, p.pass_savings, p.base_rate_applied,
        p.traffic_label, p.is_road_snapped,
        COALESCE(p.customer_name, u.full_name) AS customer_name,
        COALESCE(p.customer_phone, u.phone_number) AS customer_phone,
        m.full_name AS mechanic_name, m.phone_number AS mechanic_phone,
        s.store_name, s.address AS store_address,
        ST_Latitude(p.incident_location) AS incident_lat,
        ST_Longitude(p.incident_location) AS incident_lng,
        ST_AsGeoJSON(p.incident_location) AS incident_geojson,
        ST_AsGeoJSON(p.route_line) AS route_geojson
      FROM pesanan_darurat p
      LEFT JOIN pelanggan u ON p.user_id = u.user_id
      LEFT JOIN mekanik m ON p.mechanic_id = m.mechanic_id
      LEFT JOIN toko_sparepart s ON p.store_id = s.store_id
      WHERE p.order_id = ?
      LIMIT 1
    `,
      [id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    const o = rows[0];
    let routeCoords = [];
    try {
      if (o.route_geojson) {
        const parsed = typeof o.route_geojson === 'string' ? JSON.parse(o.route_geojson) : o.route_geojson;
        if (parsed && parsed.coordinates) {
          routeCoords = parsed.coordinates.map((c) => [c[1], c[0]]);
        }
      }
    } catch (e) {
      routeCoords = [];
    }

    return res.json({
      success: true,
      order: {
        order_id: o.order_id,
        user_id: o.user_id,
        customer_name: o.customer_name,
        customer_phone: o.customer_phone,
        mechanic_id: o.mechanic_id,
        mechanic_name: o.mechanic_name,
        mechanic_phone: o.mechanic_phone,
        store_id: o.store_id ? Number(o.store_id) : null,
        store_name: o.store_name || null,
        store_address: o.store_address || null,
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        total_cost: toFiniteNumber(o.total_cost, 0),
        total_km: toFiniteNumber(o.total_km),
        eta_minutes: toFiniteNumber(o.eta_minutes),
        route_legs: parseRouteLegs(o.route_legs),
        route_revision: Number(o.route_revision || 0),
        waypoint_source: o.waypoint_source || 'customer',
        zone_name: o.zone_name || null,
        pass_active: toBooleanFlag(o.pass_active),
        pass_savings: toFiniteNumber(o.pass_savings, 0),
        base_rate_applied: toFiniteNumber(o.base_rate_applied),
        traffic_label: o.traffic_label || null,
        is_road_snapped: toBooleanFlag(o.is_road_snapped),
        order_status: o.order_status,
        incident_location: {
          lat: toFiniteNumber(o.incident_lat),
          lng: toFiniteNumber(o.incident_lng),
        },
        incident_lat: toFiniteNumber(o.incident_lat),
        incident_lng: toFiniteNumber(o.incident_lng),
        route_line: routeCoords,
        created_at: o.created_at,
        updated_at: o.updated_at || o.created_at,
      },
    });
  } catch (error) {
    console.error('Error fetching order by id:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memuat detail pesanan.',
      error: error.message,
    });
  }
};

/**
 * Update order status (PENDING -> PROSES -> SELESAI / BATAL)
 * PATCH /api/orders/:id/status
 */
export const updateOrderStatus = async (req, res) => {
  try {
    const orderId = toFiniteNumber(req.params.id);
    const { status } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: 'ID pesanan tidak valid.',
      });
    }

    const validStatuses = ['PENDING', 'PROSES', 'SELESAI', 'BATAL'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status pesanan tidak valid. Pilih antara PENDING, PROSES, SELESAI, atau BATAL.',
      });
    }

    const [result] = await pool.query(
      'UPDATE pesanan_darurat SET order_status = ? WHERE order_id = ?',
      [status, orderId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan untuk diperbarui.',
      });
    }

    return res.json({
      success: true,
      message: `Status pesanan #${orderId} berhasil diubah menjadi ${status}.`,
      order_id: orderId,
      order_status: status,
      status,
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status pesanan.',
      error: error.message,
    });
  }
};

/**
 * Ubah titik singgah toko pada order aktif oleh Montir/Admin.
 * PATCH /api/orders/:id/waypoint
 * - store_id = null  -> pakai stok posko, rute langsung Posko -> Titik Mogok
 * - store_id = <id>  -> rute multi-stop Posko -> Toko -> Titik Mogok
 */
export const updateOrderWaypoint = async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isFinite(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'ID pesanan tidak valid.',
      });
    }

    const rawStoreId = req.body?.store_id;
    const usePoskoStock =
      rawStoreId === null ||
      rawStoreId === undefined ||
      rawStoreId === '' ||
      rawStoreId === 'null' ||
      rawStoreId === false;
    const storeId = usePoskoStock ? null : Number(rawStoreId);
    if (!usePoskoStock && !Number.isFinite(storeId)) {
      return res.status(400).json({
        success: false,
        message: 'store_id harus berupa angka atau null untuk stok posko.',
      });
    }

    const [orderRows] = await pool.query(
      `
      SELECT p.order_id, p.user_id, p.mechanic_id, p.store_id, p.order_status,
             p.issue_type, p.notes, p.total_cost, p.route_revision,
             p.zone_name, p.pass_active, p.pass_savings, p.base_rate_applied,
             ST_Latitude(p.incident_location) AS incident_lat,
             ST_Longitude(p.incident_location) AS incident_lng
      FROM pesanan_darurat p
      WHERE p.order_id = ?
      LIMIT 1
      `,
      [orderId]
    );

    if (!orderRows || orderRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    const orderRow = orderRows[0];
    if (['SELESAI', 'BATAL'].includes(orderRow.order_status)) {
      return res.status(409).json({
        success: false,
        message: `Waypoint tidak dapat diubah pada pesanan dengan status ${orderRow.order_status}.`,
      });
    }

    const incidentPoint = {
      lat: Number(orderRow.incident_lat),
      lng: Number(orderRow.incident_lng),
    };
    if (![incidentPoint.lat, incidentPoint.lng].every(Number.isFinite)) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat titik mogok pada pesanan tidak valid.',
      });
    }

    const [mechanicRows] = await pool.query(
      `SELECT full_name AS mechanic_name, phone_number AS mechanic_phone,
              ST_Latitude(current_location) AS lat, ST_Longitude(current_location) AS lng
         FROM mekanik WHERE mechanic_id = ?`,
      [orderRow.mechanic_id]
    );
    const mechanicRow = mechanicRows && mechanicRows.length > 0 ? mechanicRows[0] : null;
    const mechanicPoint = mechanicRow
      ? {
          lat: toFiniteNumber(mechanicRow.lat, -2.0645),
          lng: toFiniteNumber(mechanicRow.lng, 106.0741),
        }
      : { lat: -2.0645, lng: 106.0741 };
    const mechanicName = mechanicRow?.mechanic_name || 'Montir TitikKunci';
    const mechanicPhone = mechanicRow?.mechanic_phone || '';

    let storePoint = null;
    let storeName = null;
    let storeAddress = null;
    if (storeId !== null) {
      const [storeRows] = await pool.query(
        `SELECT store_name, address, ST_Latitude(location) AS lat, ST_Longitude(location) AS lng, is_open
           FROM toko_sparepart WHERE store_id = ?`,
        [storeId]
      );
      if (!storeRows || storeRows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Toko sparepart rekanan tidak ditemukan.',
        });
      }

      const storeRow = storeRows[0];
      if (!toBooleanFlag(storeRow.is_open)) {
        return res.status(400).json({
          success: false,
          message: 'Toko sparepart sedang tutup. Pilih toko berstatus Buka atau gunakan stok posko.',
        });
      }

      storePoint = {
        lat: toFiniteNumber(storeRow.lat),
        lng: toFiniteNumber(storeRow.lng),
      };
      storeName = storeRow.store_name || null;
      storeAddress = storeRow.address || null;
      if (![storePoint.lat, storePoint.lng].every(Number.isFinite)) {
        return res.status(400).json({
          success: false,
          message: 'Koordinat toko sparepart tidak valid.',
        });
      }
    }

    const zone = resolveZone(incidentPoint, MASTER_ZONES);
    const calculation = await calculateWaypointRoute({
      mechanicPoint,
      incidentPoint,
      storePoint,
      zone,
      issueType: orderRow.issue_type,
    });

    // Pertahankan diskon TitikKunci Pass saat montir mengubah waypoint.
    const passActive = toBooleanFlag(orderRow.pass_active);
    const activeZoneBaseRate = toFiniteNumber(zone?.base_rate, 20000) || 0;
    const totalCost = passActive
      ? Math.max(0, calculation.totalCost - activeZoneBaseRate)
      : calculation.totalCost;
    const passSavings = passActive
      ? toFiniteNumber(orderRow.pass_savings, activeZoneBaseRate) || activeZoneBaseRate
      : 0;
    const baseRateApplied = passActive ? 0 : activeZoneBaseRate;

    const routeLineWkt = formatWktLineString(calculation.routeCoordinates);
    const routeLegsJson = JSON.stringify(calculation.routeLegs);
    const nextRevision = Number(orderRow.route_revision || 0) + 1;

    // store_id = NULL sengaja dipertahankan sebagai penanda "stok posko"
    await pool.query(
      `UPDATE pesanan_darurat
       SET store_id = ?, route_line = ST_GeomFromText(?, 4326),
           total_km = ?, eta_minutes = ?, route_legs = ?, total_cost = ?,
           route_revision = ?, waypoint_source = 'mechanic',
           zone_name = ?, pass_active = ?, pass_savings = ?, base_rate_applied = ?,
           traffic_label = ?, is_road_snapped = ?, updated_at = CURRENT_TIMESTAMP
       WHERE order_id = ?`,
      [
        storeId,
        routeLineWkt,
        calculation.totalKm,
        calculation.etaMinutes,
        routeLegsJson,
        totalCost,
        nextRevision,
        calculation.zoneName,
        passActive ? 1 : 0,
        passSavings,
        baseRateApplied,
        calculation.trafficLabel,
        calculation.isRoadSnapped ? 1 : 0,
        orderId,
      ]
    );

    return res.json({
      success: true,
      message: storeId
        ? `Waypoint diperbarui: singgah ${storeName}. Rute dan tarif dihitung ulang.`
        : 'Waypoint diperbarui: menggunakan stok posko, langsung ke lokasi.',
      order: {
        order_id: orderId,
        user_id: orderRow.user_id,
        mechanic_id: Number(orderRow.mechanic_id),
        mechanic_name: mechanicName,
        mechanic_phone: mechanicPhone,
        store_id: storeId,
        store_name: storeName,
        store_address: storeAddress,
        issue_type: orderRow.issue_type,
        notes: orderRow.notes || '',
        order_status: orderRow.order_status,
        incident_location: incidentPoint,
        incident_lat: incidentPoint.lat,
        incident_lng: incidentPoint.lng,
        route_line: calculation.routeLine,
        route_legs: calculation.routeLegs,
        total_km: calculation.totalKm,
        eta_minutes: calculation.etaMinutes,
        total_cost: totalCost,
        zone_name: calculation.zoneName,
        pass_active: passActive,
        pass_savings: passSavings,
        base_rate_applied: passActive ? 0 : baseRateApplied,
        traffic_label: calculation.trafficLabel,
        is_road_snapped: calculation.isRoadSnapped,
        route_revision: nextRevision,
        waypoint_source: 'mechanic',
        updated_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Error updating order waypoint:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui waypoint pesanan.',
      error: error.message,
    });
  }
};

export default {
  createOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  updateOrderWaypoint,
};
