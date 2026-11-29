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
      ? 'bg-emerald-600 border-white'
      : status === 'OFFLINE'
      ? 'bg-zinc-600 border-zinc-300'
      : 'bg-amber-600 border-white';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
      </svg>
    `;
    if (isSiaga) {
      badgeHtml = `<span class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white shadow-sm"></span>`;
    }
  } else if (type === 'store') {
    const isClosed = status === 'TUTUP' || status === false || status === 0;
    bgClass = isClosed
      ? 'bg-zinc-500 border-zinc-300 opacity-80'
      : 'bg-emerald-600 border-white';
    if (isClosed) {
      badgeHtml = `
        <span class="absolute -top-1 -right-2 bg-zinc-800 text-white rounded-full px-1 py-0.5 text-[8px] font-black leading-tight border border-white shadow-sm whitespace-nowrap">TUTUP</span>
      `;
    }
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
        <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
        <path d="M2 7h20"></path>
      </svg>
    `;
  } else if (type === 'incident') {
    bgClass = 'bg-red-600 border-white';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path>
        <circle cx="12" cy="10" r="2.5"></circle>
      </svg>
    `;
    badgeHtml = `
      <span class="absolute -bottom-1 -right-1 bg-amber-400 text-zinc-900 rounded-full px-1 text-[9px] font-black leading-tight border border-white shadow-sm">SOS</span>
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
    popupAnchor: [0, -24],
  });
}

function createStepBadgeIcon(stepNumber, label, variant = 'emerald', offsetY = -30) {
  const palette = {
    emerald: 'bg-emerald-700 text-white border-emerald-200',
    blue: 'bg-amber-600 text-white border-amber-200',
    red: 'bg-red-600 text-white border-red-200',
  };
  const cls = palette[variant] || palette.emerald;
  // Jika offset negatif, posisikan tepi bawah badge tepat di atas ikon 40x40 agar tidak bertabrakan dengan pin atau badge SOS
  const translateY =
    offsetY < 0
      ? `calc(-100% - ${Math.abs(offsetY)}px)`
      : `${offsetY}px`;

  return L.divIcon({
    className: 'custom-route-step-badge',
    html: `
      <div style="transform: translate(-50%, ${translateY}); pointer-events: none;" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap shadow-md border ${cls}">
        <span class="w-3.5 h-3.5 rounded-full bg-white text-zinc-900 flex items-center justify-center text-[9px] font-black">${stepNumber}</span>
        <span>${label}</span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function getZoneVisualStyle(zone, index) {
  const zoneName = zone.name || zone.nama || '';
  const id = Number(zone.id || index + 1);

  if (zoneName.includes('Zona 1') || id === 1) {
    return {
      color: '#059669',
      fillColor: '#10b981',
      dotClass: 'bg-emerald-600',
    };
  }
  if (zoneName.includes('Zona 2') || id === 2) {
    return {
      color: '#2563eb',
      fillColor: '#3b82f6',
      dotClass: 'bg-blue-600',
    };
  }
  if (zoneName.includes('Zona 3') || id === 3) {
    return {
      color: '#d97706',
      fillColor: '#f59e0b',
      dotClass: 'bg-amber-600',
    };
  }
  return {
    color: '#7c3aed',
    fillColor: '#8b5cf6',
    dotClass: 'bg-violet-600',
  };
}

// 4 Zona Spasial dengan titik simpul perbatasan bersama (tanpa celah / overlap)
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
    name: 'Zona 2 - Koridor Utara (Selindung - Gabek)',
    base_rate: 13000,
    rate_per_km: 3200,
    coords: [
      [-2.056544, 106.131487],
      [-2.084583, 106.159203],
      [-2.111500, 106.172900],
      [-2.111500, 106.122500],
      [-2.111500, 106.040814],
      [-2.079454, 106.042183],
      [-2.067828, 106.059975],
      [-2.076719, 106.074346],
      [-2.077745, 106.089401],
      [-2.082190, 106.103430],
      [-2.056202, 106.131830],
    ],
  },
  {
    id: 3,
    name: 'Zona 3 - Pusat Kota (Tamansari - Rangkui - Gerunggang)',
    base_rate: 15000,
    rate_per_km: 3500,
    coords: [
      [-2.111500, 106.040814],
      [-2.111500, 106.122500],
      [-2.155200, 106.122500],
      [-2.150234, 106.095902],
      [-2.133137, 106.085980],
      [-2.113648, 106.040814],
    ],
  },
  {
    id: 4,
    name: 'Zona 4 - Koridor Timur & Selatan (Semabung - Bukit Intan - Air Itam)',
    base_rate: 17000,
    rate_per_km: 3800,
    coords: [
      [-2.111500, 106.122500],
      [-2.111500, 106.172900],
      [-2.131428, 106.183154],
      [-2.151943, 106.179048],
      [-2.161175, 106.155097],
      [-2.155200, 106.122500],
    ],
  },
];

