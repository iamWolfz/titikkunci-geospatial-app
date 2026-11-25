import React from 'react';
import Navbar from './Navbar.jsx';
import { ShieldCheck, MapPin, Wrench, Database } from 'lucide-react';

export default function Layout({ children, activePage, setActivePage }) {
  // Adaptive Hybrid Theme:
  // - customer / login / register -> Clean Daylight Mode (terbaca tajam di bawah sinar matahari)
  // - mechanic / admin            -> Minimalist Dark Slate (nyaman untuk pemantauan operasional)
  const isOperationalMode = activePage === 'mechanic' || activePage === 'admin';
  const isCustomerPage = activePage === 'customer';

  return (
    <div
      className={`min-h-screen overflow-x-hidden flex flex-col font-sans transition-colors duration-200 ${
        isOperationalMode
          ? 'bg-slate-950 text-slate-100 selection:bg-red-500 selection:text-white'
          : 'bg-slate-50 text-slate-900 selection:bg-red-600 selection:text-white'
      }`}
    >
      {/* Top Adaptive Navbar */}
      <Navbar activePage={activePage} setActivePage={setActivePage} />

      {/* Main App Container */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto ${
          isCustomerPage
            ? 'px-3 sm:px-6 lg:px-8 py-3 sm:py-6'
            : 'px-4 sm:px-6 lg:px-8 py-5 sm:py-6'
        }`}
      >
        {children}
      </main>

      {/* Mobile Compact Footer khusus Halaman Pelanggan agar area bawah layar bersih untuk jempol */}
      {isCustomerPage && (
        <footer className="md:hidden border-t border-slate-200/80 bg-white text-slate-500 text-[11px] py-3 px-4 mt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-600">
              © 2026 TitikKunci Bangka Belitung
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Siaga 24 Jam
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Mitra Bengkel &amp; Toko?{' '}
            <button
              type="button"
              onClick={() => setActivePage('login')}
              className="font-bold text-emerald-700 underline"
            >
              Masuk ke Panel Mitra
            </button>
            {' | '}
            <button
              type="button"
              onClick={() => setActivePage('register')}
              className="font-bold text-emerald-700 underline"
            >
              Daftar Mitra
            </button>
          </div>
        </footer>
      )}

      {/* Full 4-Column Footer (Desktop untuk semua halaman, & Mobile untuk Admin/Mechanic/Auth) */}
      <footer
        className={`${
          isCustomerPage ? 'hidden md:block' : 'block'
        } border-t text-xs py-8 mt-10 ${
          isOperationalMode
            ? 'bg-slate-950 border-slate-800/80 text-slate-400'
            : 'bg-white border-slate-200/80 text-slate-600'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-6">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-sm">
                  <Wrench className="w-4 h-4" />
                </div>
                <span
                  className={`font-bold text-base ${
                    isOperationalMode ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  TitikKunci Bangka Belitung
                </span>
              </div>
              <p
                className={`text-xs leading-relaxed max-w-md ${
                  isOperationalMode ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                Sistem Informasi Geografis (GIS) layanan darurat montir motor terpadu untuk wilayah{' '}
                <strong className={isOperationalMode ? 'text-slate-200' : 'text-slate-900'}>
                  Balunijuk (Kampus UBB)
                </strong>
                , koridor{' '}
                <strong className={isOperationalMode ? 'text-slate-200' : 'text-slate-900'}>
                  Selindung – Gabek
                </strong>
                ,{' '}
                <strong className={isOperationalMode ? 'text-slate-200' : 'text-slate-900'}>
                  Pusat Kota Pangkalpinang
                </strong>
                , hingga{' '}
                <strong className={isOperationalMode ? 'text-slate-200' : 'text-slate-900'}>
                  Semabung – Bukit Intan – Air Itam
                </strong>{' '}
                (6 Posko &amp; 4 Toko Part).
              </p>
              <div
                className={`flex items-center gap-2 text-[11px] font-medium ${
                  isOperationalMode ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Transparansi Tarif Berdasarkan Poligon Geofence Spasial Otomatis</span>
              </div>
            </div>

            <div>
              <h4
                className={`font-bold mb-2.5 uppercase tracking-wider text-[11px] ${
                  isOperationalMode ? 'text-slate-200' : 'text-slate-900'
                }`}
              >
                Posko &amp; Cakupan Wilayah
              </h4>
              <ul
                className={`space-y-1.5 text-xs ${
                  isOperationalMode ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <li className="flex items-center gap-1.5">
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isOperationalMode ? 'text-emerald-400' : 'text-emerald-600'
                    }`}
                  />
                  <span>Zona 1: Kampus UBB &amp; Balunijuk</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isOperationalMode ? 'text-blue-400' : 'text-blue-600'
                    }`}
                  />
                  <span>Zona 2: Koridor Selindung – Gabek</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isOperationalMode ? 'text-amber-400' : 'text-amber-600'
                    }`}
                  />
                  <span>Zona 3: Pusat Kota – Gerunggang</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isOperationalMode ? 'text-violet-400' : 'text-violet-600'
                    }`}
                  />
                  <span>Zona 4: Semabung – Bukit Intan – Air Itam</span>
                </li>
              </ul>
            </div>

            <div>
              <h4
                className={`font-bold mb-2.5 uppercase tracking-wider text-[11px] ${
                  isOperationalMode ? 'text-slate-200' : 'text-slate-900'
                }`}
              >
                Teknologi Spasial
              </h4>
              <ul
                className={`space-y-1.5 text-xs ${
                  isOperationalMode ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <li className="flex items-center gap-1.5">
                  <Database
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isOperationalMode ? 'text-indigo-400' : 'text-indigo-600'
                    }`}
                  />
                  <span>MySQL 8.4 Spatial (SRID 4326)</span>
                </li>
                <li>• OSRM Road Routing &amp; Haversine</li>
                <li>• Point-in-Polygon Geofence</li>
                <li>• Leaflet Interactive GIS Engine</li>
              </ul>
            </div>
          </div>

          <div
            className={`border-t pt-4 mb-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] ${
              isOperationalMode
                ? 'border-slate-800/80 text-slate-400'
                : 'border-slate-200/80 text-slate-600'
            }`}
          >
            <span>Mitra Bengkel &amp; Toko?</span>
            <span className="flex items-center gap-3 font-semibold">
              <button
                type="button"
                onClick={() => setActivePage('login')}
                className={`underline ${
                  isOperationalMode ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                Masuk ke Panel Mitra
              </button>
              <button
                type="button"
                onClick={() => setActivePage('register')}
                className={`underline ${
                  isOperationalMode ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                Daftar Mitra
              </button>
            </span>
          </div>

          <div
            className={`border-t pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] gap-2 ${
              isOperationalMode
                ? 'border-slate-800/80 text-slate-500'
                : 'border-slate-200/80 text-slate-500'
            }`}
          >
            <p>
              © 2026 TitikKunci. Tanggap Darurat Motor Pangkalpinang - Balunijuk. Hak Cipta
              Dilindungi.
            </p>
            <p className="flex items-center gap-2 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className={isOperationalMode ? 'text-slate-400' : 'text-slate-700'}>
                Sistem GIS Aktif &amp; Siaga 24 Jam
              </span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}