import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Wrench,
  Store,
  MapPin,
  Compass,
  Layers,
  ZoomIn,
  ZoomOut,
  Navigation,
} from 'lucide-react';

// Custom modern SVG-based DivIcons for Leaflet
function createCustomIcon(type, status = '') {
  let bgClass = 'bg-blue-600';
  let svgContent = '';
  let pulseHtml = '';

  if (type === 'mechanic') {
    const isSiaga = status === 'SIAGA';
    bgClass = isSiaga ? 'bg-emerald-600 border-emerald-300' : 'bg-amber-600 border-amber-300';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
      </svg>
    `;
    if (isSiaga) {
      pulseHtml = `<span class="absolute -top-1 -right-1 flex h-3 w-3"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span><span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span></span>`;
    }
  } else if (type === 'store') {
    bgClass = 'bg-blue-600 border-blue-300';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
        <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
        <path d="M2 7h20"></path>
      </svg>
    `;
  } else if (type === 'incident') {
    bgClass = 'bg-red-600 border-red-300';
    svgContent = `
      <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"></path>
        <circle cx="12" cy="10" r="2.5"></circle>
      </svg>
    `;
    pulseHtml = `
      <span class="absolute -inset-2 rounded-full bg-red-500 opacity-30 animate-ping"></span>
      <span class="absolute -bottom-1 -right-1 bg-amber-400 text-slate-900 rounded-full px-1 text-[9px] font-black leading-tight border border-white">SOS</span>
    `;
  }

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div class="relative flex items-center justify-center">
        ${pulseHtml}
        <div class="w-10 h-10 ${bgClass} rounded-2xl flex items-center justify-center shadow-xl border-2 transition-transform duration-200 hover:scale-110">
          ${svgContent}
        </div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
}