const DEFAULT_MECHANICS = [
  { id: 1, name: 'Pos Montir 1 - Balunijuk UBB (BSM)', lat: -2.064500, lng: 106.074100, status: 'SIAGA', phone: '0812-7182-9301' },
  { id: 2, name: 'Pos Montir 2 - Selindung Baru (Wong Kito)', lat: -2.097500, lng: 106.108200, status: 'SIAGA', phone: '0813-6890-4412' },
  { id: 3, name: 'Pos Montir 3 - Gabek Dua (Ahiung)', lat: -2.099000, lng: 106.109500, status: 'SIAGA', phone: '0821-7526-1096' },
  { id: 4, name: 'Pos Montir 4 - Pusat Kota Tamansari (Adil)', lat: -2.124000, lng: 106.111500, status: 'SIAGA', phone: '0812-7499-6753' },
  { id: 5, name: 'Pos Montir 5 - Kacang Pedang Gerunggang (Jaya Motor)', lat: -2.118500, lng: 106.098500, status: 'SIAGA', phone: '0852-6741-8820' },
  { id: 6, name: 'Pos Montir 6 - Semabung & Bukit Intan (Sumber Rezeki Motor)', lat: -2.141500, lng: 106.134500, status: 'SIAGA', phone: '0813-7319-4508' },
];

