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
    } = req.body;

    if (!user_id || !mechanic_id || incident_lat === undefined || incident_lng === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Data pesanan tidak lengkap: user_id, mechanic_id, dan titik koordinat insiden wajib diisi.',
      });
    }

    const cleanCustomerName = String(customer_name || '').trim();
    const cleanCustomerPhone = String(customer_phone || '').replace(/\D/g, '');
    if (!cleanCustomerName || !/^(08\d{8,11}|628\d{8,11})$/.test(cleanCustomerPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Nama pelanggan dan Nomor WhatsApp aktif (08... / 628..., min. 10 digit) wajib diisi.',
      });
    }

    const numLat = parseFloat(incident_lat);
    const numLng = parseFloat(incident_lng);
    // WKT SRID 4326 memakai urutan (longitude latitude)
    const incidentPointWkt = formatWktPoint({ lng: numLng, lat: numLat });

    // ST_X = longitude, ST_Y = latitude
    const [mechanicRows] = await pool.query(
      'SELECT ST_Y(current_location) AS lat, ST_X(current_location) AS lng FROM mekanik WHERE mechanic_id = ?',
      [mechanic_id]
    );

    let mechanicLat = -2.128712;
    let mechanicLng = 106.113045;
    if (mechanicRows && mechanicRows.length > 0) {
      mechanicLat = Number(mechanicRows[0].lat);
      mechanicLng = Number(mechanicRows[0].lng);
    }

    // Build route coordinates:
    // If store_id is chosen: Mechanic -> Store -> Incident
    // Otherwise: Mechanic -> Incident
    const routeCoordinates = [{ lng: mechanicLng, lat: mechanicLat }];

    if (store_id) {
      const [storeRows] = await pool.query(
        'SELECT ST_Y(location) AS lat, ST_X(location) AS lng FROM toko_sparepart WHERE store_id = ?',
        [store_id]
      );
      if (storeRows && storeRows.length > 0) {
        routeCoordinates.push({
          lng: Number(storeRows[0].lng),
          lat: Number(storeRows[0].lat),
        });
      }
    }

    routeCoordinates.push({ lng: numLng, lat: numLat });
    const routeLineWkt = formatWktLineString(routeCoordinates);
    const routeLineForClient = routeCoordinates.map(({ lng, lat }) => [lat, lng]);

    const numericCost = parseFloat(total_cost) || 15000.0;
    const cleanStoreId = store_id ? Number(store_id) : null;
    const routeLegsJson = route_legs
      ? typeof route_legs === 'string'
        ? route_legs
        : JSON.stringify(route_legs)
      : null;

    // Insert into pesanan_darurat using ST_GeomFromText with SRID 4326
    const [result] = await pool.query(
      `
      INSERT INTO pesanan_darurat (
        user_id, mechanic_id, store_id, incident_location, route_line, total_cost,
        customer_name, customer_phone, issue_type, notes,
        total_km, eta_minutes, route_legs, order_status
      ) VALUES (
        ?, ?, ?, ST_GeomFromText(?, 4326), ST_GeomFromText(?, 4326), ?,
        ?, ?, ?, ?, ?, ?, ?, 'PENDING'
      )
    `,
      [
        user_id,
        mechanic_id,
        cleanStoreId,
        incidentPointWkt,
        routeLineWkt,
        numericCost,
        cleanCustomerName,
        cleanCustomerPhone,
        issue_type,
        notes,
        total_km === null || total_km === undefined ? null : Number(total_km),
        eta_minutes === null || eta_minutes === undefined ? null : Number(eta_minutes),
        routeLegsJson,
      ]
    );

    const newOrderId = result.insertId;

    return res.status(201).json({
      success: true,
      message: 'Panggilan montir darurat berhasil dibuat. Montir sedang dikonfirmasi!',
      order: {
        order_id: newOrderId,
        user_id,
        customer_name: cleanCustomerName,
        customer_phone: cleanCustomerPhone,
        mechanic_id,
        store_id: cleanStoreId,
        issue_type,
        notes,
        total_cost: numericCost,
        total_km: total_km === null || total_km === undefined ? null : Number(total_km),
        eta_minutes: eta_minutes === null || eta_minutes === undefined ? null : Number(eta_minutes),
        route_legs: route_legs || null,
        route_revision: 0,
        waypoint_source: 'customer',
        order_status: 'PENDING',
        incident_location: { lat: numLat, lng: numLng },
        route_line: routeLineForClient,
        created_at: new Date().toISOString(),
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
 * Returns parsed spatial columns via ST_AsGeoJSON, ST_X, ST_Y, ST_AsText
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
        COALESCE(p.customer_name, u.full_name) AS customer_name,
        COALESCE(p.customer_phone, u.phone_number) AS customer_phone,
        m.full_name AS mechanic_name, m.phone_number AS mechanic_phone,
        s.store_name, s.is_open AS store_is_open,
        ST_Y(p.incident_location) AS incident_lat,
        ST_X(p.incident_location) AS incident_lng,
        ST_AsGeoJSON(p.incident_location) AS incident_geojson,
        ST_AsGeoJSON(p.route_line) AS route_geojson,
        ST_AsText(p.route_line) AS route_wkt
      FROM pesanan_darurat p
      JOIN pelanggan u ON p.user_id = u.user_id
      JOIN mekanik m ON p.mechanic_id = m.mechanic_id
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
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        total_cost: Number(o.total_cost),
        total_km: o.total_km === null || o.total_km === undefined ? null : Number(o.total_km),
        eta_minutes: o.eta_minutes === null || o.eta_minutes === undefined ? null : Number(o.eta_minutes),
        route_legs: parseRouteLegs(o.route_legs),
        route_revision: Number(o.route_revision || 0),
        waypoint_source: o.waypoint_source || 'customer',
        order_status: o.order_status,
        incident_location: {
          lat: Number(o.incident_lat),
          lng: Number(o.incident_lng),
        },
        incident_lat: Number(o.incident_lat),
        incident_lng: Number(o.incident_lng),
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
        COALESCE(p.customer_name, u.full_name) AS customer_name,
        COALESCE(p.customer_phone, u.phone_number) AS customer_phone,
        m.full_name AS mechanic_name, m.phone_number AS mechanic_phone,
        s.store_name,
        ST_Y(p.incident_location) AS incident_lat,
        ST_X(p.incident_location) AS incident_lng,
        ST_AsGeoJSON(p.incident_location) AS incident_geojson,
        ST_AsGeoJSON(p.route_line) AS route_geojson
      FROM pesanan_darurat p
      JOIN pelanggan u ON p.user_id = u.user_id
      JOIN mekanik m ON p.mechanic_id = m.mechanic_id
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
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        total_cost: Number(o.total_cost),
        total_km: o.total_km === null || o.total_km === undefined ? null : Number(o.total_km),
        eta_minutes: o.eta_minutes === null || o.eta_minutes === undefined ? null : Number(o.eta_minutes),
        route_legs: parseRouteLegs(o.route_legs),
        route_revision: Number(o.route_revision || 0),
        waypoint_source: o.waypoint_source || 'customer',
        order_status: o.order_status,
        incident_location: {
          lat: Number(o.incident_lat),
          lng: Number(o.incident_lng),
        },
        incident_lat: Number(o.incident_lat),
        incident_lng: Number(o.incident_lng),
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
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['PENDING', 'PROSES', 'SELESAI', 'BATAL'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status pesanan tidak valid. Pilih antara PENDING, PROSES, SELESAI, atau BATAL.',
      });
    }

    const [result] = await pool.query(
      'UPDATE pesanan_darurat SET order_status = ? WHERE order_id = ?',
      [status, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pesanan tidak ditemukan untuk diperbarui.',
      });
    }

    return res.json({
      success: true,
      message: `Status pesanan #${id} berhasil diubah menjadi ${status}.`,
      order_id: Number(id),
      status,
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
             ST_Y(p.incident_location) AS incident_lat,
             ST_X(p.incident_location) AS incident_lng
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
      'SELECT ST_Y(current_location) AS lat, ST_X(current_location) AS lng FROM mekanik WHERE mechanic_id = ?',
      [orderRow.mechanic_id]
    );
    const mechanicPoint = mechanicRows && mechanicRows.length > 0
      ? { lat: Number(mechanicRows[0].lat), lng: Number(mechanicRows[0].lng) }
      : { lat: -2.0645, lng: 106.0741 };

    let storePoint = null;
    let storeName = null;
    if (storeId !== null) {
      const [storeRows] = await pool.query(
        'SELECT store_name, ST_Y(location) AS lat, ST_X(location) AS lng, is_open FROM toko_sparepart WHERE store_id = ?',
        [storeId]
      );
      if (!storeRows || storeRows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Toko sparepart rekanan tidak ditemukan.',
        });
      }

      const storeRow = storeRows[0];
      const isOpen =
        storeRow.is_open === true ||
        storeRow.is_open === 1 ||
        String(storeRow.is_open).toLowerCase() === 'true';
      if (!isOpen) {
        return res.status(400).json({
          success: false,
          message: 'Toko sparepart sedang tutup. Pilih toko berstatus Buka atau gunakan stok posko.',
        });
      }

      storePoint = { lat: Number(storeRow.lat), lng: Number(storeRow.lng) };
      storeName = storeRow.store_name || null;
      if (![storePoint.lat, storePoint.lng].every(Number.isFinite)) {
        return res.status(400).json({
          success: false,
          message: 'Koordinat toko sparepart tidak valid.',
        });
      }
    }

    const calculation = await calculateWaypointRoute({
      mechanicPoint,
      incidentPoint,
      storePoint,
      zone: resolveZone(incidentPoint, MASTER_ZONES),
      issueType: orderRow.issue_type,
    });

    const routeLineWkt = formatWktLineString(calculation.routeCoordinates);
    const routeLegsJson = JSON.stringify(calculation.routeLegs);
    const nextRevision = Number(orderRow.route_revision || 0) + 1;

    // store_id = NULL sengaja dipertahankan sebagai penanda "stok posko"
    await pool.query(
      `UPDATE pesanan_darurat
       SET store_id = ?, route_line = ST_GeomFromText(?, 4326),
           total_km = ?, eta_minutes = ?, route_legs = ?, total_cost = ?,
           route_revision = ?, waypoint_source = 'mechanic', updated_at = CURRENT_TIMESTAMP
       WHERE order_id = ?`,
      [
        storeId,
        routeLineWkt,
        calculation.totalKm,
        calculation.etaMinutes,
        routeLegsJson,
        calculation.totalCost,
        nextRevision,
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
        store_id: storeId,
        store_name: storeName,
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
        total_cost: calculation.totalCost,
        zone_name: calculation.zoneName,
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
