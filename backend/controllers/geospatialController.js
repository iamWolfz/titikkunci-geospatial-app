import pool from '../config/db.js';
import { formatWktPoint, calculateTariff } from '../utils/spatial.js';

/**
 * Get initial map layers: mechanics, sparepart shops, and geofence zones
 * GET /api/map/initial-data
 * All spatial geometries parsed using ST_AsGeoJSON() and ST_X/ST_Y
 */
export const getInitialMapData = async (req, res) => {
  try {
    // 1. Fetch mechanics with coordinates parsed via ST_X, ST_Y and ST_AsGeoJSON
    const [mechanics] = await pool.query(`
      SELECT 
        mechanic_id, full_name, phone_number, status_active,
        ST_X(current_location) AS lat,
        ST_Y(current_location) AS lng,
        ST_AsGeoJSON(current_location) AS location_geojson,
        created_at
      FROM mekanik
    `);

    // 2. Fetch sparepart stores parsed via ST_X, ST_Y and ST_AsGeoJSON
    const [stores] = await pool.query(`
      SELECT 
        store_id, store_name, address,
        ST_X(location) AS lat,
        ST_Y(location) AS lng,
        ST_AsGeoJSON(location) AS location_geojson
      FROM toko_sparepart
    `);

    // 3. Fetch geofence polygons parsed via ST_AsGeoJSON and ST_AsText
    const [zones] = await pool.query(`
      SELECT 
        zone_id, zone_name, base_rate, rate_per_km,
        ST_AsGeoJSON(boundary) AS boundary_geojson,
        ST_AsText(boundary) AS boundary_wkt,
        created_at
      FROM zona_geofence
    `);

    // Format geometries cleanly for Leaflet rendering
    const formattedMechanics = (mechanics || []).map((m) => {
      let geojson = null;
      try {
        geojson = typeof m.location_geojson === 'string' ? JSON.parse(m.location_geojson) : m.location_geojson;
      } catch (e) {
        geojson = null;
      }
      return {
        id: m.mechanic_id,
        name: m.full_name,
        phone: m.phone_number,
        status: m.status_active,
        lat: Number(m.lat),
        lng: Number(m.lng),
        geojson,
      };
    });

    const formattedStores = (stores || []).map((s) => {
      let geojson = null;
      try {
        geojson = typeof s.location_geojson === 'string' ? JSON.parse(s.location_geojson) : s.location_geojson;
      } catch (e) {
        geojson = null;
      }
      return {
        id: s.store_id,
        name: s.store_name,
        address: s.address,
        lat: Number(s.lat),
        lng: Number(s.lng),
        geojson,
      };
    });

    const formattedZones = (zones || []).map((z) => {
      let geojson = null;
      try {
        geojson = typeof z.boundary_geojson === 'string' ? JSON.parse(z.boundary_geojson) : z.boundary_geojson;
      } catch (e) {
        geojson = null;
      }
      return {
        id: z.zone_id,
        name: z.zone_name,
        base_rate: Number(z.base_rate),
        rate_per_km: Number(z.rate_per_km),
        boundary_wkt: z.boundary_wkt,
        geojson,
      };
    });

    return res.json({
      success: true,
      data: {
        center: { lat: -2.115, lng: 106.111 }, // Pangkalpinang - Balunijuk center
        mechanics: formattedMechanics,
        stores: formattedStores,
        zones: formattedZones,
      },
    });
  } catch (error) {
    console.error('Error in getInitialMapData:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memuat data spasial peta awal.',
      error: error.message,
    });
  }
};

/**
 * Find nearest SIAGA mechanics based on incident coordinates
 * POST /api/emergency/nearest-mechanics
 * Uses MySQL ST_Distance_Sphere(current_location, ST_GeomFromText('POINT(lat lng)', 4326))
 */
