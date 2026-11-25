import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Wrench,
  PhoneCall,
  LogOut,
  LogIn,
  UserPlus,
  Compass,
  Bike,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';

const DEMO_SWITCH_ACCOUNTS = [
  {
    id: 1,
    role: 'mechanic',
    phone: '081271829301',
    name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
    shortLabel: 'Pos 1 • Balunijuk (BSM)',
    tag: 'Zona 1',
    lightTagClass: 'text-emerald-700 bg-emerald-50',
    darkTagClass: 'text-emerald-400 bg-emerald-500/10',
  },
  {
    id: 2,
    role: 'mechanic',
    phone: '081368904412',
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    shortLabel: 'Pos 2 • Selindung (Wong Kito)',
    tag: 'Zona 2',
    lightTagClass: 'text-blue-700 bg-blue-50',
    darkTagClass: 'text-blue-400 bg-blue-500/10',
  },
  {
    id: 3,
    role: 'mechanic',
    phone: '082175261096',
    name: 'Pos Montir 3 - Gabek Dua (Ahiung)',
    shortLabel: 'Pos 3 • Gabek Dua (Ahiung)',
    tag: 'Zona 2',
    lightTagClass: 'text-blue-700 bg-blue-50',
    darkTagClass: 'text-blue-400 bg-blue-500/10',
  },
  {
    id: 4,
    role: 'mechanic',
    phone: '081274996753',
    name: 'Pos Montir 4 - Pusat Kota Tamansari (Adil)',
    shortLabel: 'Pos 4 • Tamansari (Adil)',
    tag: 'Zona 3',
    lightTagClass: 'text-amber-700 bg-amber-50',
    darkTagClass: 'text-amber-400 bg-amber-500/10',
  },
  {
    id: 5,
    role: 'mechanic',
    phone: '085267418820',
    name: 'Pos Montir 5 - Kacang Pedang Gerunggang (Jaya Motor)',
    shortLabel: 'Pos 5 • Gerunggang (Jaya Motor)',
    tag: 'Zona 3',
    lightTagClass: 'text-amber-700 bg-amber-50',
    darkTagClass: 'text-amber-400 bg-amber-500/10',
  },
  {
    id: 6,
    role: 'mechanic',
    phone: '081373194508',
    name: 'Pos Montir 6 - Semabung & Bukit Intan (Sumber Rezeki Motor)',
    shortLabel: 'Pos 6 • Semabung (Sumber Rezeki)',
    tag: 'Zona 4',
    lightTagClass: 'text-violet-700 bg-violet-50',
    darkTagClass: 'text-violet-400 bg-violet-500/10',
  },
  {
    id: 999,
    role: 'admin',
    phone: '081100001111',
    name: 'Admin Dispatch GIS Bangka',
    shortLabel: 'Administrator GIS',
    tag: 'Pusat',
    lightTagClass: 'text-slate-700 bg-slate-100',
    darkTagClass: 'text-sky-400 bg-sky-500/10',
  },
];