const DEFAULT_STORES = [
  { id: 1, name: 'Toko Sparepart Balunijuk (Ko Afong)', lat: -2.064200, lng: 106.073000, address: 'Jl. Raya Balunijuk (Depan Apotik Fikri)', is_open: true, jam_operasional: '08:00 - 20:00 WIB' },
  { id: 2, name: 'Honda Babel Partshop Selindung', lat: -2.098200, lng: 106.107800, address: 'Jl. Raya Pangkalpinang - Sungailiat', is_open: true, jam_operasional: '08:00 - 20:00 WIB' },
  { id: 3, name: 'Sumber Jaya Motor (Onderdil Pusat Kota)', lat: -2.126500, lng: 106.113500, address: 'Jl. Masjid Jamik / Tamansari, Pusat Kota Pangkalpinang', is_open: true, jam_operasional: '08:00 - 20:00 WIB' },
  { id: 4, name: 'Cahaya Jaya Motor Semabung', lat: -2.138500, lng: 106.128000, address: 'Jl. Depati Hamzah No.3A, Semabung Baru', is_open: true, jam_operasional: '08:00 - 20:00 WIB' },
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
  theme,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const incidentMarkerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const mechanicsLayerRef = useRef(null);
  const storesLayerRef = useRef(null);
  const zonesLayerRef = useRef(null);
  const lastFittedOrderIdRef = useRef(null);
  const gpsTimerRef = useRef(null);

  const isDraggableRef = useRef(isDraggable);
  const onIncidentPointChangeRef = useRef(onIncidentPointChange);

  useEffect(() => {
    isDraggableRef.current = isDraggable;
    onIncidentPointChangeRef.current = onIncidentPointChange;
  }, [isDraggable, onIncidentPointChange]);

  // Adaptive Map Theme: explicit prop -> fallback auto-detect halaman operasional/pelanggan
  const resolvedTheme =
    theme === 'dark' || theme === 'light'
      ? theme
      : typeof window !== 'undefined' &&
        (window.location.search.includes('page=mechanic') ||
          window.location.search.includes('page=admin') ||
          window.location.pathname.includes('mechanic') ||
          window.location.pathname.includes('admin'))
      ? 'dark'
      : 'light';

  const isDark = resolvedTheme === 'dark';

  // Lapisan poligon menyala di mode operasional/admin, mati saat pertama kali
  // dimuat di mode pelanggan. Ini hanya visibilitas visual: deteksi zona & tarif
  // di CustomerEmergency tetap dihitung independen di latar belakang.
  const [visibleLayers, setVisibleLayers] = useState({
    zones: isDark,
    mechanics: true,
    stores: true,
  });

  const [showZoneRates, setShowZoneRates] = useState(false);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState('');

  const toggleZoneOverlay = () => {
    const next = !visibleLayers.zones;
    setVisibleLayers((prev) => ({ ...prev, zones: next }));
    setShowZoneRates(next);
  };

  const defaultCenter = [-2.1040, 106.1080];
  // Status akhir (arsip) bukan lagi order aktif: sembunyikan kunci, pin & rute.
  const isFinalOrder =
    ['BATAL', 'SELESAI'].includes(
      String(activeOrder?.order_status || '').toUpperCase()
    );
  const effectiveActiveOrder = isFinalOrder ? null : activeOrder;
  const effectiveRouteLegs = routeLegs || activeOrder?.route_legs || null;
  const renderRouteLine = isFinalOrder ? [] : routeLine;
  const renderRouteLegs = isFinalOrder ? null : effectiveRouteLegs;
  const isMultiStopRoute =
    renderRouteLegs?.type === 'multi-stop' ||
    (!renderRouteLegs && Array.isArray(renderRouteLine) && renderRouteLine.length === 3);

  // Gunakan DEFAULT_ZONES 4-zona jika backend belum mengembalikan >= 4 zona
  const displayZones =
    zones && zones.length >= DEFAULT_ZONES.length ? zones : DEFAULT_ZONES;

  // Initialize Leaflet Map dengan tile OpenStreetMap bebas API key & tapTolerance optimal HP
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

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize({ animate: false });
        }
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      if (gpsTimerRef.current) clearTimeout(gpsTimerRef.current);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Terapkan filter CSS gelap khusus pada .leaflet-tile-pane saat isDark aktif
  // (tanpa menyentuh marker, poligon zona, garis rute, maupun popup)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const tilePane = map.getPane('tilePane');
    if (tilePane) {
      tilePane.style.filter = isDark
        ? 'invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%)'
        : 'none';
    }

    if (mapContainerRef.current) {
      mapContainerRef.current.style.backgroundColor = isDark ? '#09090b' : '#F4F4F0';
    }
  }, [isDark]);

  // Update Incident Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!incidentPoint || isFinalOrder) {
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
  }, [incidentPoint, isDraggable, isFinalOrder]);

  // Render Geofence Zones (interactive: false agar sentuhan langsung tembus ke peta)
  useEffect(() => {
    if (!zonesLayerRef.current) return;
    zonesLayerRef.current.clearLayers();

    if (!visibleLayers.zones) return;

    displayZones.forEach((zone, idx) => {
      let latLngs = [];

      if (zone.coords) {
        latLngs = zone.coords;
      } else if (zone.boundary_wkt) {
        latLngs = parseWktPolygon(zone.boundary_wkt);
      } else if (zone.geojson && zone.geojson.coordinates) {
        latLngs = zone.geojson.coordinates[0].map((coord) => [coord[1], coord[0]]);
      }

      if (latLngs.length > 0) {
        const visual = getZoneVisualStyle(zone, idx);

        const polygon = L.polygon(latLngs, {
          color: visual.color,
          weight: isDark ? 2.2 : 2,
          opacity: isDark ? 0.9 : 0.78,
          fillColor: visual.fillColor,
          fillOpacity: isDark ? 0.16 : 0.11,
          dashArray: '4, 6',
          interactive: false,
        });

        zonesLayerRef.current.addLayer(polygon);
      }
    });
  }, [displayZones, visibleLayers.zones, isDark]);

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
      const storeIsOpen = store.is_open === undefined || store.is_open === null
        ? true
        : store.is_open === true || store.is_open === 1;
      const storeHours = store.jam_operasional || '08:00 - 20:00 WIB';

      const marker = L.marker([lat, lng], {
        icon: createCustomIcon('store', storeIsOpen ? 'BUKA' : 'TUTUP'),
      });

      marker.bindPopup(
        `
        <div class="p-1.5 font-sans max-w-xs">
          <div class="flex items-center gap-1.5 mb-1">
            <span class="font-bold ${storeIsOpen ? 'text-zinc-900' : 'text-zinc-600'} text-xs">${storeName}</span>
            ${store.partner_plan === 'pro' ? '<span class="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-100 text-amber-700">MITRA PRO</span>' : ''}
            <span class="px-1.5 py-0.5 rounded-full text-[9px] font-black ${storeIsOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-200 text-zinc-700'}">${storeIsOpen ? 'BUKA' : 'TUTUP'}</span>
          </div>
          <p class="text-[11px] text-zinc-600 leading-relaxed">${storeAddress}</p>
          <p class="text-[10px] text-zinc-500 mt-1">Jam operasional: ${storeHours}</p>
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
            <span class="font-bold text-xs text-zinc-900">${mechName}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
              isSiaga
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-amber-100 text-amber-800 border border-amber-300'
            }">
              ${mechStatus}
            </span>
          </div>
          <div class="text-xs text-zinc-600">
            WA: <strong class="text-zinc-800">${mechPhone}</strong>
          </div>
        </div>
        `,
        POPUP_OPTIONS
      );

      mechanicsLayerRef.current.addLayer(marker);
    });
  }, [mechanics, visibleLayers.mechanics]);

  // Render Road-Snapped Polyline Route
  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !routeGroup) return;

    routeGroup.clearLayers();

    const hasDirectLine = Array.isArray(renderRouteLine) && renderRouteLine.length >= 2;
    const hasLegStruct =
      renderRouteLegs &&
      Array.isArray(renderRouteLegs.leg1Coords) &&
      renderRouteLegs.leg1Coords.length >= 2;

    if (!hasDirectLine && !hasLegStruct) {
      lastFittedOrderIdRef.current = null;
      return;
    }

    const boundsPoints = [];
    const casingColor = isDark ? '#09090b' : '#ffffff';
    const leg1Color = '#d97706'; // kuning transit
    const leg2Color = '#dc2626'; // merah darurat

    if (
      renderRouteLegs?.type === 'multi-stop' &&
      Array.isArray(renderRouteLegs.leg1Coords) &&
      renderRouteLegs.leg1Coords.length >= 2 &&
      Array.isArray(renderRouteLegs.leg2Coords) &&
      renderRouteLegs.leg2Coords.length >= 2
    ) {
      const leg1Coords = renderRouteLegs.leg1Coords;
      const leg2Coords = renderRouteLegs.leg2Coords;
      const pMech = renderRouteLegs.mechanicPoint || leg1Coords[0];
      const pStore =
        renderRouteLegs.storePoint || leg1Coords[leg1Coords.length - 1];
      const pIncident =
        renderRouteLegs.incidentPoint || leg2Coords[leg2Coords.length - 1];

      const leg1Shadow = L.polyline(leg1Coords, {
        color: casingColor,
        weight: 8,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });
      const leg1Line = L.polyline(leg1Coords, {
        color: leg1Color,
        weight: 5,
        opacity: 0.95,
        dashArray: '8, 7',
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });

      const leg2Shadow = L.polyline(leg2Coords, {
        color: casingColor,
        weight: 9,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });
      const leg2Line = L.polyline(leg2Coords, {
        color: leg2Color,
        weight: 5.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });

      const storePulseRing = L.circleMarker(pStore, {
        radius: 16,
        color: leg1Color,
        weight: 2.5,
        fillColor: '#38bdf8',
        fillOpacity: 0.25,
        interactive: false,
      });

      const step1Badge = L.marker(pMech, {
        icon: createStepBadgeIcon(1, 'Pos Montir', 'emerald', -28),
        interactive: false,
        zIndexOffset: 1200,
      });
      const step2Badge = L.marker(pStore, {
        icon: createStepBadgeIcon(2, 'Singgah Toko Part', 'blue', 28),
        interactive: false,
        zIndexOffset: 1200,
      });
      const step3Badge = L.marker(pIncident, {
        icon: createStepBadgeIcon(3, 'Titik Mogok', 'red', -30),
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
    } else if (
      !renderRouteLegs &&
      Array.isArray(renderRouteLine) &&
      renderRouteLine.length === 3
    ) {
      const [pMech, pStore, pIncident] = renderRouteLine;

      const leg1Shadow = L.polyline([pMech, pStore], {
        color: casingColor,
        weight: 8,
        opacity: 0.9,
        interactive: false,
      });
      const leg1Line = L.polyline([pMech, pStore], {
        color: leg1Color,
        weight: 5,
        opacity: 0.95,
        dashArray: '8, 7',
        interactive: false,
      });
      const leg2Shadow = L.polyline([pStore, pIncident], {
        color: casingColor,
        weight: 9,
        opacity: 0.9,
        interactive: false,
      });
      const leg2Line = L.polyline([pStore, pIncident], {
        color: leg2Color,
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
          icon: createStepBadgeIcon(1, 'Pos Montir', 'emerald', -28),
          interactive: false,
          zIndexOffset: 1200,
        })
      );
      routeGroup.addLayer(
        L.marker(pStore, {
          icon: createStepBadgeIcon(2, 'Singgah Toko Part', 'blue', 28),
          interactive: false,
          zIndexOffset: 1200,
        })
      );
      routeGroup.addLayer(
        L.marker(pIncident, {
          icon: createStepBadgeIcon(3, 'Titik Mogok', 'red', -30),
          interactive: false,
          zIndexOffset: 1200,
        })
      );

      boundsPoints.push(pMech, pStore, pIncident);
    } else {
      const directCoords =
        hasLegStruct && renderRouteLegs.leg1Coords.length >= 2
          ? renderRouteLegs.leg1Coords
          : renderRouteLine;
      const pMech = renderRouteLegs?.mechanicPoint || directCoords[0];
      const pIncident =
        renderRouteLegs?.incidentPoint || directCoords[directCoords.length - 1];

      const directShadow = L.polyline(directCoords, {
        color: casingColor,
        weight: 9,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });
      const directLine = L.polyline(directCoords, {
        color: leg2Color,
        weight: 5.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      });

      const step1Badge = L.marker(pMech, {
        icon: createStepBadgeIcon(1, 'Pos Montir', 'emerald', -28),
        interactive: false,
        zIndexOffset: 1200,
      });
      const step2Badge = L.marker(pIncident, {
        icon: createStepBadgeIcon(2, 'Titik Mogok', 'red', -30),
        interactive: false,
        zIndexOffset: 1200,
      });

      routeGroup.addLayer(directShadow);
      routeGroup.addLayer(directLine);
      routeGroup.addLayer(step1Badge);
      routeGroup.addLayer(step2Badge);

      boundsPoints.push(...directCoords);
    }

    const currentOrderKey = effectiveActiveOrder?.order_id ?? null;
    if (
      currentOrderKey &&
      lastFittedOrderIdRef.current !== currentOrderKey &&
      boundsPoints.length >= 2
    ) {
      try {
        const isMobileViewport =
          typeof window !== 'undefined' &&
          window.matchMedia('(max-width: 767px)').matches;
        const fitBoundsOptions = isMobileViewport
          ? {
              paddingTopLeft: [60, 90],
              paddingBottomRight: [60, 60],
              maxZoom: 15,
            }
          : { padding: [60, 60], maxZoom: 15 };

        map.fitBounds(L.latLngBounds(boundsPoints), fitBoundsOptions);
        lastFittedOrderIdRef.current = currentOrderKey;
      } catch (e) {
        // ignore bounds error
      }
    } else if (!currentOrderKey) {
      lastFittedOrderIdRef.current = null;
    }
  }, [renderRouteLine, renderRouteLegs, effectiveActiveOrder, isDark]);

  const handlePresetLocate = (presetName) => {
    if (!mapInstanceRef.current) return;
    let target = defaultCenter;
    if (presetName === 'ubb') {
      target = [-2.065500, 106.074500];
    } else if (presetName === 'selindung') {
      target = [-2.098000, 106.108000];
    } else if (presetName === 'alunalun') {
      target = [-2.125500, 106.112500];
    } else if (presetName === 'semabung') {
      target = [-2.139500, 106.132000];
    }

    mapInstanceRef.current.flyTo(target, 15, { duration: 0.7 });
    if (onIncidentPointChangeRef.current && isDraggableRef.current) {
      onIncidentPointChangeRef.current({ lat: target[0], lng: target[1] });
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setGpsFeedback('Browser tidak mendukung GPS otomatis.');
      if (gpsTimerRef.current) clearTimeout(gpsTimerRef.current);
      gpsTimerRef.current = setTimeout(() => setGpsFeedback(''), 3000);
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
        if (gpsTimerRef.current) clearTimeout(gpsTimerRef.current);
        gpsTimerRef.current = setTimeout(() => setGpsFeedback(''), 2800);
      },
      () => {
        setLocatingGps(false);
        setGpsFeedback('Izin lokasi HP nonaktif. Cukup tap langsung titik jalan di peta.');
        if (gpsTimerRef.current) clearTimeout(gpsTimerRef.current);
        gpsTimerRef.current = setTimeout(() => setGpsFeedback(''), 3500);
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
      className={`relative w-full rounded-lg overflow-hidden transition-colors flex flex-col ${
        isDark
          ? 'shadow-xl border border-zinc-800/90 bg-zinc-950'
          : 'shadow-md border border-zinc-300/90 bg-stone-100'
      }`}
      style={{ height, minHeight: '260px' }}
    >
      <div ref={mapContainerRef} className="w-full flex-1 min-h-[260px] z-0" />

      {/* Top Bar: Pintasan Lokasi Cepat & Status Kunci (Scrollbar Tersembunyi & Ringkas di HP) */}
      <div className="absolute top-3 left-3 right-14 z-[800] flex flex-wrap items-center gap-1.5 pointer-events-none">
        {!isDraggable && effectiveActiveOrder ? (
          <div
            className={`pointer-events-auto px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-md flex items-center gap-1.5 border ${
              isDark
                ? 'bg-zinc-900/95 text-amber-300 border-amber-500/40'
                : 'bg-amber-50/95 text-amber-900 border-amber-300'
            }`}
          >
            <Lock
              className={`w-3.5 h-3.5 shrink-0 ${
                isDark ? 'text-amber-400' : 'text-amber-600'
              }`}
            />
            <span>
              Titik Terkunci (Pesanan #{effectiveActiveOrder.order_id} Berjalan)
            </span>
          </div>
        ) : (
          <div
            className={`pointer-events-auto flex items-center gap-0.5 sm:gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg shadow-md text-xs max-w-full min-w-0 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden border ${
              isDark
                ? 'bg-zinc-900/95 border-zinc-800 text-zinc-200'
                : 'bg-white/95 border-zinc-300/90 text-zinc-700'
            }`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-0.5 whitespace-nowrap shrink-0">
              Area:
            </span>
            <button
              type="button"
              onClick={() => handlePresetLocate('ubb')}
              className={`px-1.5 sm:px-2 py-0.5 rounded-md transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                isDark
                  ? 'hover:bg-emerald-500/20 hover:text-emerald-300'
                  : 'hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              UBB
            </button>
            <span className={isDark ? 'text-zinc-700' : 'text-zinc-300'}>|</span>
            <button
              type="button"
              onClick={() => handlePresetLocate('selindung')}
              className={`px-1.5 sm:px-2 py-0.5 rounded-md transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                isDark
                  ? 'hover:bg-blue-500/20 hover:text-blue-300'
                  : 'hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              Selindung
            </button>
            <span className={isDark ? 'text-zinc-700' : 'text-zinc-300'}>|</span>
            <button
              type="button"
              onClick={() => handlePresetLocate('alunalun')}
              className={`px-1.5 sm:px-2 py-0.5 rounded-md transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                isDark
                  ? 'hover:bg-amber-500/20 hover:text-amber-300'
                  : 'hover:bg-amber-50 hover:text-amber-700'
              }`}
            >
              Kota
            </button>
            <span className={isDark ? 'text-zinc-700' : 'text-zinc-300'}>|</span>
            <button
              type="button"
              onClick={() => handlePresetLocate('semabung')}
              className={`px-1.5 sm:px-2 py-0.5 rounded-md transition-colors text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                isDark
                  ? 'hover:bg-violet-500/20 hover:text-violet-300'
                  : 'hover:bg-violet-50 hover:text-violet-700'
              }`}
            >
              Semabung
            </button>
          </div>
        )}

        {isRouting && (
          <div
            className={`pointer-events-none px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-md flex items-center gap-1.5 border ${
              isDark
                ? 'bg-zinc-900/95 text-emerald-300 border-emerald-500/40'
                : 'bg-zinc-900/90 text-white border-zinc-700'
            }`}
          >
            <Navigation className="w-3 h-3 animate-pulse" />
            <span>Mengoptimalkan jalur jalan...</span>
          </div>
        )}
      </div>

      {/* Toast Feedback GPS */}
      {gpsFeedback && (
        <div
          className={`absolute top-14 left-3 z-[850] text-[11px] font-medium px-3 py-1.5 rounded-md shadow-lg pointer-events-none border ${
            isDark
              ? 'bg-zinc-900/95 text-zinc-100 border-zinc-700'
              : 'bg-zinc-900/95 text-white border-zinc-800'
          }`}
        >
          {gpsFeedback}
        </div>
      )}

      {/* Ringkasan Tarif Zona (Zona 1, Zona 2, Zona 3, Zona 4) */}
      {showZoneRates && (
        <div
          className={`absolute bottom-28 sm:bottom-20 left-3 z-[850] w-80 max-w-[calc(100%-24px)] backdrop-blur-md rounded-lg shadow-xl p-3.5 pointer-events-auto border ${
            isDark
              ? 'bg-zinc-900/95 border-zinc-800 text-zinc-100'
              : 'bg-white/95 border-zinc-300 text-zinc-900'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 pb-2 mb-2 border-b ${
              isDark ? 'border-zinc-800' : 'border-zinc-200'
            }`}
          >
            <span
              className={`font-extrabold text-xs ${
                isDark ? 'text-white' : 'text-zinc-900'
              }`}
            >
              Daftar Tarif Dasar per Zona (4 Zona)
            </span>
            <button
              type="button"
              onClick={() => setShowZoneRates(false)}
              className={`p-1 rounded-md transition-colors ${
                isDark
                  ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  : 'text-zinc-400 hover:text-zinc-700 hover:bg-stone-100'
              }`}
              aria-label="Tutup daftar tarif"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2 text-[11px] max-h-60 overflow-y-auto pr-0.5">
            {displayZones.map((z, idx) => {
              const visual = getZoneVisualStyle(z, idx);
              return (
                <div
                  key={z.id}
                  className={`p-2.5 rounded-md space-y-0.5 ${
                    isDark ? 'bg-zinc-800/70' : 'bg-concrete'
                  }`}
                >
                  <div
                    className={`font-bold flex items-center gap-1.5 ${
                      isDark ? 'text-zinc-100' : 'text-zinc-900'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${visual.dotClass}`}
                    />
                    <span className="leading-snug">{z.name}</span>
                  </div>
                  <div className={`pl-4 ${isDark ? 'text-zinc-300' : 'text-zinc-600'}`}>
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
          <div
            className={`rounded-lg shadow-md p-1 flex flex-col border ${
              isDark
                ? 'bg-zinc-900/95 border-zinc-800'
                : 'bg-white/95 border-zinc-300/90'
            }`}
          >
            <div
              className={`hidden md:flex flex-col divide-y ${
                isDark ? 'divide-zinc-800' : 'divide-zinc-200'
              }`}
            >
              <button
                type="button"
                onClick={() => handleZoom(1)}
                className={`p-2.5 rounded-md transition-colors ${
                  isDark
                    ? 'hover:bg-zinc-800 text-zinc-200'
                    : 'hover:bg-stone-100 text-zinc-700'
                }`}
                title="Perbesar Peta"
                aria-label="Perbesar Peta"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(-1)}
                className={`p-2.5 rounded-md transition-colors ${
                  isDark
                    ? 'hover:bg-zinc-800 text-zinc-200'
                    : 'hover:bg-stone-100 text-zinc-700'
                }`}
                title="Perkecil Peta"
                aria-label="Perkecil Peta"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleRecenter}
              className={`p-2.5 rounded-md transition-colors ${
                isDark
                  ? 'hover:bg-zinc-800 text-zinc-200 md:border-t md:border-zinc-800'
                  : 'hover:bg-stone-100 text-zinc-700 md:border-t md:border-zinc-200'
              }`}
              title="Fokus ke Pin Merah"
              aria-label="Fokus ke Pin Merah"
            >
              <Compass
                className={`w-4 h-4 ${isDark ? 'text-rose-400' : 'text-red-600'}`}
              />
            </button>
            <button
              type="button"
              onClick={() => setMobileLayersOpen((prev) => !prev)}
              className={`p-2.5 rounded-md transition-colors border-t ${
                isDark ? 'border-zinc-800' : 'border-zinc-200'
              } ${
                mobileLayersOpen
                  ? isDark
                    ? 'bg-zinc-700 text-white'
                    : 'bg-zinc-900 text-white'
                  : isDark
                  ? 'hover:bg-zinc-800 text-zinc-200'
                  : 'hover:bg-stone-100 text-zinc-700'
              }`}
              title="Filter Lapisan Peta"
              aria-label="Filter Lapisan Peta"
            >
              <Layers className="w-4 h-4" />
            </button>
          </div>

          {mobileLayersOpen && (
            <div
              className={`rounded-lg shadow-lg p-3 text-xs flex flex-col gap-2 border ${
                isDark
                  ? 'bg-zinc-900/95 border-zinc-800 text-zinc-200'
                  : 'bg-white/95 border-zinc-300 text-zinc-700'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Tampilkan di Peta
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibleLayers.zones}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setVisibleLayers((prev) => ({ ...prev, zones: next }));
                    setShowZoneRates(next);
                  }}
                  className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Zona Tarif (1-4)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibleLayers.mechanics}
                  onChange={(e) =>
                    setVisibleLayers((prev) => ({ ...prev, mechanics: e.target.checked }))
                  }
                  className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Pos Montir Motor</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibleLayers.stores}
                  onChange={(e) =>
                    setVisibleLayers((prev) => ({ ...prev, stores: e.target.checked }))
                  }
                  className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Toko Sparepart Motor</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Tombol GPS taktis mengambang (di atas bilah legenda) */}
      {isDraggable && (
        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={locatingGps}
          className="absolute bottom-[68px] sm:bottom-[60px] left-3 z-[800] pointer-events-auto bg-zinc-900/95 hover:bg-zinc-800 text-white border border-zinc-700 rounded-md px-3 py-2 text-xs shadow-md flex items-center gap-2 transition-colors"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <LocateFixed
            className={`w-3.5 h-3.5 shrink-0 ${locatingGps ? 'animate-spin' : ''}`}
          />
          <span>{locatingGps ? 'Mencari GPS...' : 'Gunakan Lokasi GPS Saya'}</span>
        </button>
      )}

      {/* Bilah legenda terpadu (docked) tepat di bawah kanvas peta */}
      <div
        className={`shrink-0 z-[800] px-2.5 py-2 border-t text-[10px] sm:text-[11px] flex flex-wrap items-center gap-2 sm:gap-2.5 ${
          isDark
            ? 'bg-zinc-900/95 border-zinc-800 text-zinc-200'
            : 'bg-white/95 border-zinc-300/90 text-zinc-700'
        }`}
      >
        <span className="flex items-center gap-1 font-medium">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm bg-red-600" /> SOS
        </span>
        <span className="flex items-center gap-1 font-medium">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm bg-emerald-600" /> Montir
        </span>
        <span className="flex items-center gap-1 font-medium">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm bg-blue-600" /> Toko Buka
        </span>
        <span className="flex items-center gap-1 font-medium">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-sm bg-zinc-500" /> Toko Tutup
        </span>

        <span className={isDark ? 'text-zinc-700' : 'text-zinc-300'}>|</span>

        <button
          type="button"
          onClick={toggleZoneOverlay}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold transition-colors ${
            isDark
              ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100'
              : 'bg-stone-100 hover:bg-stone-200 text-zinc-800'
          }`}
        >
          <Info
            className={`w-3 h-3 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}
          />
          <span>Tarif Zona</span>
        </button>

        {isMultiStopRoute ? (
          <span
            className={`text-[10px] font-bold hidden md:inline ${
              isDark ? 'text-emerald-400' : 'text-emerald-700'
            }`}
          >
            • 1→2 Toko Part • 2→3 Lokasi
          </span>
        ) : (
          <span
            className={`text-[10px] font-bold hidden md:inline ${
              isDark ? 'text-rose-400' : 'text-red-700'
            }`}
          >
            • Rute Jalan Optimal
          </span>
        )}
      </div>
    </div>
  );
}