// ============================================================================
// TITIKKUNCI ROAD ROUTING & MULTI-VARIABLE DISPATCH OPTIMIZER
// Mengikuti jaringan jalan peta nyata + bobot kepadatan, jarak & waktu tempuh
// ============================================================================

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const ROUTE_CACHE_TTL_MS = 5 * 60 * 1000; // Cache 5 menit agar hemat kuota & cepat di HP
const routeCache = new Map();

const isProPartner = (mechanic) =>
  Boolean(mechanic?.partner_plan === 'pro' || mechanic?.is_pro === true);

/**
 * Rumus Haversine dasar (km garis lurus) sebagai fallback & pra-seleksi kandidat
 */
export function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Evaluasi faktor kepadatan lalu lintas berdasarkan waktu WIB & koridor wilayah
 */
export function evaluateTrafficContext(lat, lng) {
  // Konversi jam saat ini ke WIB (UTC+7)
  const nowUtc = Date.now() + new Date().getTimezoneOffset() * 60000;
  const wibDate = new Date(nowUtc + 7 * 3600000);
  const hourFloat = wibDate.getHours() + wibDate.getMinutes() / 60;

  // Koridor pusat kota Pangkalpinang & Selindung cenderung lebih padat pada jam sibuk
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
    return {
      factor: 0.94,
      label: 'Sangat Lancar',
      level: 'low',
    };
  }

  return {
    factor: isUrbanCore ? 1.08 : 1.02,
    label: 'Lancar',
    level: 'low',
  };
}

function buildCacheKey(p1, p2) {
  return `${Number(p1.lat).toFixed(4)},${Number(p1.lng).toFixed(4)}->${Number(
    p2.lat
  ).toFixed(4)},${Number(p2.lng).toFixed(4)}`;
}

/**
 * Mengambil rute jalan terbaik (dari beberapa alternatif jalan) antara 2 titik koordinat
 */