export default function EmergencyMap({
  incidentPoint,
  onIncidentPointChange,
  mechanics = [],
  stores = [],
  zones = [],
  routeLine = [],
  isDraggable = true,
  height = '520px',
  activeOrder = null,
  showControls = true,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const incidentMarkerRef = useRef(null);
  const routePolylineRef = useRef(null);
  const mechanicsLayerRef = useRef(null);
  const storesLayerRef = useRef(null);
  const zonesLayerRef = useRef(null);

  const [visibleLayers, setVisibleLayers] = useState({
    zones: true,
    mechanics: true,
    stores: true,
  });

  // Default coordinate center: Pangkalpinang - Balunijuk (-2.115, 106.111)
  const defaultCenter = [-2.115, 106.111];

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const initialCenter = incidentPoint ? [incidentPoint.lat, incidentPoint.lng] : defaultCenter;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 13,
      zoomControl: false,
    });

    // High quality OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors | TitikKunci GIS',
    }).addTo(map);

    // Layer Groups
    zonesLayerRef.current = L.layerGroup().addTo(map);
    storesLayerRef.current = L.layerGroup().addTo(map);
    mechanicsLayerRef.current = L.layerGroup().addTo(map);

    // Click handler for customer to place incident marker
    map.on('click', (e) => {
      if (onIncidentPointChange && isDraggable) {
        onIncidentPointChange({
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
      }).addTo(map);

      marker.bindPopup(`
        <div class="p-2 text-slate-900 font-sans">
          <div class="flex items-center gap-1.5 font-bold text-red-600 mb-1">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-red-600"></span>
            Titik Kerusakan Motor
          </div>
          <div class="text-xs text-slate-600">
            Lat: ${incidentPoint.lat}<br/>Lng: ${incidentPoint.lng}
          </div>
          ${isDraggable ? '<div class="text-[11px] text-slate-500 mt-1 italic">Geser pin atau klik peta untuk ubah titik</div>' : ''}
        </div>
      `);

      marker.on('dragend', (e) => {
        const newPos = e.target.getLatLng();
        if (onIncidentPointChange) {
          onIncidentPointChange({
            lat: parseFloat(newPos.lat.toFixed(6)),
            lng: parseFloat(newPos.lng.toFixed(6)),
          });
        }
      });

      incidentMarkerRef.current = marker;
    } else {
      incidentMarkerRef.current.setLatLng(pos);
      incidentMarkerRef.current.getPopup()?.setContent(`
        <div class="p-2 text-slate-900 font-sans">
          <div class="flex items-center gap-1.5 font-bold text-red-600 mb-1">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-red-600"></span>
            Titik Kerusakan Motor
          </div>
          <div class="text-xs text-slate-600">
            Lat: ${incidentPoint.lat}<br/>Lng: ${incidentPoint.lng}
          </div>
          ${isDraggable ? '<div class="text-[11px] text-slate-500 mt-1 italic">Geser pin atau klik peta untuk ubah titik</div>' : ''}
        </div>
      `);
    }
  }, [incidentPoint, isDraggable, onIncidentPointChange]);

  // Render Geofence Zones
  useEffect(() => {
    if (!zonesLayerRef.current) return;
    zonesLayerRef.current.clearLayers();

    if (!visibleLayers.zones || !zones || zones.length === 0) return;

    zones.forEach((zone) => {
      let latLngs = [];
      if (zone.boundary_wkt) {
        // Parse WKT POLYGON((-2.07 106.09, ...))
        const match = zone.boundary_wkt.match(/\(\(([^)]+)\)\)/);
        if (match) {
          latLngs = match[1].split(',').map((pair) => {
            const parts = pair.trim().split(/\s+/);
            return [parseFloat(parts[0]), parseFloat(parts[1])];
          });
        }
      } else if (zone.geojson && zone.geojson.coordinates) {
        latLngs = zone.geojson.coordinates[0].map((coord) => [coord[1], coord[0]]);
      }

      if (latLngs.length > 0) {
        const isZona1 = zone.name.includes('Zona 1') || zone.id === 1;
        const color = isZona1 ? '#059669' : '#2563eb';
        const fillColor = isZona1 ? '#10b981' : '#3b82f6';

        const polygon = L.polygon(latLngs, {
          color: color,
          weight: 2,
          opacity: 0.85,
          fillColor: fillColor,
          fillOpacity: 0.15,
          dashArray: '4, 6',
        });

        polygon.bindPopup(`
          <div class="p-2.5 font-sans">
            <div class="flex items-center gap-2 mb-1">
              <span class="w-3 h-3 rounded-md" style="background:${color}"></span>
              <span class="font-bold text-sm text-slate-900">${zone.name}</span>
            </div>
            <div class="mt-2 text-xs space-y-1 text-slate-600 border-t border-slate-100 pt-2">
              <div class="flex justify-between">
                <span>Tarif Dasar:</span>
                <strong class="text-slate-800">Rp ${Number(zone.base_rate).toLocaleString('id-ID')}</strong>
              </div>
              <div class="flex justify-between">
                <span>Tarif per Km:</span>
                <strong class="text-slate-800">Rp ${Number(zone.rate_per_km).toLocaleString('id-ID')}</strong>
              </div>
            </div>
          </div>
        `);

        zonesLayerRef.current.addLayer(polygon);
      }
    });
  }, [zones, visibleLayers.zones]);

  // Render Sparepart Stores
  useEffect(() => {
    if (!storesLayerRef.current) return;
    storesLayerRef.current.clearLayers();

    if (!visibleLayers.stores || !stores || stores.length === 0) return;

    stores.forEach((store) => {
      const marker = L.marker([store.lat, store.lng], {
        icon: createCustomIcon('store'),
      });

      marker.bindPopup(`
        <div class="p-2.5 font-sans max-w-xs">
          <div class="flex items-center gap-1.5 font-bold text-blue-700 text-sm mb-1">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/></svg>
            ${store.name}
          </div>
          <p class="text-xs text-slate-600 mb-2 leading-relaxed">${store.address || 'Pangkalpinang'}</p>
          <div class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            Toko Rekanan Resmi
          </div>
        </div>
      `);

      storesLayerRef.current.addLayer(marker);
    });
  }, [stores, visibleLayers.stores]);

  // Render Mechanics
  useEffect(() => {
    if (!mechanicsLayerRef.current) return;
    mechanicsLayerRef.current.clearLayers();

    if (!visibleLayers.mechanics || !mechanics || mechanics.length === 0) return;

    mechanics.forEach((mech) => {
      const marker = L.marker([mech.lat, mech.lng], {
        icon: createCustomIcon('mechanic', mech.status),
      });

      const isSiaga = mech.status === 'SIAGA';

      marker.bindPopup(`
        <div class="p-2.5 font-sans">
          <div class="flex items-center justify-between gap-3 mb-1.5">
            <span class="font-bold text-sm text-slate-900">${mech.name}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
              isSiaga ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
            }">
              ${mech.status}
            </span>
          </div>
          <div class="text-xs text-slate-600 space-y-1">
            <div>Telp / WA: <strong class="text-slate-800">${mech.phone}</strong></div>
            ${mech.distance_km !== undefined ? `<div>Jarak ke lokasi: <strong class="text-emerald-700">${mech.distance_km} km</strong></div>` : ''}
          </div>
        </div>
      `);

      mechanicsLayerRef.current.addLayer(marker);
    });
  }, [mechanics, visibleLayers.mechanics]);

  // Render Polyline Route
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (routePolylineRef.current) {
      map.removeLayer(routePolylineRef.current);
      routePolylineRef.current = null;
    }

    if (routeLine && routeLine.length >= 2) {
      const polyline = L.polyline(routeLine, {
        color: '#dc2626',
        weight: 5,
        opacity: 0.85,
        dashArray: '10, 10',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      // Fit bounds to show route and markers
      try {
        map.fitBounds(polyline.getBounds(), { padding: [50, 50], maxZoom: 15 });
      } catch (e) {
        // ignore if coordinates overlap
      }

      routePolylineRef.current = polyline;
    }
  }, [routeLine]);

  // Quick preset relocation handlers
  const handlePresetLocate = (presetName) => {
    if (!mapInstanceRef.current) return;
    let target = defaultCenter;
    if (presetName === 'ubb') {
      target = [-2.0825, 106.1021]; // Kampus UBB Balunijuk
    } else if (presetName === 'selindung') {
      target = [-2.09815, 106.1124]; // Selindung Baru
    } else if (presetName === 'alunalun') {
      target = [-2.128712, 106.113045]; // Alun-Alun Pangkalpinang
    }

    mapInstanceRef.current.flyTo(target, 14, { duration: 1.2 });
    if (onIncidentPointChange && isDraggable) {
      onIncidentPointChange({ lat: target[0], lng: target[1] });
    }
  };

  const handleZoom = (delta) => {
    if (!mapInstanceRef.current) return;
    const current = mapInstanceRef.current.getZoom();
    mapInstanceRef.current.setZoom(current + delta);
  };

  const handleRecenter = () => {
    if (!mapInstanceRef.current) return;
    const center = incidentPoint ? [incidentPoint.lat, incidentPoint.lng] : defaultCenter;
    mapInstanceRef.current.flyTo(center, 13, { duration: 1 });
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden shadow-lg border border-slate-200/80 bg-slate-100" style={{ height }}>
      {/* Leaflet container */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Map Header / Overlays Badge */}
      <div className="absolute top-3 left-3 z-[1000] flex flex-wrap gap-2 pointer-events-auto">
        <div className="bg-slate-900/90 backdrop-blur-md text-white px-3 py-1.5 rounded-xl text-xs font-semibold shadow-lg flex items-center gap-2 border border-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>GIS Spasial Pangkalpinang - Balunijuk</span>
        </div>

        {/* Quick Location Shortcuts */}
        <div className="hidden sm:flex items-center gap-1 bg-white/95 backdrop-blur-md px-2 py-1 rounded-xl shadow-md border border-slate-200 text-xs text-slate-700">
          <span className="text-[11px] font-medium text-slate-500 mr-1 flex items-center gap-1">
            <Navigation className="w-3 h-3 text-red-500" /> Lokasi Cepat:
          </span>
          <button
            type="button"
            onClick={() => handlePresetLocate('ubb')}
            className="px-2 py-0.5 rounded-md hover:bg-emerald-50 hover:text-emerald-700 transition text-[11px] font-medium"
          >
            Kampus UBB
          </button>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={() => handlePresetLocate('selindung')}
            className="px-2 py-0.5 rounded-md hover:bg-blue-50 hover:text-blue-700 transition text-[11px] font-medium"
          >
            Selindung
          </button>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={() => handlePresetLocate('alunalun')}
            className="px-2 py-0.5 rounded-md hover:bg-amber-50 hover:text-amber-700 transition text-[11px] font-medium"
          >
            Pusat Kota
          </button>
        </div>
      </div>

      {/* Floating Map Controls */}
      {showControls && (
        <div className="absolute top-12 sm:top-3 right-3 z-[1000] flex flex-col gap-1.5 pointer-events-auto">
          {/* Zoom Buttons */}
          <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-slate-200 p-1 flex flex-col divide-y divide-slate-100">
            <button
              type="button"
              onClick={() => handleZoom(1)}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 transition"
              title="Perbesar Peta"
              aria-label="Perbesar Peta"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-1)}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 transition"
              title="Perkecil Peta"
              aria-label="Perkecil Peta"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRecenter}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 transition"
              title="Pusatkan Ulang"
              aria-label="Pusatkan Ulang"
            >
              <Compass className="w-4 h-4 text-red-600" />
            </button>
          </div>

          {/* Layer toggles */}
          <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-md border border-slate-200 p-2 text-xs text-slate-700 flex flex-col gap-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-0.5">
              <Layers className="w-3 h-3" /> Lapisan Peta
            </div>
            <label className="flex items-center gap-2 cursor-pointer hover:text-emerald-700">
              <input
                type="checkbox"
                checked={visibleLayers.zones}
                onChange={(e) => setVisibleLayers((prev) => ({ ...prev, zones: e.target.checked }))}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded bg-emerald-500"></span> Zona Geofence
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer hover:text-emerald-700">
              <input
                type="checkbox"
                checked={visibleLayers.mechanics}
                onChange={(e) => setVisibleLayers((prev) => ({ ...prev, mechanics: e.target.checked }))}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded bg-emerald-600"></span> Pos Montir
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer hover:text-blue-700">
              <input
                type="checkbox"
                checked={visibleLayers.stores}
                onChange={(e) => setVisibleLayers((prev) => ({ ...prev, stores: e.target.checked }))}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded bg-blue-600"></span> Toko Sparepart
              </span>
            </label>
          </div>
        </div>
      )}

      {/* Legend Footer */}
      <div className="absolute bottom-2 left-2 right-2 sm:right-auto z-[1000] pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl shadow-lg border border-slate-200/90 text-xs flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-md bg-red-600 border border-red-300 shadow-sm"></span>
            <span className="font-medium text-[11px]">Titik Mogok</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-md bg-emerald-600 border border-emerald-300 shadow-sm"></span>
            <span className="font-medium text-[11px]">Montir SIAGA</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-md bg-blue-600 border border-blue-300 shadow-sm"></span>
            <span className="font-medium text-[11px]">Toko Onderdil</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-md bg-emerald-100 border border-emerald-400"></span>
            <span className="font-medium text-[11px]">Zona 1 (UBB)</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <span className="w-3 h-3 rounded-md bg-blue-100 border border-blue-400"></span>
            <span className="font-medium text-[11px]">Zona 2 (Lintas)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
