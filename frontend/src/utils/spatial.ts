/**
 * Spatial calculation utilities for TitikKunci GIS
 * Matches MySQL 8.0+ Spatial specifications (SRID 4326)
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export interface ZoneGeofence {
  zone_id: number;
  zone_name: string;
  base_rate: number;
  rate_per_km: number;
  polygon: [number, number][]; // [lat, lng][]
}

// Earth radius in meters according to WGS84 sphere / MySQL ST_Distance_Sphere default
export const EARTH_RADIUS_METERS = 6371008.8;

/**
 * Calculates spherical distance between two points in meters (equivalent to MySQL ST_Distance_Sphere).
 * @param lat1 Latitude of point 1
 * @param lon1 Longitude of point 1
 * @param lat2 Latitude of point 2
 * @param lon2 Longitude of point 2
 * @returns Distance in meters
 */
export function calculateDistanceSphere(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Calculates distance in kilometers between two points.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  return calculateDistanceSphere(lat1, lon1, lat2, lon2) / 1000;
}

/**
 * Checks if a point lies within a polygon using the Ray Casting algorithm (equivalent to MySQL ST_Contains).
 * Polygon coordinates are array of [lat, lng].
 */
export function isPointInPolygon(
  point: LatLng,
  polygon: [number, number][]
): boolean {
  let inside = false;
  const x = point.lat;
  const y = point.lng;
  const n = polygon.length;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];

    const intersect =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Parses MySQL WKT string POINT(lat lng) or POINT(x y)
 */
export function parseWktPoint(wkt: string): LatLng | null {
  if (!wkt) return null;
  const match = wkt.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i);
  if (!match) return null;
  return {
    lat: parseFloat(match[1]),
    lng: parseFloat(match[2]),
  };
}

/**
 * Parses MySQL WKT POLYGON coordinates into [lat, lng][]
 */
export function parseWktPolygon(wkt: string): [number, number][] {
  if (!wkt) return [];
  const match = wkt.match(/POLYGON\s*\(\s*\(([^)]+)\)\s*\)/i);
  if (!match) return [];
  const coordsStr = match[1];
  const pairs = coordsStr.split(',');
  return pairs.map((pair) => {
    const parts = pair.trim().split(/\s+/);
    return [parseFloat(parts[0]), parseFloat(parts[1])];
  });
}

/**
 * Parses MySQL WKT LINESTRING coordinates into [lat, lng][]
 */
export function parseWktLineString(wkt: string): [number, number][] {
  if (!wkt) return [];
  const match = wkt.match(/LINESTRING\s*\(([^)]+)\)/i);
  if (!match) return [];
  const coordsStr = match[1];
  const pairs = coordsStr.split(',');
  return pairs.map((pair) => {
    const parts = pair.trim().split(/\s+/);
    return [parseFloat(parts[0]), parseFloat(parts[1])];
  });
}

/**
 * Generates WKT POINT representation for MySQL ST_GeomFromText
 */
export function formatWktPoint(lat: number, lng: number): string {
  return `POINT(${lat.toFixed(6)} ${lng.toFixed(6)})`;
}

/**
 * Generates WKT LINESTRING representation for MySQL ST_GeomFromText
 */
export function formatWktLineString(points: [number, number][]): string {
  const coordStr = points.map((p) => `${p[0].toFixed(6)} ${p[1].toFixed(6)}`).join(', ');
  return `LINESTRING(${coordStr})`;
}

/**
 * Computes transparent emergency breakdown tariff
 */
export function calculateTariff(
  distanceKm: number,
  baseRate: number = 10000,
  ratePerKm: number = 3000
): {
  baseRate: number;
  ratePerKm: number;
  distanceKm: number;
  distanceCost: number;
  totalCost: number;
} {
  const roundedKm = Math.max(0.5, Math.round(distanceKm * 10) / 10);
  const distanceCost = Math.round(roundedKm * ratePerKm);
  const totalCost = Math.round(baseRate + distanceCost);
  return {
    baseRate,
    ratePerKm,
    distanceKm: roundedKm,
    distanceCost,
    totalCost,
  };
}
