import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  Layers,
  ZoomIn,
  ZoomOut,
  LocateFixed,
  Info,
  X,
  Lock,
  Navigation,
} from 'lucide-react';

const POPUP_OPTIONS = {
  autoPan: true,
  autoPanPaddingTopLeft: [20, 75],
  autoPanPaddingBottomRight: [160, 70],
  maxWidth: 250,
};

function parseWktPolygon(wkt) {
  if (!wkt) return [];
  try {
    const match = wkt.match(/\(\(([^)]+)\)\)/);
    if (!match) return [];
    return match[1]
      .split(',')
      .map((pair) => {
        const parts = pair.trim().split(/\s+/).map(Number);
        if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;

        let lat, lng;
        if (Math.abs(parts[0]) > Math.abs(parts[1])) {
          lng = parts[0];
          lat = parts[1];
        } else {
          lat = parts[0];
          lng = parts[1];
        }
        return [lat, lng];
      })
      .filter(Boolean);
  } catch (err) {
    console.error('Gagal parse WKT polygon:', err);
    return [];
  }
}

function createCustomIcon(type, status = '') {
  let bgClass = 'bg-blue-600';
  let svgContent = '';
  let badgeHtml = '';

  if (type === 'mechanic') {
    const isSiaga = status === 'SIAGA' || status === 'Available' || !status;
    bgClass = isSiaga
      ? 'bg-emerald-600 border-emerald-200'
      : 'bg-amber-600 border-amber-200';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
      </svg>
    `;
    if (isSiaga) {
      badgeHtml = `<span class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white shadow-sm"></span>`;
    }
  } else if (type === 'store') {
    bgClass = 'bg-blue-600 border-blue-200';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
        <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
        <path d="M2 7h20"></path>
      </svg>
    `;
  } else if (type === 'incident') {
    bgClass = 'bg-red-600 border-red-200';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path>
        <circle cx="12" cy="10" r="2.5"></circle>
      </svg>
    `;
    badgeHtml = `
      <span class="absolute -bottom-1 -right-1 bg-amber-400 text-slate-900 rounded-full px-1 text-[9px] font-black leading-tight border border-white shadow-sm">SOS</span>
    `;
  }

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div class="relative flex items-center justify-center will-change-transform">
        ${badgeHtml}
        <div class="w-10 h-10 ${bgClass} rounded-xl flex items-center justify-center shadow-lg border-2">
          ${svgContent}
        </div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
}

