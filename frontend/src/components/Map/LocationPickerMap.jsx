import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polygon,
  useMap,
  useMapEvents,
} from 'react-leaflet';

// Pusat awal peta registrasi mitra (Pangkalpinang).
export const PICKER_CENTER = [-2.1316, 106.1169];

// Poligon 4 zona operasi resmi. Dipakai sebagai fallback bila direktori
// backend belum selesai dimuat, sehingga peta tetap menampilkan batas wilayah.
export const FALLBACK_ZONE_POLYGONS = [
  {
    id: 1,
    name: 'Zona 1 - Kampus UBB & Balunijuk',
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

const ZONE_COLORS = ['#059669', '#0284c7', '#d97706', '#7c3aed'];

const pickerIcon = L.divIcon({
  className: 'titikkunci-location-picker-marker',
  html: `
    <div style="position:relative;width:34px;height:42px;display:flex;align-items:flex-start;justify-content:center;">
      <span style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:12px;height:12px;border-radius:9999px;background:rgba(220,38,38,0.25);"></span>
      <svg width="30" height="38" viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 1C6.477 1 2 5.477 2 11c0 7.25 10 20 10 20s10-12.75 10-20c0-5.523-4.477-10-10-10Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/>
        <circle cx="12" cy="11" r="3.5" fill="#ffffff"/>
      </svg>
    </div>
  `,
  iconSize: [34, 42],
  iconAnchor: [17, 40],
});

function MapClickHandler({ onChange }) {
  useMapEvents({
    click(event) {
      const lat = Number(event.latlng.lat.toFixed(6));
      const lng = Number(event.latlng.lng.toFixed(6));
      onChange?.({ lat, lng });
    },
  });
  return null;
}

function MapViewSync({ value }) {
  const map = useMap();
  const lat = Number(value?.lat);
  const lng = Number(value?.lng);

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const center = map.getCenter();
    if (
      Math.abs(center.lat - lat) > 0.00005 ||
      Math.abs(center.lng - lng) > 0.00005
    ) {
      map.panTo([lat, lng], { animate: true, duration: 0.35 });
    }
  }, [map, lat, lng]);

  return null;
}

function MapSizeSync() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const resize = () => map.invalidateSize({ animate: false });
    const timer = window.setTimeout(resize, 180);

    window.addEventListener('resize', resize);
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(container);
    }

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', resize);
      if (observer) observer.disconnect();
    };
  }, [map]);

  return null;
}

export default function LocationPickerMap({
  value = null,
  onChange,
  zones = [],
  height = 260,
  className = '',
}) {
  const resolvedZones = useMemo(() => {
    const source = Array.isArray(zones) && zones.length > 0 ? zones : FALLBACK_ZONE_POLYGONS;
    return source
      .map((zone, index) => ({
        ...zone,
        color: ZONE_COLORS[index % ZONE_COLORS.length],
      }))
      .filter((zone) => Array.isArray(zone.coords) && zone.coords.length >= 3);
  }, [zones]);

  const lat = Number(value?.lat);
  const lng = Number(value?.lng);
  const hasValue = Number.isFinite(lat) && Number.isFinite(lng);
  const position = hasValue ? [lat, lng] : PICKER_CENTER;

  return (
    <div
      className={`relative z-0 overflow-hidden rounded-md border border-zinc-300 ${className}`}
      style={{ height }}
    >
      <MapContainer
        center={PICKER_CENTER}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full"
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          attribution="&copy; OpenStreetMap | TitikKunci"
        />

        {resolvedZones.map((zone) => (
          <Polygon
            key={`zone-${zone.id ?? zone.name}`}
            positions={zone.coords}
            pathOptions={{
              color: zone.color,
              weight: 2,
              opacity: 0.85,
              fillColor: zone.color,
              fillOpacity: 0.12,
            }}
          />
        ))}

        <Marker
          position={position}
          icon={pickerIcon}
          draggable
          eventHandlers={{
            dragend: (event) => {
              const next = event.target.getLatLng();
              onChange?.({
                lat: Number(next.lat.toFixed(6)),
                lng: Number(next.lng.toFixed(6)),
              });
            },
          }}
        />

        <MapClickHandler onChange={onChange} />
        <MapViewSync value={value} />
        <MapSizeSync />
      </MapContainer>

      <div className="pointer-events-none absolute left-1/2 top-2 z-[400] w-[calc(100%-1rem)] max-w-max -translate-x-1/2 rounded bg-white/90 px-2.5 py-1 text-center text-[10px] font-semibold leading-snug text-zinc-700 shadow-sm">
        Klik peta atau geser pin untuk menentukan lokasi mitra
      </div>
    </div>
  );
}