export const getNearestMechanics = async (req, res) => {
  try {
    const { lat, lng } = req.body;

    if (lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat lokasi kejadian (lat, lng) harus disertakan.',
      });
    }

    const numericLat = parseFloat(lat);
    const numericLng = parseFloat(lng);
    const pointWkt = formatWktPoint(numericLat, numericLng);

    // SQL using ST_Distance_Sphere for geodesic distance
    const [rows] = await pool.query(
      `
      SELECT 
        mechanic_id, full_name, phone_number, status_active,
        ST_X(current_location) AS lat,
        ST_Y(current_location) AS lng,
        ROUND(ST_Distance_Sphere(current_location, ST_GeomFromText(?, 4326)) / 1000, 2) AS distance_km,
        ST_AsGeoJSON(current_location) AS location_geojson
      FROM mekanik
      WHERE status_active = 'SIAGA'
      ORDER BY distance_km ASC
    `,
      [pointWkt]
    );

    const mechanics = (rows || []).map((m) => ({
      id: m.mechanic_id,
      name: m.full_name,
      phone: m.phone_number,
      status: m.status_active,
      lat: Number(m.lat),
      lng: Number(m.lng),
      distance_km: Number(m.distance_km),
    }));

    return res.json({
      success: true,
      incident_point: { lat: numericLat, lng: numericLng },
      count: mechanics.length,
      mechanics,
    });
  } catch (error) {
    console.error('Error finding nearest mechanics:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mencari montir terdekat.',
      error: error.message,
    });
  }
};

/**
 * Check Geofence and compute dynamic tariff
 * POST /api/emergency/check-geofence
 * Uses ST_Contains(boundary, ST_GeomFromText('POINT(lat lng)', 4326))
 */
export const checkGeofence = async (req, res) => {
  try {
    const { lat, lng, distance_km = 1.0 } = req.body;

    if (lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat lokasi (lat, lng) wajib diisi untuk verifikasi zona geofence.',
      });
    }

    const numericLat = parseFloat(lat);
    const numericLng = parseFloat(lng);
    const numericDist = parseFloat(distance_km) || 1.0;
    const pointWkt = formatWktPoint(numericLat, numericLng);

    const [zones] = await pool.query(
      `
      SELECT 
        zone_id, zone_name, base_rate, rate_per_km,
        ST_Contains(boundary, ST_GeomFromText(?, 4326)) AS is_inside
      FROM zona_geofence
      WHERE ST_Contains(boundary, ST_GeomFromText(?, 4326)) = 1
      LIMIT 1
    `,
      [pointWkt, pointWkt]
    );

    let zoneResult = null;
    let baseRate = 10000;
    let ratePerKm = 3000;
    let isWithinKnownZone = false;

    if (zones && zones.length > 0) {
      zoneResult = zones[0];
      baseRate = Number(zoneResult.base_rate);
      ratePerKm = Number(zoneResult.rate_per_km);
      isWithinKnownZone = true;
    }

    const tariff = calculateTariff(numericDist, baseRate, ratePerKm);

    return res.json({
      success: true,
      point: { lat: numericLat, lng: numericLng },
      is_inside_geofence: isWithinKnownZone,
      zone: zoneResult
        ? {
            id: zoneResult.zone_id,
            name: zoneResult.zone_name,
            base_rate: baseRate,
            rate_per_km: ratePerKm,
          }
        : {
            id: null,
            name: 'Zona Luar Pangkalpinang (Standar)',
            base_rate: baseRate,
            rate_per_km: ratePerKm,
          },
      tariff: {
        distance_km: tariff.distanceKm,
        base_rate: tariff.baseRate,
        rate_per_km: tariff.ratePerKm,
        distance_cost: tariff.distanceCost,
        total_cost: tariff.totalCost,
        formatted_total: `Rp ${tariff.totalCost.toLocaleString('id-ID')}`,
      },
    });
  } catch (error) {
    console.error('Error checking geofence:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memverifikasi geofence.',
      error: error.message,
    });
  }
};

/**
 * Update mechanic status (SIAGA / SIBUK / OFFLINE)
 * PATCH /api/mechanics/:id/status
 */
export const updateMechanicStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowed = ['SIAGA', 'SIBUK', 'OFFLINE'];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status harus salah satu dari: SIAGA, SIBUK, atau OFFLINE.',
      });
    }

    await pool.query('UPDATE mekanik SET status_active = ? WHERE mechanic_id = ?', [status, id]);

    return res.json({
      success: true,
      message: `Status montir berhasil diubah menjadi ${status}.`,
      status,
    });
  } catch (error) {
    console.error('Error updating mechanic status:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status montir.',
      error: error.message,
    });
  }
};

export default {
  getInitialMapData,
  getNearestMechanics,
  checkGeofence,
  updateMechanicStatus,
};
