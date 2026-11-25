import pool from '../config/db.js';
import { formatWktPoint, formatWktLineString } from '../utils/spatial.js';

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
    const incidentPointWkt = formatWktPoint(numLat, numLng);

    // Fetch mechanic position to generate dispatch route line
    const [mechanicRows] = await pool.query(
      'SELECT ST_X(current_location) AS lat, ST_Y(current_location) AS lng FROM mekanik WHERE mechanic_id = ?',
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
    const routeCoordinates = [[mechanicLat, mechanicLng]];

    if (store_id) {
      const [storeRows] = await pool.query(
        'SELECT ST_X(location) AS lat, ST_Y(location) AS lng FROM toko_sparepart WHERE store_id = ?',
        [store_id]
      );
      if (storeRows && storeRows.length > 0) {
        routeCoordinates.push([Number(storeRows[0].lat), Number(storeRows[0].lng)]);
      }
    }

    routeCoordinates.push([numLat, numLng]);
    const routeLineWkt = formatWktLineString(routeCoordinates);

    const numericCost = parseFloat(total_cost) || 15000.0;

    // Insert into pesanan_darurat using ST_GeomFromText with SRID 4326
    const [result] = await pool.query(
      `
      INSERT INTO pesanan_darurat (
        user_id, mechanic_id, store_id, incident_location, route_line, total_cost,
        customer_name, customer_phone, issue_type, notes, order_status
      ) VALUES (
        ?, ?, ?, ST_GeomFromText(?, 4326), ST_GeomFromText(?, 4326), ?,
        ?, ?, ?, ?, 'PENDING'
      )
    `,
      [
        user_id,
        mechanic_id,
        store_id,
        incidentPointWkt,
        routeLineWkt,
        numericCost,
        cleanCustomerName,
        cleanCustomerPhone,
        issue_type,
        notes,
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
        store_id,
        issue_type,
        notes,
        total_cost: numericCost,
        order_status: 'PENDING',
        incident_location: { lat: numLat, lng: numLng },
        route_line: routeCoordinates,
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
        p.total_cost, p.order_status, p.created_at,
        p.issue_type, p.notes,
        COALESCE(p.customer_name, u.full_name) AS customer_name,
        COALESCE(p.customer_phone, u.phone_number) AS customer_phone,
        m.full_name AS mechanic_name, m.phone_number AS mechanic_phone,
        s.store_name,
        ST_X(p.incident_location) AS incident_lat,
        ST_Y(p.incident_location) AS incident_lng,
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
        store_id: o.store_id,
        store_name: o.store_name,
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        total_cost: Number(o.total_cost),
        order_status: o.order_status,
        incident_location: {
          lat: Number(o.incident_lat),
          lng: Number(o.incident_lng),
        },
        route_line: routeCoords,
        created_at: o.created_at,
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
        p.total_cost, p.order_status, p.created_at,
        p.issue_type, p.notes,
        COALESCE(p.customer_name, u.full_name) AS customer_name,
        COALESCE(p.customer_phone, u.phone_number) AS customer_phone,
        m.full_name AS mechanic_name, m.phone_number AS mechanic_phone,
        s.store_name,
        ST_X(p.incident_location) AS incident_lat,
        ST_Y(p.incident_location) AS incident_lng,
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
        store_id: o.store_id,
        store_name: o.store_name,
        issue_type: o.issue_type || 'Lainnya',
        notes: o.notes || '',
        total_cost: Number(o.total_cost),
        order_status: o.order_status,
        incident_location: {
          lat: Number(o.incident_lat),
          lng: Number(o.incident_lng),
        },
        route_line: routeCoords,
        created_at: o.created_at,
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

export default {
  createOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
};
