import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceSphere,
  calculateDistanceKm,
  isPointInPolygon,
  parseWktPoint,
  parseWktPolygon,
  parseWktLineString,
  formatWktPoint,
  calculateTariff,
} from './spatial.ts';

test('calculateDistanceSphere returns reasonable distance between Pangkalpinang and Balunijuk', () => {
  // Budi (Pangkalpinang): -2.128712, 106.113045
  // Hendra (Merawang/UBB): -2.082500, 106.102100
  const meters = calculateDistanceSphere(-2.128712, 106.113045, -2.082500, 106.102100);
  const km = calculateDistanceKm(-2.128712, 106.113045, -2.082500, 106.102100);

  // Approximate straight-line distance is ~5.27 km
  assert.ok(km > 5.0 && km < 5.5, `Expected km between 5.0 and 5.5, got ${km}`);
  assert.equal(Math.round(meters), Math.round(km * 1000));
});

test('isPointInPolygon correctly detects point inside Zona 1 (UBB & Balunijuk)', () => {
  // Zona 1 polygon from titikkunci_database.sql:
  // POLYGON((-2.070000 106.090000, -2.070000 106.115000, -2.092000 106.115000, -2.092000 106.090000, -2.070000 106.090000))
  const zona1Coords: [number, number][] = [
    [-2.070000, 106.090000],
    [-2.070000, 106.115000],
    [-2.092000, 106.115000],
    [-2.092000, 106.090000],
    [-2.070000, 106.090000],
  ];

  // Hendra at UBB: -2.082500, 106.102100 -> INSIDE
  const insidePoint = { lat: -2.082500, lng: 106.102100 };
  assert.equal(isPointInPolygon(insidePoint, zona1Coords), true);

  // Pangkalpinang city: -2.128712, 106.113045 -> OUTSIDE
  const outsidePoint = { lat: -2.128712, lng: 106.113045 };
  assert.equal(isPointInPolygon(outsidePoint, zona1Coords), false);
});

test('parseWktPoint parses MySQL POINT string properly', () => {
  const parsed = parseWktPoint('POINT(-2.128712 106.113045)');
  assert.notEqual(parsed, null);
  assert.equal(parsed?.lat, -2.128712);
  assert.equal(parsed?.lng, 106.113045);
});

test('parseWktPolygon and formatWktPoint work reversibly', () => {
  const wktPoly = 'POLYGON((-2.070000 106.090000, -2.070000 106.115000, -2.092000 106.115000))';
  const coords = parseWktPolygon(wktPoly);
  assert.equal(coords.length, 3);
  assert.deepEqual(coords[0], [-2.070000, 106.090000]);

  const pointStr = formatWktPoint(-2.0912, 106.1098);
  assert.equal(pointStr, 'POINT(-2.091200 106.109800)');
});

test('calculateTariff calculates transparent pricing with base and distance rates', () => {
  const tariff = calculateTariff(3.4, 8000, 2500);
  assert.equal(tariff.baseRate, 8000);
  assert.equal(tariff.distanceKm, 3.4);
  assert.equal(tariff.distanceCost, 3.4 * 2500); // 8500
  assert.equal(tariff.totalCost, 8000 + 8500); // 16500
});