function createStepBadgeIcon(stepNumber, label, variant = 'emerald', offsetY = -30) {
  const palette = {
    emerald: 'bg-emerald-700 text-white border-emerald-200',
    blue: 'bg-blue-700 text-white border-blue-200',
    red: 'bg-red-700 text-white border-red-200',
  };
  const cls = palette[variant] || palette.emerald;

  return L.divIcon({
    className: 'custom-route-step-badge',
    html: `
      <div style="transform: translate(-50%, ${offsetY}px); pointer-events: none;" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap shadow-md border ${cls}">
        <span class="w-3.5 h-3.5 rounded-full bg-white text-slate-900 flex items-center justify-center text-[9px] font-black">${stepNumber}</span>
        <span>${label}</span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

const DEFAULT_ZONES = [
  {
    id: 1,
    name: 'Zona 1 - Kampus UBB & Balunijuk',
    base_rate: 10000,
    rate_per_km: 3000,
    coords: [
      [-2.077484, 106.085577],
      [-2.060903, 106.088333],
      [-2.050791, 106.081812],
      [-2.049442, 106.075067],
      [-2.033712, 106.054155],
      [-2.054611, 106.054604],
      [-2.066072, 106.032118],
      [-2.076633, 106.027396],
      [-2.085708, 106.041933],
    ],
  },
  {
    id: 2,
    name: 'Zona 2 - Jalur Lintas Selindung-Pangkalpinang',
    base_rate: 15000,
    rate_per_km: 3500,
    coords: [
      [-2.056544, 106.131487],
      [-2.084583, 106.159203],
      [-2.131428, 106.183154],
      [-2.151943, 106.179048],
      [-2.161175, 106.155097],
      [-2.150234, 106.095902],
      [-2.133137, 106.085980],
      [-2.113648, 106.040814],
      [-2.079454, 106.042183],
      [-2.067828, 106.059975],
      [-2.076719, 106.074346],
      [-2.077745, 106.089401],
      [-2.082190, 106.103430],
      [-2.056202, 106.131830],
    ],
  },
];

const DEFAULT_MECHANICS = [
  { id: 1, name: 'Pos Montir 1 - Balunijuk UBB (BSM)', lat: -2.064500, lng: 106.074100, status: 'SIAGA', phone: '0812-7182-9301' },
  { id: 2, name: 'Pos Montir 2 - Selindung Baru (Wong Kito)', lat: -2.097500, lng: 106.108200, status: 'SIAGA', phone: '0813-6890-4412' },
  { id: 3, name: 'Pos Montir 3 - Gabek Dua (Ahiung)', lat: -2.099000, lng: 106.109500, status: 'SIAGA', phone: '0821-7526-1096' },
  { id: 4, name: 'Pos Montir 4 - Pangkalpinang Pusat (Adil)', lat: -2.124000, lng: 106.111500, status: 'SIAGA', phone: '0812-7499-6753' },
];

const DEFAULT_STORES = [
  { id: 1, name: 'Toko Sparepart Balunijuk (Ko Afong)', lat: -2.064200, lng: 106.073000, address: 'Jl. Raya Balunijuk (Depan Apotik Fikri)' },
  { id: 2, name: 'Honda Babel Partshop Selindung', lat: -2.098200, lng: 106.107800, address: 'Jl. Raya Pangkalpinang - Sungailiat' },
  { id: 3, name: 'Cahaya Jaya Motor Semabung', lat: -2.138500, lng: 106.128000, address: 'Jl. Depati Hamzah No.3A, Semabung Baru' },
];

export default function EmergencyMap({
  incidentPoint,
  onIncidentPointChange,
  mechanics = [],
  stores = [],
  zones = [],
  routeLine = [],
  routeLegs = null,
  isRouting = false,
  isDraggable = true,
  height = '460px',
  activeOrder = null,
  showControls = true,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const incidentMarkerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const mechanicsLayerRef = useRef(null);
  const storesLayerRef = useRef(null);
  const zonesLayerRef = useRef(null);
  const lastFittedOrderIdRef = useRef(null);

  const isDraggableRef = useRef(isDraggable);
  const onIncidentPointChangeRef = useRef(onIncidentPointChange);

  useEffect(() => {
    isDraggableRef.current = isDraggable;
    onIncidentPointChangeRef.current = onIncidentPointChange;
  }, [isDraggable, onIncidentPointChange]);

  const [visibleLayers, setVisibleLayers] = useState({
    zones: true,
    mechanics: true,
    stores: true,
  });

  const [showZoneRates, setShowZoneRates] = useState(false);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState('');

  const defaultCenter = [-2.0960, 106.0980];
  const effectiveRouteLegs = routeLegs || activeOrder?.route_legs || null;
  const isMultiStopRoute =
    effectiveRouteLegs?.type === 'multi-stop' ||
    (!effectiveRouteLegs && Array.isArray(routeLine) && routeLine.length === 3);

  const displayZones = zones && zones.length > 0 ? zones : DEFAULT_ZONES;

  // Initialize Leaflet Map dengan tapTolerance optimal untuk layar sentuh HP
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const initialCenter = incidentPoint ? [incidentPoint.lat, incidentPoint.lng] : defaultCenter;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 14,
      zoomControl: false,
      tap: true,
      tapTolerance: 15,
      zoomAnimation: true,
      markerZoomAnimation: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      keepBuffer: 4,
      updateWhenZooming: false,
      attribution: '&copy; OpenStreetMap | TitikKunci',
    }).addTo(map);

    zonesLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    storesLayerRef.current = L.layerGroup().addTo(map);
    mechanicsLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (onIncidentPointChangeRef.current && isDraggableRef.current) {
        onIncidentPointChangeRef.current({
          lat: parseFloat(e.latlng.lat.toFixed(6)),
          lng: parseFloat(e.latlng.lng.toFixed(6)),
        });
      }
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Incident Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!incidentPoint) {
      if (incidentMarkerRef.current) {
        map.removeLayer(incidentMarkerRef.current);
        incidentMarkerRef.current = null;
      }
      return;
    }

    const pos = [incidentPoint.lat, incidentPoint.lng];

    if (!incidentMarkerRef.current) {
      const marker = L.marker(pos, {
        icon: createCustomIcon('incident'),
        draggable: isDraggable,
        autoPan: true,
        zIndexOffset: 1000,
      }).addTo(map);

      marker.on('dragend', (e) => {
        const newPos = e.target.getLatLng();
        if (onIncidentPointChangeRef.current) {
          onIncidentPointChangeRef.current({
            lat: parseFloat(newPos.lat.toFixed(6)),
            lng: parseFloat(newPos.lng.toFixed(6)),
          });
        }
      });

      incidentMarkerRef.current = marker;
    } else {
      incidentMarkerRef.current.setLatLng(pos);
      if (incidentMarkerRef.current.dragging) {
        isDraggable
          ? incidentMarkerRef.current.dragging.enable()
          : incidentMarkerRef.current.dragging.disable();
      }
    }
  }, [incidentPoint, isDraggable]);

  // Render Geofence Zones (interactive: false agar sentuhan langsung tembus ke peta)
  useEffect(() => {
    if (!zonesLayerRef.current) return;
    zonesLayerRef.current.clearLayers();

    if (!visibleLayers.zones) return;

    displayZones.forEach((zone) => {
      let latLngs = [];

      if (zone.coords) {
        latLngs = zone.coords;
      } else if (zone.boundary_wkt) {
        latLngs = parseWktPolygon(zone.boundary_wkt);
      } else if (zone.geojson && zone.geojson.coordinates) {
        latLngs = zone.geojson.coordinates[0].map((coord) => [coord[1], coord[0]]);
      }

      if (latLngs.length > 0) {
        const zoneName = zone.name || zone.nama || 'Zona Geofence';
        const isZona1 = zoneName.includes('Zona 1') || zone.id === 1;
        const color = isZona1 ? '#059669' : '#2563eb';
        const fillColor = isZona1 ? '#10b981' : '#3b82f6';

        const polygon = L.polygon(latLngs, {
          color,
          weight: 2,
          opacity: 0.75,
          fillColor,
          fillOpacity: 0.12,
          dashArray: '4, 6',
          interactive: false,
        });

        zonesLayerRef.current.addLayer(polygon);
      }
    });
  }, [zones, visibleLayers.zones]);

  // Render Sparepart Stores
  useEffect(() => {
    if (!storesLayerRef.current) return;
    storesLayerRef.current.clearLayers();

    if (!visibleLayers.stores) return;

    const displayStores = stores && stores.length > 0 ? stores : DEFAULT_STORES;

    displayStores.forEach((store) => {
      const lat = parseFloat(store.lat || store.latitude || store.pos_lat);
      const lng = parseFloat(store.lng || store.longitude || store.pos_lng);

      if (isNaN(lat) || isNaN(lng)) return;

      const storeName = store.name || store.nama || 'Toko Sparepart';
      const storeAddress = store.address || store.alamat || 'Pangkalpinang - Balunijuk';

      const marker = L.marker([lat, lng], {
        icon: createCustomIcon('store'),
      });

      marker.bindPopup(
        `
        <div class="p-1.5 font-sans max-w-xs">
          <div class="font-bold text-blue-700 text-xs mb-1">${storeName}</div>
          <p class="text-[11px] text-slate-600 leading-relaxed">${storeAddress}</p>
        </div>
        `,
        POPUP_OPTIONS
      );

      storesLayerRef.current.addLayer(marker);
    });
  }, [stores, visibleLayers.stores]);

  // Render Mechanics
  useEffect(() => {
    if (!mechanicsLayerRef.current) return;
    mechanicsLayerRef.current.clearLayers();

    if (!visibleLayers.mechanics) return;

    const displayMechanics = mechanics && mechanics.length > 0 ? mechanics : DEFAULT_MECHANICS;

    displayMechanics.forEach((mech) => {
      const lat = parseFloat(mech.lat || mech.latitude || mech.pos_lat);
      const lng = parseFloat(mech.lng || mech.longitude || mech.pos_lng);

      if (isNaN(lat) || isNaN(lng)) return;

      const mechName = mech.name || mech.nama || 'Pos Montir Siaga';
      const mechStatus = mech.status || 'SIAGA';
      const mechPhone = mech.phone || mech.no_hp || '0812-7182-9301';
      const isSiaga = mechStatus === 'SIAGA' || mechStatus === 'Available';

      const marker = L.marker([lat, lng], {
        icon: createCustomIcon('mechanic', mechStatus),
      });

      marker.bindPopup(
        `
        <div class="p-1.5 font-sans">
          <div class="flex items-center justify-between gap-2 mb-1">
            <span class="font-bold text-xs text-slate-900">${mechName}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
              isSiaga
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-amber-100 text-amber-800 border border-amber-300'
            }">
              ${mechStatus}
            </span>
          </div>
          <div class="text-xs text-slate-600">
            WA: <strong class="text-slate-800">${mechPhone}</strong>
          </div>
        </div>
        `,
        POPUP_OPTIONS
      );

      mechanicsLayerRef.current.addLayer(marker);
    });
  }, [mechanics, visibleLayers.mechanics]);

  // Render Road-Snapped Polyline Route (Direct maupun Multi-Stop via Toko Onderdil)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !routeGroup) return;

    routeGroup.clearLayers();

    const hasDirectLine = Array.isArray(routeLine) && routeLine.length >= 2;
    const hasLegStruct =
      effectiveRouteLegs &&
      Array.isArray(effectiveRouteLegs.leg1Coords) &&
      effectiveRouteLegs.leg1Coords.length >= 2;

    if (!hasDirectLine && !hasLegStruct) {
      lastFittedOrderIdRef.current = null;
      return;
    }

    const boundsPoints = [];

    if (
      effectiveRouteLegs?.type === 'multi-stop' &&
      Array.isArray(effectiveRouteLegs.leg1Coords) &&
      effectiveRouteLegs.leg1Coords.length >= 2 &&
      Array.isArray(effectiveRouteLegs.leg2Coords) &&
      effectiveRouteLegs.leg2Coords.length >= 2
    ) {
      const leg1Coords = effectiveRouteLegs.leg1Coords;
      const leg2Coords = effectiveRouteLegs.leg2Coords;
      const pMech = effectiveRouteLegs.mechanicPoint || leg1Coords[0];
      const pStore =
        effectiveRouteLegs.storePoint || leg1Coords[leg1Coords.length - 1];
      const pIncident =
        effectiveRouteLegs.incidentPoint || leg2Coords[leg2Coords.length - 1];

      const leg1Shadow = L.polyline(leg1Coords, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });
      const leg1Line = L.polyline(leg1Coords, {
        color: '#0284c7',
        weight: 5,
        opacity: 0.95,
        dashArray: '8, 7',
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });

      const leg2Shadow = L.polyline(leg2Coords, {
        color: '#ffffff',
        weight: 9,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });
      const leg2Line = L.polyline(leg2Coords, {
        color: '#dc2626',
        weight: 5.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });

      const storePulseRing = L.circleMarker(pStore, {
        radius: 16,
        color: '#0284c7',
        weight: 2.5,
        fillColor: '#38bdf8',
        fillOpacity: 0.25,
        interactive: false,
      });

      const step1Badge = L.marker(pMech, {
        icon: createStepBadgeIcon(1, 'Pos Montir', 'emerald', -32),
        interactive: false,
        zIndexOffset: 1200,
      });
      const step2Badge = L.marker(pStore, {
        icon: createStepBadgeIcon(2, 'Singgah Toko Part', 'blue', 24),
        interactive: false,
        zIndexOffset: 1200,
      });
      const step3Badge = L.marker(pIncident, {
        icon: createStepBadgeIcon(3, 'Titik Mogok', 'red', -34),
        interactive: false,
        zIndexOffset: 1200,
      });

      routeGroup.addLayer(leg1Shadow);
      routeGroup.addLayer(leg1Line);
      routeGroup.addLayer(leg2Shadow);
      routeGroup.addLayer(leg2Line);
      routeGroup.addLayer(storePulseRing);
      routeGroup.addLayer(step1Badge);
      routeGroup.addLayer(step2Badge);
      routeGroup.addLayer(step3Badge);

      boundsPoints.push(...leg1Coords, ...leg2Coords);
    } else if (!effectiveRouteLegs && Array.isArray(routeLine) && routeLine.length === 3) {
      // Kompatibilitas mundur untuk format 3-titik lama
      const [pMech, pStore, pIncident] = routeLine;

      const leg1Shadow = L.polyline([pMech, pStore], {
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
        interactive: false,
      });
      const leg1Line = L.polyline([pMech, pStore], {
        color: '#0284c7',
        weight: 5,
        opacity: 0.95,
        dashArray: '8, 7',
        interactive: false,
      });
      const leg2Shadow = L.polyline([pStore, pIncident], {
        color: '#ffffff',
        weight: 9,
        opacity: 0.9,
        interactive: false,
      });
      const leg2Line = L.polyline([pStore, pIncident], {
        color: '#dc2626',
        weight: 5.5,
        opacity: 0.95,
        interactive: false,
      });

      routeGroup.addLayer(leg1Shadow);
      routeGroup.addLayer(leg1Line);
      routeGroup.addLayer(leg2Shadow);
      routeGroup.addLayer(leg2Line);
      routeGroup.addLayer(
        L.marker(pMech, {
          icon: createStepBadgeIcon(1, 'Pos Montir', 'emerald', -32),
          interactive: false,
          zIndexOffset: 1200,
        })
      );
      routeGroup.addLayer(
        L.marker(pStore, {
          icon: createStepBadgeIcon(2, 'Singgah Toko Part', 'blue', 24),
          interactive: false,
          zIndexOffset: 1200,
        })
      );
      routeGroup.addLayer(
        L.marker(pIncident, {
          icon: createStepBadgeIcon(3, 'Titik Mogok', 'red', -34),
          interactive: false,
          zIndexOffset: 1200,
        })
      );

      boundsPoints.push(pMech, pStore, pIncident);
    } else {
      // Rute Langsung Mengikuti Jalan Raya
      const directCoords =
        hasLegStruct && effectiveRouteLegs.leg1Coords.length >= 2
          ? effectiveRouteLegs.leg1Coords
          : routeLine;
      const pMech = effectiveRouteLegs?.mechanicPoint || directCoords[0];
      const pIncident =
        effectiveRouteLegs?.incidentPoint || directCoords[directCoords.length - 1];

      const directShadow = L.polyline(directCoords, {
        color: '#ffffff',
        weight: 9,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });
      const directLine = L.polyline(directCoords, {
        color: '#dc2626',
        weight: 5.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });

      const step1Badge = L.marker(pMech, {
        icon: createStepBadgeIcon(1, 'Pos Montir', 'emerald', -32),
        interactive: false,
        zIndexOffset: 1200,
      });
      const step2Badge = L.marker(pIncident, {
        icon: createStepBadgeIcon(2, 'Titik Mogok', 'red', -34),
        interactive: false,
        zIndexOffset: 1200,
      });

      routeGroup.addLayer(directShadow);
      routeGroup.addLayer(directLine);
      routeGroup.addLayer(step1Badge);
      routeGroup.addLayer(step2Badge);

      boundsPoints.push(...directCoords);
    }

    const currentOrderKey = activeOrder?.order_id ?? null;
    if (
      currentOrderKey &&
      lastFittedOrderIdRef.current !== currentOrderKey &&
      boundsPoints.length >= 2
    ) {
      try {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [60, 60], maxZoom: 15 });
        lastFittedOrderIdRef.current = currentOrderKey;
      } catch (e) {
        // ignore bounds error
      }
    } else if (!currentOrderKey) {
      lastFittedOrderIdRef.current = null;
    }
  }, [routeLine, routeLegs, activeOrder]);

  const handlePresetLocate = (presetName) => {
    if (!mapInstanceRef.current) return;
    let target = defaultCenter;
    if (presetName === 'ubb') {
      target = [-2.065500, 106.074500];
    } else if (presetName === 'selindung') {
      target = [-2.098000, 106.108000];
    } else if (presetName === 'alunalun') {
      target = [-2.124000, 106.111500];
    }

    mapInstanceRef.current.flyTo(target, 15, { duration: 0.7 });
    if (onIncidentPointChangeRef.current && isDraggableRef.current) {
      onIncidentPointChangeRef.current({ lat: target[0], lng: target[1] });
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setGpsFeedback('Browser tidak mendukung GPS otomatis.');
      setTimeout(() => setGpsFeedback(''), 3000);
      return;
    }

    setLocatingGps(true);
    setGpsFeedback('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));

        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([lat, lng], 16, { duration: 0.75 });
        }
        if (onIncidentPointChangeRef.current && isDraggableRef.current) {
          onIncidentPointChangeRef.current({ lat, lng });
        }
        setGpsFeedback('Titik mogok dikunci ke GPS HP Anda.');
        setTimeout(() => setGpsFeedback(''), 2800);
      },
      () => {
        setLocatingGps(false);
        setGpsFeedback('Izin lokasi HP nonaktif. Cukup tap langsung titik jalan di peta.');
        setTimeout(() => setGpsFeedback(''), 3500);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleZoom = (delta) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setZoom(mapInstanceRef.current.getZoom() + delta);
  };

  const handleRecenter = () => {
    if (!mapInstanceRef.current) return;
    const center = incidentPoint ? [incidentPoint.lat, incidentPoint.lng] : defaultCenter;
    mapInstanceRef.current.flyTo(center, 15, { duration: 0.65 });
  };

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden shadow-lg border border-slate-200/80 bg-slate-100"
      style={{ height }}
    >
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top Bar: Pintasan Lokasi Cepat & Status Kunci */}
      <div className="absolute top-3 left-3 right-14 z-[800] flex flex-wrap items-center gap-1.5 pointer-events-none">
        {!isDraggable && activeOrder ? (
          <div className="pointer-events-auto bg-amber-950/95 text-amber-200 border border-amber-600/70 px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-md flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Titik Terkunci (Pesanan #{activeOrder.order_id} Berjalan)</span>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-1 bg-white/95 px-2.5 py-1.5 rounded-xl shadow-md border border-slate-200 text-xs text-slate-700 max-w-full overflow-x-auto">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 whitespace-nowrap">
              Area:
            </span>
            <button
              type="button"
              onClick={() => handlePresetLocate('ubb')}
              className="px-2 py-0.5 rounded-md hover:bg-emerald-50 hover:text-emerald-700 transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              Kampus UBB
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={() => handlePresetLocate('selindung')}
              className="px-2 py-0.5 rounded-md hover:bg-blue-50 hover:text-blue-700 transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              Selindung
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={() => handlePresetLocate('alunalun')}
              className="px-2 py-0.5 rounded-md hover:bg-amber-50 hover:text-amber-700 transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              Pusat Kota
            </button>
          </div>
        )}

        {isRouting && (
          <div className="pointer-events-none bg-slate-900/90 text-emerald-300 border border-emerald-700/60 px-2.5 py-1 rounded-xl text-[11px] font-semibold shadow-md flex items-center gap-1.5">
            <Navigation className="w-3 h-3 animate-pulse" />
            <span>Mengoptimalkan jalur jalan...</span>
          </div>
        )}
      </div>

      {/* Toast Feedback GPS */}
      {gpsFeedback && (
        <div className="absolute top-14 left-3 z-[850] bg-slate-900/95 text-white text-[11px] font-medium px-3 py-1.5 rounded-xl shadow-lg border border-slate-700 pointer-events-none">
          {gpsFeedback}
        </div>
      )}

      {/* Ringkasan Tarif Zona */}
      {showZoneRates && (
        <div className="absolute bottom-24 sm:bottom-14 left-3 z-[850] w-72 max-w-[calc(100%-24px)] bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-slate-200 p-3.5 text-slate-900 pointer-events-auto">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
            <span className="font-extrabold text-xs text-slate-900">
              Daftar Tarif Dasar per Zona
            </span>
            <button
              type="button"
              onClick={() => setShowZoneRates(false)}
              className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Tutup daftar tarif"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5 text-[11px]">
            {displayZones.map((z) => {
              const isZ1 = Number(z.id) === 1;
              return (
                <div
                  key={z.id}
                  className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5"
                >
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isZ1 ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}
                    ></span>
                    <span>{z.name}</span>
                  </div>
                  <div className="text-slate-600 pl-4">
                    Dasar:{' '}
                    <strong>Rp {Number(z.base_rate || 10000).toLocaleString('id-ID')}</strong>{' '}
                    • Jarak:{' '}
                    <strong>Rp {Number(z.rate_per_km || 3000).toLocaleString('id-ID')}/km</strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Right Controls: Zoom, Center & Layer Toggle */}
      {showControls && (
        <div className="absolute top-3 right-3 z-[800] flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="bg-white/95 rounded-xl shadow-md border border-slate-200 p-1 flex flex-col divide-y divide-slate-100">
            <button
              type="button"
              onClick={() => handleZoom(1)}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 transition-colors"
              title="Perbesar Peta"
              aria-label="Perbesar Peta"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-1)}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 transition-colors"
              title="Perkecil Peta"
              aria-label="Perkecil Peta"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRecenter}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 transition-colors"
              title="Fokus ke Pin Merah"
              aria-label="Fokus ke Pin Merah"
            >
              <Compass className="w-4 h-4 text-red-600" />
            </button>
            <button
              type="button"
              onClick={() => setMobileLayersOpen((prev) => !prev)}
              className={`p-2 rounded-lg transition-colors ${
                mobileLayersOpen
                  ? 'bg-slate-900 text-white'
                  : 'hover:bg-slate-100 text-slate-700'
              }`}
              title="Filter Lapisan Peta"
              aria-label="Filter Lapisan Peta"
            >
              <Layers className="w-4 h-4" />
            </button>
          </div>

          {mobileLayersOpen && (
            <div className="bg-white/95 rounded-xl shadow-lg border border-slate-200 p-2.5 text-xs text-slate-700 flex flex-col gap-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Tampilkan di Peta
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibleLayers.zones}
                  onChange={(e) =>
                    setVisibleLayers((prev) => ({ ...prev, zones: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Zona Tarif</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibleLayers.mechanics}
                  onChange={(e) =>
                    setVisibleLayers((prev) => ({ ...prev, mechanics: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Pos Montir</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibleLayers.stores}
                  onChange={(e) =>
                    setVisibleLayers((prev) => ({ ...prev, stores: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Toko Sparepart</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Bottom Thumb-Friendly Bar */}
      <div className="absolute bottom-2 left-2 right-2 z-[800] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pointer-events-none">
        {isDraggable && (
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={locatingGps}
            className="pointer-events-auto self-start bg-red-600 hover:bg-red-500 active:bg-red-700 text-white px-3.5 py-2 rounded-xl shadow-lg border border-red-400/50 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
          >
            <LocateFixed className={`w-4 h-4 shrink-0 ${locatingGps ? 'animate-spin' : ''}`} />
            <span>{locatingGps ? 'Mencari GPS...' : 'Gunakan Lokasi GPS Saya'}</span>
          </button>
        )}

        <div className="pointer-events-auto bg-white/95 px-2.5 py-1.5 rounded-xl shadow-md border border-slate-200/90 text-[11px] flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-1 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-600"></span> SOS
          </span>
          <span className="flex items-center gap-1 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600"></span> Montir
          </span>
          <span className="flex items-center gap-1 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600"></span> Toko
          </span>

          <span className="text-slate-300">|</span>

          <button
            type="button"
            onClick={() => setShowZoneRates((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition-colors"
          >
            <Info className="w-3 h-3 text-blue-600" />
            <span>Tarif Zona</span>
          </button>

          {isMultiStopRoute ? (
            <span className="text-[10px] font-bold text-sky-700 hidden md:inline">
              • 1→2 Toko Part • 2→3 Lokasi
            </span>
          ) : (
            <span className="text-[10px] font-bold text-red-700 hidden md:inline">
              • Rute Jalan Optimal
            </span>
          )}
        </div>
      </div>
    </div>
  );
}