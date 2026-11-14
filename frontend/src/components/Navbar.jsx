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
    role: 'customer',
    phone: '081278901234',
    name: 'Rizky Pratama (Mahasiswa UBB)',
    shortLabel: 'Pelanggan (Rizky)',
    tag: 'UBB',
    tagClass: 'text-red-400',
  },
  {
    id: 1,
    role: 'mechanic',
    phone: '081271829301',
    name: 'Pos Montir 1 - Balunijuk UBB (BSM)',
    shortLabel: 'Pos 1 • Balunijuk (BSM)',
    tag: 'Zona 1',
    tagClass: 'text-emerald-400',
  },
  {
    id: 2,
    role: 'mechanic',
    phone: '081368904412',
    name: 'Pos Montir 2 - Selindung Baru (Wong Kito)',
    shortLabel: 'Pos 2 • Selindung (Wong Kito)',
    tag: 'Zona 2',
    tagClass: 'text-emerald-400',
  },
  {
    id: 3,
    role: 'mechanic',
    phone: '082175261096',
    name: 'Pos Montir 3 - Gabek Dua (Ahiung)',
    shortLabel: 'Pos 3 • Gabek Dua (Ahiung)',
    tag: 'Zona 2',
    tagClass: 'text-emerald-400',
  },
  {
    id: 4,
    role: 'mechanic',
    phone: '081274996753',
    name: 'Pos Montir 4 - Pangkalpinang Pusat (Adil)',
    shortLabel: 'Pos 4 • Pusat Kota (Adil)',
    tag: 'Zona 2',
    tagClass: 'text-emerald-400',
  },
  {
    id: 999,
    role: 'admin',
    phone: '081100001111',
    name: 'Admin Dispatch GIS Bangka',
    shortLabel: 'Administrator GIS',
    tag: 'Pusat',
    tagClass: 'text-blue-400',
  },
];

export default function Navbar({ activePage, setActivePage }) {
  const { user, logout, quickSwitch } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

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
    {
      id: 'mechanic',
      label: 'Panel Montir',
      icon: Wrench,
      badge: '4 Posko Siaga',
    },
    {
      id: 'admin',
      label: 'Monitoring GIS',
      icon: Compass,
      badge: 'Disposisi Pusat',
    },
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
    <header className="sticky top-0 z-[1100] bg-slate-900 border-b border-slate-800 text-white shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand Logo & Title */}
          <div
            className="flex items-center gap-3 cursor-pointer select-none shrink-0"
            onClick={() => setActivePage('customer')}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 via-rose-500 to-amber-500 flex items-center justify-center shadow-lg shadow-red-500/20 ring-2 ring-red-400/30">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight text-white">
                  TitikKunci
                </span>
                <span className="bg-red-500/20 border border-red-500/30 text-red-400 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                  Darurat GIS
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Bengkel Panggil Pangkalpinang & Balunijuk
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-800/80 p-1 rounded-2xl border border-slate-700/70">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md ring-1 ring-red-400/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                  }`}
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
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-950/70 border border-red-800/70 text-red-300 hover:bg-red-900/60 hover:text-red-200 text-xs font-medium transition-colors whitespace-nowrap"
              title="Hotline Posko Darurat Balunijuk UBB"
            >
              <PhoneCall className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="hidden xl:inline text-[11px]">Hotline 24 Jam:</span>
              <span className="font-bold text-white">0812-7182-9301</span>
            </a>

            {/* User Profile or Login */}
            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 hover:border-slate-600 text-xs text-slate-200 transition-colors"
                >
                  <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-amber-300 font-bold text-xs border border-slate-600 shrink-0">
                    {user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="text-left max-w-[135px] truncate">
                    <div className="font-semibold text-white truncate text-[11px]">
                      {user.full_name}
                    </div>
                    <div className="text-[10px] text-slate-400 capitalize">
                      {user.role === 'customer'
                        ? 'Pelanggan'
                        : user.role === 'mechanic'
                        ? `Montir • Pos #${user.id || 1}`
                        : 'Admin GIS'}
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {/* User Dropdown */}
                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 py-2 z-[1150] text-xs">
                    <div className="px-4 py-2.5 border-b border-slate-700/70">
                      <p className="font-bold text-white truncate">{user.full_name}</p>
                      <p className="text-slate-400 text-[11px] font-mono mt-0.5">
                        {user.phone_number}
                      </p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-700 text-amber-300 border border-slate-600">
                        Peran:{' '}
                        {user.role === 'customer'
                          ? 'Pelanggan (Mahasiswa)'
                          : user.role === 'mechanic'
                          ? 'Montir Siaga'
                          : 'Admin GIS'}
                      </span>
                    </div>

                    {/* Fast Demo Role Switcher */}
                    <div className="px-3 py-2 bg-slate-900/60 my-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400 mb-1.5 px-1">
                        Simulasi Ganti Peran / Posko:
                      </p>
                      <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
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
                                  ? 'bg-slate-700 text-white font-semibold'
                                  : 'text-slate-300 hover:bg-slate-700/60'
                              }`}
                            >
                              <span className="truncate pr-2">{acc.shortLabel}</span>
                              <span className={`text-[9px] font-bold shrink-0 ${acc.tagClass}`}>
                                {acc.tag}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Akses Langsung Form Login & Daftar Akun Baru */}
                    <div className="px-2 py-1 border-t border-slate-700/70 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          setActivePage('register');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-700/60 text-emerald-300 font-medium flex items-center gap-2 transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Daftar Akun Pelanggan Baru</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          setActivePage('login');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-700/60 text-slate-300 font-medium flex items-center gap-2 transition-colors"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Halaman Login Manual</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setUserDropdownOpen(false);
                          setActivePage('login');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-red-500/15 text-red-400 hover:text-red-300 font-medium flex items-center gap-2 transition-colors"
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
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" /> Masuk
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('register')}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-md"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Daftar
                </button>
              </div>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              aria-label="Buka Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-3 border-t border-slate-800 space-y-2">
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
                  className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold ${
                    isActive
                      ? 'bg-red-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{item.badge}</span>
                </button>
              );
            })}

            {/* Mobile Auth & Switcher Options */}
            <div className="pt-2 border-t border-slate-800 flex flex-col gap-1.5">
              {user ? (
                <>
                  <div className="px-3 py-1 flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium truncate">{user.full_name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileMenuOpen(false);
                        setActivePage('login');
                      }}
                      className="text-red-400 font-bold shrink-0 ml-2"
                    >
                      Logout
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 px-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('register');
                        setMobileMenuOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 text-center text-xs font-semibold text-emerald-300"
                    >
                      Daftar Akun
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('login');
                        setMobileMenuOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 text-center text-xs font-semibold text-slate-200"
                    >
                      Ganti Akun
                    </button>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('login');
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 text-center text-xs font-semibold text-slate-200"
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('register');
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-red-600 text-center text-xs font-semibold text-white"
                  >
                    Daftar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}