export async function fetchOptimalRoadSegment(startPoint, endPoint, signal) {
  const sLat = Number(startPoint.lat);
  const sLng = Number(startPoint.lng);
  const eLat = Number(endPoint.lat);
  const eLng = Number(endPoint.lng);

  const cacheKey = buildCacheKey({ lat: sLat, lng: sLng }, { lat: eLat, lng: eLng });
  const cached = routeCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < ROUTE_CACHE_TTL_MS) {
    return cached.data;
  }

  const traffic = evaluateTrafficContext((sLat + eLat) / 2, (sLng + eLng) / 2);

  // OSRM memakai format longitude,latitude
  const url = `${OSRM_BASE_URL}/${sLng},${sLat};${eLng},${eLat}?overview=full&geometries=geojson&alternatives=true`;

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), 4000);

  const onExternalAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, { signal: timeoutController.signal });
    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const json = await response.json();
    if (json.code !== 'Ok' || !Array.isArray(json.routes) || json.routes.length === 0) {
      throw new Error('Rute jalan tidak ditemukan');
    }

    // Evaluasi setiap alternatif jalan berdasarkan kombinasi Waktu (berbobot kepadatan) + Jarak
    let bestCandidate = null;

    for (const route of json.routes) {
      const distanceKm = Math.max(0.05, parseFloat((route.distance / 1000).toFixed(2)));
      const rawDurationMin = route.duration / 60;
      const adjustedDurationMin = rawDurationMin * traffic.factor;

      // Skor komposit: 65% bobot waktu tempuh aktual + 35% bobot efisiensi jarak
      const score = adjustedDurationMin * 0.65 + distanceKm * 2.1 * 0.35;

      // Konversi GeoJSON [lng, lat] menjadi Leaflet [lat, lng]
      const rawCoords = Array.isArray(route.geometry?.coordinates)
        ? route.geometry.coordinates.map(([lng, lat]) => [
            parseFloat(lat.toFixed(6)),
            parseFloat(lng.toFixed(6)),
          ])
        : [];

      // Sambungkan titik pin exact ke ujung jalan terdekat agar tidak ada celah visual
      const snappedCoords =
        rawCoords.length >= 2
          ? [[sLat, sLng], ...rawCoords, [eLat, eLng]]
          : [
              [sLat, sLng],
              [eLat, eLng],
            ];

      if (!bestCandidate || score < bestCandidate.score) {
        bestCandidate = {
          coords: snappedCoords,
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

    routeCache.set(cacheKey, { timestamp: Date.now(), data: bestCandidate });
    if (routeCache.size > 200) {
      const oldestKey = routeCache.keys().next().value;
      if (oldestKey !== undefined) routeCache.delete(oldestKey);
    }
    return bestCandidate;
  } catch (err) {
    if (err.name === 'AbortError' && signal?.aborted) {
      throw err;
    }

    // Fallback tangguh jika sinyal HP sedang lemah / offline
    const fallbackKm = Math.max(
      0.1,
      parseFloat((calculateHaversineKm(sLat, sLng, eLat, eLng) * 1.28).toFixed(2))
    );
    const fallbackDuration = Math.max(2, Math.round(fallbackKm * 2.6 * traffic.factor));

    return {
      coords: [
        [sLat, sLng],
        [eLat, eLng],
      ],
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
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Menentukan Pos Montir & Jalur Jalan Paling Optimal (2-titik langsung atau 3-titik via Toko Onderdil)
 */
export async function findOptimalDispatchRoute({
  mechanics,
  incidentPoint,
  selectedStore = null,
  signal,
}) {
  const siagaPool = mechanics.filter((m) => !m.status || m.status === 'SIAGA');
  const candidatePool = siagaPool.length > 0 ? siagaPool : mechanics;

  // Guard: tidak ada kandidat montir -> kembalikan null agar pemanggil tidak crash.
  if (!Array.isArray(candidatePool) || candidatePool.length === 0) {
    return null;
  }

  // Pra-seleksi 3 posko terdekat agar hemat request seluler di HP
  const rankedCandidates = [...candidatePool]
    .map((m) => {
      const straightKm = selectedStore
        ? calculateHaversineKm(m.lat, m.lng, selectedStore.lat, selectedStore.lng) +
          calculateHaversineKm(
            selectedStore.lat,
            selectedStore.lng,
            incidentPoint.lat,
            incidentPoint.lng
          )
        : calculateHaversineKm(m.lat, m.lng, incidentPoint.lat, incidentPoint.lng);
      return { mech: m, straightKm };
    })
    .sort((a, b) => a.straightKm - b.straightKm)
    .slice(0, 3);

  // Jika mampir toko onderdil, hitung Leg 2 (Toko -> Titik Mogok) sekali saja untuk semua kandidat
  const storeToIncidentLeg = selectedStore
    ? await fetchOptimalRoadSegment(
        { lat: selectedStore.lat, lng: selectedStore.lng },
        incidentPoint,
        signal
      )
    : null;

  const evaluatedDispatches = await Promise.all(
    rankedCandidates.map(async ({ mech }) => {
      if (selectedStore && storeToIncidentLeg) {
        const mechToStoreLeg = await fetchOptimalRoadSegment(
          { lat: mech.lat, lng: mech.lng },
          { lat: selectedStore.lat, lng: selectedStore.lng },
          signal
        );

        const totalKm = parseFloat(
          (mechToStoreLeg.distanceKm + storeToIncidentLeg.distanceKm).toFixed(2)
        );
        // Tambah 3 menit waktu ambil sparepart di toko rekanan
        const etaMinutes = mechToStoreLeg.durationMin + storeToIncidentLeg.durationMin + 3;
        const combinedScore = mechToStoreLeg.score + storeToIncidentLeg.score;

        // Gabungkan koordinat jalan Leg 1 + Leg 2 tanpa duplikasi titik toko
        const combinedRouteLine = [
          ...mechToStoreLeg.coords,
          ...storeToIncidentLeg.coords.slice(1),
        ];

        return {
          mechanic: mech,
          totalKm,
          leg1Km: mechToStoreLeg.distanceKm,
          leg2Km: storeToIncidentLeg.distanceKm,
          etaMinutes,
          trafficLabel:
            mechToStoreLeg.trafficLevel === 'high' ||
            storeToIncidentLeg.trafficLevel === 'high'
              ? 'Padat Jam Sibuk'
              : storeToIncidentLeg.trafficLabel,
          trafficLevel:
            mechToStoreLeg.trafficLevel === 'high' ||
            storeToIncidentLeg.trafficLevel === 'high'
              ? 'high'
              : storeToIncidentLeg.trafficLevel,
          alternativesEvaluated:
            mechToStoreLeg.alternativesCount + storeToIncidentLeg.alternativesCount,
          isRoadSnapped:
            mechToStoreLeg.isRoadSnapped && storeToIncidentLeg.isRoadSnapped,
          routeLine: combinedRouteLine,
          routeLegs: {
            type: 'multi-stop',
            leg1Coords: mechToStoreLeg.coords,
            leg2Coords: storeToIncidentLeg.coords,
            mechanicPoint: [Number(mech.lat), Number(mech.lng)],
            storePoint: [Number(selectedStore.lat), Number(selectedStore.lng)],
            incidentPoint: [Number(incidentPoint.lat), Number(incidentPoint.lng)],
          },
          score: combinedScore,
        };
      }

      const directLeg = await fetchOptimalRoadSegment(
        { lat: mech.lat, lng: mech.lng },
        incidentPoint,
        signal
      );

      return {
        mechanic: mech,
        totalKm: directLeg.distanceKm,
        leg1Km: directLeg.distanceKm,
        leg2Km: 0,
        etaMinutes: directLeg.durationMin,
        trafficLabel: directLeg.trafficLabel,
        trafficLevel: directLeg.trafficLevel,
        alternativesEvaluated: directLeg.alternativesCount,
        isRoadSnapped: directLeg.isRoadSnapped,
        routeLine: directLeg.coords,
        routeLegs: {
          type: 'direct',
          leg1Coords: directLeg.coords,
          leg2Coords: [],
          mechanicPoint: [Number(mech.lat), Number(mech.lng)],
          storePoint: null,
          incidentPoint: [Number(incidentPoint.lat), Number(incidentPoint.lng)],
        },
        score: directLeg.score,
      };
    })
  );

  evaluatedDispatches.sort((a, b) => a.score - b.score);

  // Tie-break langganan B2B: MITRA PRO hanya didahulukan bila selisih jarak
  // antarposko sangat kecil (< 0.5 km). Adjacent swap menjaga sorting tetap
  // deterministik/transitif dan tidak mengubah hitungan OSRM/fallback.
  for (let i = 0; i < evaluatedDispatches.length - 1; i += 1) {
    const current = evaluatedDispatches[i];
    const next = evaluatedDispatches[i + 1];
    const distanceGap = Math.abs(
      Number(current.totalKm || 0) - Number(next.totalKm || 0)
    );
    if (
      distanceGap < 0.5 &&
      !isProPartner(current.mechanic) &&
      isProPartner(next.mechanic)
    ) {
      evaluatedDispatches[i] = next;
      evaluatedDispatches[i + 1] = current;
    }
  }

  return evaluatedDispatches[0];
}