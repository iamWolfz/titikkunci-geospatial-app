// ============================================================================
// TITIKKUNCI SERVER-SIDE ROUTING SERVICE (OSRM + Haversine Fallback)
// Dipakai saat montir mengubah titik singgah toko pada order aktif.
// ============================================================================

import {
  calculateDistanceSphere,
  isPointInPolygon,
} from '../utils/spatial.js';

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const OSRM_TIMEOUT_MS = 4000;

// Sama dengan ISSUE_OPTIONS di CustomerEmergency.jsx (fee jasa, belum termasuk part)
const ISSUE_FEES = {
  'Ban Bocor / Kempes': 25000,
  'Kelistrikan / Aki Mati': 30000,
  'Rantai / Rem Rusak': 30000,
  'Mesin Mogok / Busi': 40000,
  'Mogok Parah (Jasa Stut)': 50000,
};

/**
 * Faktor kepadatan lalu lintas WIB & koridor (mirror routingEngine.js frontend)
 */
function evaluateTrafficContext(lat, lng) {
  const nowUtc = Date.now() + new Date().getTimezoneOffset() * 60000;
  const wibDate = new Date(nowUtc + 7 * 3600000);
  const hourFloat = wibDate.getHours() + wibDate.getMinutes() / 60;
  const isUrbanCore = Number(lat) < -2.092 && Number(lng) > 106.095;

  if (hourFloat >= 6.5 && hourFloat <= 8.5) {
    return {
      factor: isUrbanCore ? 1.32 : 1.22,
      label: 'Padat Jam Berangkat',
      level: 'high',
    };
  }
  if (hourFloat >= 11.5 && hourFloat <= 13.5) {
    return {
      factor: isUrbanCore ? 1.22 : 1.14,
      label: 'Ramai Siang Hari',
      level: 'medium',
    };
  }
  if (hourFloat >= 16.0 && hourFloat <= 18.5) {
    return {
      factor: isUrbanCore ? 1.35 : 1.24,
      label: 'Padat Jam Pulang',
      level: 'high',
    };
  }
  if (hourFloat >= 22.0 || hourFloat < 5.0) {
    return { factor: 0.94, label: 'Sangat Lancar', level: 'low' };
  }

  return {
    factor: isUrbanCore ? 1.08 : 1.02,
    label: 'Lancar',
    level: 'low',
  };
}

/**
 * Ambil satu segmen jalan terbaik dari OSRM antara dua titik {lat, lng}.
 */
