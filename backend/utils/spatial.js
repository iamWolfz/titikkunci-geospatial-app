/**
 * Utility Geospasial TitikKunci (Pure JavaScript)
 */

// Parse WKT POINT "POINT(106.123 2.123)" atau objek koordinat
export function parseWktPoint(wkt) {
  if (!wkt) return null;
  if (typeof wkt === 'object' && wkt.x !== undefined && wkt.y !== undefined) {
    return { lng: wkt.x, lat: wkt.y };
  }
  const match = String(wkt).match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)/i);
  if (!match) return null;
  return {
    lng: parseFloat(match[1]),
    lat: parseFloat(match[2])
  };
}

// Format koordinat ke WKT POINT
export function formatWktPoint(lng, lat) {
  if (typeof lng === 'object' && lng !== null) {
    lat = lng.lat;
    lng = lng.lng;
  }
  return `POINT(${lng} ${lat})`;
}

// Parse WKT POLYGON
export function parseWktPolygon(wkt) {
  if (!wkt) return [];
  if (Array.isArray(wkt)) return wkt;
  const coordsStr = String(wkt)
    .replace(/POLYGON\s*\(\(\s*/i, '')
    .replace(/\s*\)\)/, '');
  if (!coordsStr) return [];
  const pairs = coordsStr.split(/\s*,\s*/);
  return pairs.map(pair => {
    const [lng, lat] = pair.trim().split(/\s+/).map(Number);
    return { lng, lat };
  });
}

// Format ke WKT POLYGON
export function formatWktPolygon(points) {
  if (!Array.isArray(points) || points.length === 0) return 'POLYGON(())';
  const str = points.map(p => `${p.lng} ${p.lat}`).join(', ');
  return `POLYGON((${str}))`;
}

// Parse WKT LINESTRING
export function parseWktLineString(wkt) {
  if (!wkt) return [];
  if (Array.isArray(wkt)) return wkt;
  const coordsStr = String(wkt)
    .replace(/LINESTRING\s*\(\s*/i, '')
    .replace(/\s*\)/, '');
  if (!coordsStr) return [];
  const pairs = coordsStr.split(/\s*,\s*/);
  return pairs.map(pair => {
    const [lng, lat] = pair.trim().split(/\s+/).map(Number);
    return { lng, lat };
  });
}

// Format ke WKT LINESTRING
export function formatWktLineString(points) {
  if (!Array.isArray(points) || points.length === 0) return 'LINESTRING()';
  const str = points.map(p => `${p.lng} ${p.lat}`).join(', ');
  return `LINESTRING(${str})`;
}

// Algoritma Ray-Casting: Cek apakah titik koordinat berada di dalam Zona Geofence Polygon
export function isPointInPolygon(point, polygon) {
  if (!point || !polygon || !polygon.length) return false;
  const x = point.lng;
  const y = point.lat;
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng, yi = polygon[i].lat;
    const xj = polygon[j].lng, yj = polygon[j].lat;

    const intersect = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Hitung Jarak Geospasial Haversine antara dua titik koordinat (dalam meter)
export function calculateDistanceSphere(p1, p2) {
  if (!p1 || !p2) return 0;
  const lat1 = p1.lat || p1.y || 0;
  const lon1 = p1.lng || p1.x || 0;
  const lat2 = p2.lat || p2.y || 0;
  const lon2 = p2.lng || p2.x || 0;

  const R = 6371e3; // Radius bumi dalam meter
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

// Hitung estimasi tarif panggilan montir darurat berdasarkan jarak (Km)
export function calculateTariff(distanceKm, baseRate = 15000, ratePerKm = 3000) {
  const dist = Math.max(0, distanceKm || 0);
  return Math.round(baseRate + dist * ratePerKm);
}