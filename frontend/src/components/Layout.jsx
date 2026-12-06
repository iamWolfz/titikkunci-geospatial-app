import React from 'react';
import Navbar from './Navbar.jsx';
import BrandLogo from './BrandLogo.jsx';
import { usePartnerDirectory } from '../context/PartnerDirectoryContext.jsx';
import { ShieldCheck, MapPin, Wrench, Database } from 'lucide-react';

export default function Layout({ children, activePage, setActivePage }) {
  const { mechanics, stores, zones } = usePartnerDirectory();
  // Adaptive Hybrid Theme:
  // - customer / login / register -> Clean Daylight Mode (terbaca tajam di bawah sinar matahari)
  // - mechanic / admin            -> Karbon & Aspal (zinc) — nyaman untuk pemantauan operasional
  const isOperationalMode = activePage === 'mechanic' || activePage === 'admin';
  const isCustomerPage = activePage === 'customer';

  return (
    <div
      className={`min-h-screen overflow-x-hidden flex flex-col font-sans transition-colors duration-200 ${
        isOperationalMode
          ? 'bg-zinc-950 text-zinc-100 selection:bg-red-500 selection:text-white'
          : 'bg-concrete text-zinc-900 selection:bg-red-600 selection:text-white'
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

      {/* Footer ringkas 1 baris khusus halaman pelanggan agar fokus darurat tidak terpecah */}
      {isCustomerPage ? (
        <footer className="border-t border-zinc-300/80 bg-white text-[11px] py-2.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            <span className="font-medium text-zinc-600">
              © 2026 TitikKunci Bangka Belitung
            </span>
            <span className="text-zinc-300">|</span>
            <span className="font-medium text-zinc-600">Mitra Bengkel &amp; Toko?</span>
            <button
              type="button"
              onClick={() => setActivePage('login')}
              className="font-bold text-emerald-700 underline"
            >
              Masuk Panel Mitra
            </button>
          </div>
        </footer>
      ) : (
        <footer
          className={`block border-t text-xs py-8 mt-10 ${
            isOperationalMode
              ? 'bg-zinc-950 border-zinc-800/80 text-zinc-400'
              : 'bg-white border-zinc-300/80 text-zinc-600'
          }`}
        >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-6">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" showWordmark={false} variant={isOperationalMode ? 'dark' : 'light'} />
                <span
                  className={`font-bold text-base ${
                    isOperationalMode ? 'text-white' : 'text-zinc-900'
                  }`}
                >
                  TitikKunci Bangka Belitung
                </span>
              </div>
              <p
                className={`text-xs leading-relaxed max-w-md ${
                  isOperationalMode ? 'text-zinc-400' : 'text-zinc-600'
                }`}
              >
                Sistem Informasi Geografis (GIS) layanan darurat montir motor terpadu untuk wilayah{' '}
                <strong className={isOperationalMode ? 'text-zinc-200' : 'text-zinc-900'}>
                  Balunijuk (Kampus UBB)
                </strong>
                , koridor{' '}
                <strong className={isOperationalMode ? 'text-zinc-200' : 'text-zinc-900'}>
                  Selindung – Gabek
                </strong>
                ,{' '}
                <strong className={isOperationalMode ? 'text-zinc-200' : 'text-zinc-900'}>
                  Pusat Kota Pangkalpinang
                </strong>
                , hingga{' '}
                <strong className={isOperationalMode ? 'text-zinc-200' : 'text-zinc-900'}>
                  Semabung – Bukit Intan – Air Itam
                </strong>{' '}
                ({mechanics.length} Posko &amp; {stores.length} Toko Part, {zones.length} Zona Operasi).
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
                  isOperationalMode ? 'text-zinc-200' : 'text-zinc-900'
                }`}
              >
                Posko &amp; Cakupan Wilayah
              </h4>
              <ul
                className={`space-y-1.5 text-xs ${
                  isOperationalMode ? 'text-zinc-400' : 'text-zinc-600'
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
                  isOperationalMode ? 'text-zinc-200' : 'text-zinc-900'
                }`}
              >
                Teknologi Spasial
              </h4>
              <ul
                className={`space-y-1.5 text-xs ${
                  isOperationalMode ? 'text-zinc-400' : 'text-zinc-600'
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
                ? 'border-zinc-800/80 text-zinc-400'
                : 'border-zinc-300/80 text-zinc-600'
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
                ? 'border-zinc-800/80 text-zinc-500'
                : 'border-zinc-300/80 text-zinc-500'
            }`}
          >
            <p>
              © 2026 TitikKunci. Tanggap Darurat Motor Pangkalpinang - Balunijuk. Hak Cipta
              Dilindungi.
            </p>
            <p className="flex items-center gap-2 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className={isOperationalMode ? 'text-zinc-400' : 'text-zinc-700'}>
                Sistem GIS Aktif &amp; Siaga 24 Jam
              </span>
            </p>
          </div>
        </div>
        </footer>
      )}
    </div>
  );
}