export default function Navbar({ activePage, setActivePage }) {
  const { user, logout, quickSwitch } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const isOperationalMode = activePage === 'mechanic' || activePage === 'admin';
  const isPartnerOrAdmin =
    Boolean(user) && ['mechanic', 'shop', 'admin'].includes(user.role);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems = [
    {
      id: 'customer',
      label: 'Panggil Montir',
      icon: Bike,
      badge: 'Mahasiswa / Warga',
    },
    ...(user?.role === 'mechanic'
      ? [{ id: 'mechanic', label: 'Panel Montir', icon: Wrench, badge: '6 Posko Siaga' }]
      : []),
    ...(user?.role === 'admin'
      ? [{ id: 'admin', label: 'Monitoring GIS', icon: Compass, badge: 'Disposisi Pusat' }]
      : []),
  ];

  const handleSwitchAccount = (acc) => {
    quickSwitch(acc.role, acc.phone, acc.name, acc.id);
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    if (acc.role === 'mechanic') {
      setActivePage('mechanic');
    } else if (acc.role === 'admin') {
      setActivePage('admin');
    } else {
      setActivePage('customer');
    }
  };

  return (
    <header
      className={`sticky top-0 z-[1100] backdrop-blur-md border-b transition-colors duration-200 ${
        isOperationalMode
          ? 'bg-slate-950/95 border-slate-800/80 text-slate-100 shadow-lg'
          : 'bg-white/95 border-slate-200/80 text-slate-900 shadow-sm'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand Logo & Title */}
          <div
            className="flex items-center gap-2.5 cursor-pointer select-none shrink-0"
            onClick={() => {
              setActivePage('customer');
              setMobileMenuOpen(false);
            }}
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-red-600 flex items-center justify-center shadow-sm">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`font-extrabold text-base sm:text-lg tracking-tight ${
                    isOperationalMode ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  TitikKunci
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider ${
                    isOperationalMode
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  Darurat GIS
                </span>
              </div>
              <p
                className={`text-[11px] hidden sm:block ${
                  isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                Bengkel Panggil Pangkalpinang & Balunijuk
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav
            className={`hidden md:flex items-center gap-1 p-1 rounded-2xl ${
              isOperationalMode
                ? 'bg-slate-900 border border-slate-800/80'
                : 'bg-slate-100 border border-slate-200/70'
            }`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;

              let activeBtnClass = '';
              if (isActive) {
                if (isOperationalMode) {
                  activeBtnClass =
                    item.id === 'mechanic'
                      ? 'bg-slate-800 text-emerald-300 shadow-sm'
                      : 'bg-slate-800 text-sky-300 shadow-sm';
                } else {
                  activeBtnClass =
                    item.id === 'customer'
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm';
                }
              } else {
                activeBtnClass = isOperationalMode
                  ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70';
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${activeBtnClass}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Action Section */}
          <div className="hidden sm:flex items-center gap-2.5 shrink-0">
            {/* Quick Emergency Hotline */}
            <a
              href="tel:081271829301"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                isOperationalMode
                  ? 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
                  : 'bg-red-50 border border-red-200/70 text-red-700 hover:bg-red-100/80'
              }`}
              title="Hotline Posko Darurat Balunijuk UBB"
            >
              <PhoneCall
                className={`w-3.5 h-3.5 shrink-0 ${
                  isOperationalMode ? 'text-rose-400' : 'text-red-600'
                }`}
              />
              <span className="hidden xl:inline text-[11px]">Hotline 24 Jam:</span>
              <span
                className={`font-bold ${
                  isOperationalMode ? 'text-white' : 'text-red-900'
                }`}
              >
                0812-7182-9301
              </span>
            </a>

            {/* User Profile or Login */}
            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs transition-colors ${
                    isOperationalMode
                      ? 'bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200'
                      : 'bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 shadow-xs'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      isOperationalMode
                        ? 'bg-slate-800 text-emerald-300'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="text-left max-w-[135px] truncate">
                    <div
                      className={`font-semibold truncate text-[11px] ${
                        isOperationalMode ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {user.full_name}
                    </div>
                    <div
                      className={`text-[10px] capitalize ${
                        isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {user.role === 'customer'
                        ? 'Pelanggan'
                        : user.role === 'mechanic'
                        ? `Montir • Pos #${user.id || 1}`
                        : 'Admin GIS'}
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  />
                </button>

                {/* User Dropdown */}
                {userDropdownOpen && (
                  <div
                    className={`absolute right-0 mt-2 w-72 rounded-2xl shadow-2xl py-2 z-[1150] text-xs ${
                      isOperationalMode
                        ? 'bg-slate-900 border border-slate-800 text-slate-200'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    <div
                      className={`px-4 py-2.5 border-b ${
                        isOperationalMode ? 'border-slate-800' : 'border-slate-100'
                      }`}
                    >
                      <p
                        className={`font-bold truncate ${
                          isOperationalMode ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {user.full_name}
                      </p>
                      <p
                        className={`text-[11px] font-mono mt-0.5 ${
                          isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {user.phone_number}
                      </p>
                      <span
                        className={`inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          isOperationalMode
                            ? 'bg-slate-800 text-emerald-300'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Peran:{' '}
                        {user.role === 'customer'
                          ? 'Pelanggan (Mahasiswa)'
                          : user.role === 'mechanic'
                          ? 'Montir Siaga'
                          : 'Admin GIS'}
                      </span>
                    </div>

                    {/* Fast Demo Role Switcher — hanya untuk Mitra/Admin */}
                    {isPartnerOrAdmin && (
                    <div
                      className={`px-3 py-2 my-1 ${
                        isOperationalMode ? 'bg-slate-950/60' : 'bg-slate-50'
                      }`}
                    >
                      <p
                        className={`text-[10px] font-bold uppercase mb-1.5 px-1 ${
                          isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        Simulasi Ganti Peran / Posko:
                      </p>
                      <div className="flex flex-col gap-1 max-h-52 overflow-y-auto">
                        {DEMO_SWITCH_ACCOUNTS.map((acc) => {
                          const isCurrent =
                            user.role === acc.role &&
                            Number(user.id) === Number(acc.id);
                          return (
                            <button
                              key={`${acc.role}-${acc.id}`}
                              type="button"
                              onClick={() => handleSwitchAccount(acc)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition-colors ${
                                isCurrent
                                  ? isOperationalMode
                                    ? 'bg-slate-800 text-white font-semibold'
                                    : 'bg-white text-slate-900 font-semibold shadow-xs'
                                  : isOperationalMode
                                  ? 'text-slate-300 hover:bg-slate-800/70'
                                  : 'text-slate-600 hover:bg-white'
                              }`}
                            >
                              <span className="truncate pr-2">{acc.shortLabel}</span>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                  isOperationalMode
                                    ? acc.darkTagClass
                                    : acc.lightTagClass
                                }`}
                              >
                                {acc.tag}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    )}

                    {/* Akses Langsung Panel Mitra & Pendaftaran Mitra */}
                    <div
                      className={`px-2 py-1 border-t space-y-0.5 ${
                        isOperationalMode ? 'border-slate-800' : 'border-slate-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          setActivePage('register');
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-2 transition-colors ${
                          isOperationalMode
                            ? 'hover:bg-slate-800 text-emerald-400'
                            : 'hover:bg-slate-50 text-emerald-700'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Daftar Mitra</span>
                      </button>
                      {!isPartnerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserDropdownOpen(false);
                            setActivePage('login');
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-2 transition-colors ${
                            isOperationalMode
                              ? 'hover:bg-slate-800 text-slate-300'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Masuk Panel Mitra</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setUserDropdownOpen(false);
                          setActivePage('login');
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-2 transition-colors ${
                          isOperationalMode
                            ? 'hover:bg-rose-500/15 text-rose-400'
                            : 'hover:bg-red-50 text-red-600'
                        }`}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar (Logout)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePage('login')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    isOperationalMode
                      ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" /> Masuk Mitra
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('register')}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Daftar Mitra
                </button>
              </div>
            )}
          </div>

          {/* Mobile Action Bar (Quick Call + Hamburger) */}
          <div className="flex md:hidden items-center gap-2">
            <a
              href="tel:081271829301"
              className={`sm:hidden p-2.5 rounded-xl transition-colors ${
                isOperationalMode
                  ? 'bg-slate-900 text-rose-400 border border-slate-800'
                  : 'bg-red-50 text-red-600 border border-red-200/70'
              }`}
              aria-label="Telepon Hotline 24 Jam"
            >
              <PhoneCall className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`p-2.5 rounded-xl transition-colors ${
                isOperationalMode
                  ? 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              aria-label="Buka Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className={`md:hidden py-3 border-t space-y-2 ${
              isOperationalMode ? 'border-slate-800' : 'border-slate-200/80'
            }`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePage(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    isActive
                      ? item.id === 'customer'
                        ? 'bg-red-600 text-white shadow-sm'
                        : isOperationalMode
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-900 text-white'
                      : isOperationalMode
                      ? 'text-slate-300 hover:bg-slate-900'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  <span
                    className={`text-[10px] ${
                      isActive
                        ? 'text-white/80'
                        : isOperationalMode
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {item.badge}
                  </span>
                </button>
              );
            })}

            {/* Mobile Auth & Switcher Options */}
            <div
              className={`pt-2.5 border-t flex flex-col gap-2 ${
                isOperationalMode ? 'border-slate-800' : 'border-slate-200/80'
              }`}
            >
              {user ? (
                <>
                  <div className="px-2 py-1 flex items-center justify-between text-xs">
                    <div className="min-w-0">
                      <div
                        className={`font-bold truncate ${
                          isOperationalMode ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {user.full_name}
                      </div>
                      <div
                        className={`text-[11px] font-mono ${
                          isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {user.phone_number}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileMenuOpen(false);
                        setActivePage('login');
                      }}
                      className={`px-2.5 py-1.5 rounded-lg font-bold shrink-0 ml-2 ${
                        isOperationalMode
                          ? 'text-rose-400 bg-rose-500/10'
                          : 'text-red-600 bg-red-50'
                      }`}
                    >
                      Logout
                    </button>
                  </div>
                  {isPartnerOrAdmin && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePage('register');
                          setMobileMenuOpen(false);
                        }}
                        className={`px-3 py-2.5 rounded-xl text-center text-xs font-semibold ${
                          isOperationalMode
                            ? 'bg-slate-900 text-emerald-400 border border-slate-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        Daftar Mitra
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePage('login');
                          setMobileMenuOpen(false);
                        }}
                        className={`px-3 py-2.5 rounded-xl text-center text-xs font-semibold ${
                          isOperationalMode
                            ? 'bg-slate-900 text-slate-200 border border-slate-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Ganti Akun
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('login');
                      setMobileMenuOpen(false);
                    }}
                    className={`px-3 py-2.5 rounded-xl text-center text-xs font-semibold ${
                      isOperationalMode
                        ? 'bg-slate-900 text-slate-200 border border-slate-800'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    Masuk Mitra
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('register');
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-2.5 rounded-xl bg-red-600 text-center text-xs font-semibold text-white"
                  >
                    Daftar Mitra
                  </button>
                </div>
              )}

              {!isPartnerOrAdmin && (
                <p
                  className={`pt-2 text-[11px] ${
                    isOperationalMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Mitra Bengkel &amp; Toko?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('login');
                      setMobileMenuOpen(false);
                    }}
                    className="font-bold underline text-emerald-600"
                  >
                    Masuk ke Panel Mitra
                  </button>
                  {' | '}
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('register');
                      setMobileMenuOpen(false);
                    }}
                    className="font-bold underline text-emerald-600"
                  >
                    Daftar Mitra
                  </button>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}