import React from 'react';
import Navbar from './Navbar.jsx';
import { ShieldCheck, MapPin, Wrench, Database } from 'lucide-react';

export default function Layout({ children, activePage, setActivePage }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-900 text-slate-100 font-sans selection:bg-red-500 selection:text-white">
      {/* Top Navbar */}
      <Navbar activePage={activePage} setActivePage={setActivePage} />

      {/* Main App Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>

      {/* Production Indonesian Footer */}
      <footer className="bg-slate-950 border-t border-slate-800/80 text-slate-400 text-xs py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-6">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-red-600 flex items-center justify-center text-white">
                  <Wrench className="w-4 h-4" />
                </div>
                <span className="font-bold text-white text-base">TitikKunci Bangka Belitung</span>
              </div>
              <p className="text-slate-400 text-xs leading-relaxed max-w-md">
                Sistem Informasi Geografis (GIS) layanan darurat montir motor terpadu untuk wilayah 
                <strong> Balunijuk (Kampus Universitas Bangka Belitung / UBB)</strong> dan koridor 
                <strong> Selindung Baru hingga Pusat Kota Pangkalpinang</strong>.
              </p>
              <div className="flex items-center gap-2 text-[11px] text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>Transparansi Tarif Berdasarkan Radius Geofence Spasial Otomatis</span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-200 mb-2.5 uppercase tracking-wider text-[11px]">
                Posko & Cakupan Wilayah
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-400">
                <li className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Zona 1: Kampus UBB & Balunijuk</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <span>Zona 2: Lintas Selindung - Gabek</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  <span>Pos 3: Alun-Alun Pangkalpinang</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-slate-200 mb-2.5 uppercase tracking-wider text-[11px]">
                Teknologi Spasial
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-400">
                <li className="flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-indigo-400" />
                  <span>MySQL 8.4 Spatial (SRID 4326)</span>
                </li>
                <li>• ST_Distance_Sphere Geodesic</li>
                <li>• ST_Contains Polygon Geofence</li>
                <li>• ST_AsGeoJSON & Leaflet Engine</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between text-slate-500 text-[11px] gap-2">
            <p>© 2026 TitikKunci. Tanggap Darurat Motor Pangkalpinang - Balunijuk. Hak Cipta Dilindungi.</p>
            <p className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Sistem GIS Aktif & Siaga 24 Jam
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
