import pool from '../config/db.js';
import { formatWktPoint, calculateTariff } from '../utils/spatial.js';

/**
 * Get initial map layers: mechanics, sparepart shops, and geofence zones
 * GET /api/map/initial-data
 */
export const getInitialMapData = async (req, res) => {
  try {
    const [mechanics] = await pool.query(`
      SELECT 
        mechanic_id, full_name, phone_number, status_active,
        ST_X(current_location) AS lat,
        ST_Y(current_location) AS lng,
        ST_AsGeoJSON(current_location) AS location_geojson,
        created_at
      FROM mekanik
    `);

    const [stores] = await pool.query(`
      SELECT 
        store_id, store_name, address,
        ST_X(location) AS lat,
        ST_Y(location) AS lng,
        ST_AsGeoJSON(location) AS location_geojson
      FROM toko_sparepart
    `);

    const [zones] = await pool.query(`
      SELECT 
        zone_id, zone_name, base_rate, rate_per_km,
        ST_AsGeoJSON(boundary) AS boundary_geojson,
        ST_AsText(boundary) AS boundary_wkt,
        created_at
      FROM zona_geofence
    `);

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
        center: { lat: -2.0980, lng: 106.1080 },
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
 * Find nearest SIAGA mechanics (Supports Direct 2-Point & Multi-Point via Sparepart Store)
 * POST /api/emergency/nearest-mechanics
 */
export const getNearestMechanics = async (req, res) => {
  try {
    const { lat, lng, store_id = null } = req.body;

    if (lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat lokasi kejadian (lat, lng) harus disertakan.',
      });
    }

    const numericLat = parseFloat(lat);
    const numericLng = parseFloat(lng);
    const incidentPointWkt = formatWktPoint(numericLat, numericLng);

    let selectedStore = null;
    if (store_id) {
      const [storeRows] = await pool.query(
        'SELECT store_id, store_name, ST_X(location) AS lat, ST_Y(location) AS lng FROM toko_sparepart WHERE store_id = ? LIMIT 1',
        [Number(store_id)]
      );
      if (storeRows && storeRows.length > 0) {
        selectedStore = {
          id: storeRows[0].store_id,
          name: storeRows[0].store_name,
          lat: Number(storeRows[0].lat),
          lng: Number(storeRows[0].lng),
        };
      }
    }

    let rows = [];
    if (selectedStore) {
      const storePointWkt = formatWktPoint(selectedStore.lat, selectedStore.lng);
      const [multiRows] = await pool.query(
        `
        SELECT 
          mechanic_id, full_name, phone_number, status_active,
          ST_X(current_location) AS lat,
          ST_Y(current_location) AS lng,
          ROUND(ST_Distance_Sphere(current_location, ST_GeomFromText(?, 4326)) / 1000, 2) AS leg1_km,
          ROUND(ST_Distance_Sphere(ST_GeomFromText(?, 4326), ST_GeomFromText(?, 4326)) / 1000, 2) AS leg2_km,
          ROUND((
            ST_Distance_Sphere(current_location, ST_GeomFromText(?, 4326)) +
            ST_Distance_Sphere(ST_GeomFromText(?, 4326), ST_GeomFromText(?, 4326))
          ) / 1000, 2) AS distance_km
        FROM mekanik
        WHERE status_active = 'SIAGA'
        ORDER BY distance_km ASC
        `,
        [storePointWkt, storePointWkt, incidentPointWkt, storePointWkt, storePointWkt, incidentPointWkt]
      );
      rows = multiRows;
    } else {
      const [directRows] = await pool.query(
        `
        SELECT 
          mechanic_id, full_name, phone_number, status_active,
          ST_X(current_location) AS lat,
          ST_Y(current_location) AS lng,
          ROUND(ST_Distance_Sphere(current_location, ST_GeomFromText(?, 4326)) / 1000, 2) AS leg1_km,
          0 AS leg2_km,
          ROUND(ST_Distance_Sphere(current_location, ST_GeomFromText(?, 4326)) / 1000, 2) AS distance_km
        FROM mekanik
        WHERE status_active = 'SIAGA'
        ORDER BY distance_km ASC
        `,
        [incidentPointWkt, incidentPointWkt]
      );
      rows = directRows;
    }

    const mechanics = (rows || []).map((m) => {
      const mLat = Number(m.lat);
      const mLng = Number(m.lng);
      const routePoints = selectedStore
        ? [[mLat, mLng], [selectedStore.lat, selectedStore.lng], [numericLat, numericLng]]
        : [[mLat, mLng], [numericLat, numericLng]];

      return {
        id: m.mechanic_id,
        name: m.full_name,
        phone: m.phone_number,
        status: m.status_active,
        lat: mLat,
        lng: mLng,
        leg1_km: Number(m.leg1_km),
        leg2_km: Number(m.leg2_km),
        distance_km: Number(m.distance_km),
        route_points: routePoints,
      };
    });

    return res.json({
      success: true,
      incident_point: { lat: numericLat, lng: numericLng },
      selected_store: selectedStore,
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
    const numericDist = parseFloat(distance_km) || 0;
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
    let baseRate = 0;
    let ratePerKm = 0;
    let isWithinKnownZone = false;

    if (zones && zones.length > 0) {
      zoneResult = zones[0];
      baseRate = Number(zoneResult.base_rate);
      ratePerKm = Number(zoneResult.rate_per_km);
      isWithinKnownZone = true;
    }

    const tariff = isWithinKnownZone
      ? calculateTariff(numericDist, baseRate, ratePerKm)
      : { distanceKm: numericDist, baseRate: 0, ratePerKm: 0, distanceCost: 0, totalCost: 0 };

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
            is_supported: true,
          }
        : {
            id: null,
            name: 'Di Luar Jangkauan Layanan',
            base_rate: 0,
            rate_per_km: 0,
            is_supported: false,
          },
      tariff: {
        distance_km: tariff.distanceKm,
        base_rate: tariff.baseRate,
        rate_per_km: tariff.ratePerKm,
        distance_cost: tariff.distanceCost,
        total_cost: tariff.totalCost,
        formatted_total: isWithinKnownZone
          ? `Rp ${tariff.totalCost.toLocaleString('id-ID')}`
          : 'Tidak Terjangkau',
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