async function fetchOptimalRoadSegment(startPoint, endPoint) {
  const sLat = Number(startPoint.lat);
  const sLng = Number(startPoint.lng);
  const eLat = Number(endPoint.lat);
  const eLng = Number(endPoint.lng);
  const traffic = evaluateTrafficContext((sLat + eLat) / 2, (sLng + eLng) / 2);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);
  const url = `${OSRM_BASE_URL}/${sLng},${sLat};${eLng},${eLat}?overview=full&geometries=geojson&alternatives=true`;

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`OSRM HTTP ${response.status}`);

    const json = await response.json();
    if (json.code !== 'Ok' || !Array.isArray(json.routes) || json.routes.length === 0) {
      throw new Error('Rute jalan tidak ditemukan');
    }

    let bestCandidate = null;
    for (const route of json.routes) {
      const distanceKm = Math.max(0.05, parseFloat((route.distance / 1000).toFixed(2)));
      const adjustedDurationMin = (route.duration / 60) * traffic.factor;
      const score = adjustedDurationMin * 0.65 + distanceKm * 2.1 * 0.35;
      const rawCoords = Array.isArray(route.geometry?.coordinates)
        ? route.geometry.coordinates.map(([lng, lat]) => [
            parseFloat(Number(lat).toFixed(6)),
            parseFloat(Number(lng).toFixed(6)),
          ])
        : [];
      const coords = rawCoords.length >= 2
        ? [[sLat, sLng], ...rawCoords, [eLat, eLng]]
        : [[sLat, sLng], [eLat, eLng]];

      if (!bestCandidate || score < bestCandidate.score) {
        bestCandidate = {
          coords,
          distanceKm,
          durationMin: Math.max(1, Math.round(adjustedDurationMin)),
          trafficLabel: traffic.label,
          trafficLevel: traffic.level,
          alternativesCount: json.routes.length,
          score,
          isRoadSnapped: true,
        };
      }
    }

    return bestCandidate;
  } catch (error) {
    // Fallback tangguh bila OSRM tidak tersedia: Haversine x1.28
    const straightKm = calculateDistanceSphere(
      { lat: sLat, lng: sLng },
      { lat: eLat, lng: eLng }
    ) / 1000;
    const fallbackKm = Math.max(0.1, parseFloat((straightKm * 1.28).toFixed(2)));
    const fallbackDuration = Math.max(2, Math.round(fallbackKm * 2.6 * traffic.factor));

    return {
      coords: [[sLat, sLng], [eLat, eLng]],
      distanceKm: fallbackKm,
      durationMin: fallbackDuration,
      trafficLabel: traffic.label,
      trafficLevel: traffic.level,
      alternativesCount: 1,
      score: fallbackDuration * 0.65 + fallbackKm * 2.1 * 0.35,
      isRoadSnapped: false,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Tentukan zona geofence (4 poligon) dari titik mogok.
 * `zones` memakai format MASTER_ZONES: coords adalah [lat, lng].
 */
export function resolveZone(incidentPoint, zones = []) {
  for (const zone of zones) {
    const polygon = (zone.coords || []).map(([lat, lng]) => ({
      lat: Number(lat),
      lng: Number(lng),
    }));
    if (
      isPointInPolygon(
        { lat: Number(incidentPoint.lat), lng: Number(incidentPoint.lng) },
        polygon
      )
    ) {
      return zone;
    }
  }
  return null;
}

export function getIssueFee(issueType) {
  return ISSUE_FEES[String(issueType || '').trim()] || 0;
}

/**
 * Hitung ulang rute + tarif setelah waypoint toko diubah montir.
 *
 * @returns {{
 *   routeLine: Array<[number, number]>,       // [lat, lng] untuk Leaflet
 *   routeLegs: Object,
 *   routeCoordinates: Array<{lng: number, lat: number}>, // untuk WKT SRID 4326
 *   totalKm: number,
 *   etaMinutes: number,
 *   trafficLabel: string,
 *   trafficLevel: string,
 *   isRoadSnapped: boolean,
 *   totalCost: number,
 *   zoneName: string
 * }}
 */
export async function calculateWaypointRoute({
  mechanicPoint,
  incidentPoint,
  storePoint = null,
  zone,
  issueType,
}) {
  const mech = {
    lat: Number(mechanicPoint.lat),
    lng: Number(mechanicPoint.lng),
  };
  const incident = {
    lat: Number(incidentPoint.lat),
    lng: Number(incidentPoint.lng),
  };

  if (![mech.lat, mech.lng, incident.lat, incident.lng].every(Number.isFinite)) {
    throw new Error('Koordinat posko atau titik mogok tidak valid.');
  }

  const activeZone = zone || {
    id: 5,
    name: 'Zona Luar Koridor Utama Bangka',
    base_rate: 20000,
    rate_per_km: 4000,
  };

  let routeLine;
  let routeLegs;
  let totalKm;
  let etaMinutes;
  let trafficLabel;
  let trafficLevel;
  let isRoadSnapped;

  if (storePoint) {
    const store = {
      lat: Number(storePoint.lat),
      lng: Number(storePoint.lng),
    };
    if (![store.lat, store.lng].every(Number.isFinite)) {
      throw new Error('Koordinat toko sparepart tidak valid.');
    }

    const [mechToStore, storeToIncident] = await Promise.all([
      fetchOptimalRoadSegment(mech, store),
      fetchOptimalRoadSegment(store, incident),
    ]);

    totalKm = parseFloat((mechToStore.distanceKm + storeToIncident.distanceKm).toFixed(2));
    etaMinutes = mechToStore.durationMin + storeToIncident.durationMin + 3;
    trafficLevel =
      mechToStore.trafficLevel === 'high' || storeToIncident.trafficLevel === 'high'
        ? 'high'
        : storeToIncident.trafficLevel;
    trafficLabel = trafficLevel === 'high' ? 'Padat Jam Sibuk' : storeToIncident.trafficLabel;
    isRoadSnapped = mechToStore.isRoadSnapped && storeToIncident.isRoadSnapped;

    routeLine = [...mechToStore.coords, ...storeToIncident.coords.slice(1)];
    routeLegs = {
      type: 'multi-stop',
      leg1Coords: mechToStore.coords,
      leg2Coords: storeToIncident.coords,
      mechanicPoint: [mech.lat, mech.lng],
      storePoint: [store.lat, store.lng],
      incidentPoint: [incident.lat, incident.lng],
    };
  } else {
    const direct = await fetchOptimalRoadSegment(mech, incident);
    totalKm = direct.distanceKm;
    etaMinutes = direct.durationMin;
    trafficLabel = direct.trafficLabel;
    trafficLevel = direct.trafficLevel;
    isRoadSnapped = direct.isRoadSnapped;
    routeLine = direct.coords;
    routeLegs = {
      type: 'direct',
      leg1Coords: direct.coords,
      leg2Coords: [],
      mechanicPoint: [mech.lat, mech.lng],
      storePoint: null,
      incidentPoint: [incident.lat, incident.lng],
    };
  }

  const baseRate = Number(activeZone.base_rate) || 0;
  const ratePerKm = Number(activeZone.rate_per_km) || 0;
  const distanceCost = Math.round(totalKm * ratePerKm);
  const totalCost = baseRate + distanceCost + getIssueFee(issueType);

  return {
    routeLine,
    routeLegs,
    // WKT SRID 4326 mensyaratkan urutan (longitude latitude)
    routeCoordinates: routeLine.map(([lat, lng]) => ({ lng, lat })),
    totalKm,
    etaMinutes,
    trafficLabel,
    trafficLevel,
    isRoadSnapped,
    totalCost,
    zoneName: activeZone.name || 'Zona Luar Koridor Utama Bangka',
  };
}

export default {
  calculateWaypointRoute,
  resolveZone,
  getIssueFee,
};
