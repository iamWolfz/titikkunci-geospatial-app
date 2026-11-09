import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Wrench,
  ShieldAlert,
  PhoneCall,
  User,
  LogOut,
  LogIn,
  UserPlus,
  Compass,
  Bike,
  Activity,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';

export default function Navbar({ activePage, setActivePage }) {
  const { user, logout, quickSwitch } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const navItems = [
    {
      id: 'customer',
      label: 'Panggil Montir',
      icon: Bike,
      badge: 'Mahasiswa / Warga',
      color: 'hover:text-red-600',
    },
    {
      id: 'mechanic',
      label: 'Panel Montir',
      icon: Wrench,
      badge: 'Posko Siaga',
      color: 'hover:text-emerald-600',
    },
    {
      id: 'admin',
      label: 'Monitoring GIS',
      icon: Compass,
      badge: 'Disposisi Pusat',
      color: 'hover:text-blue-600',
    },
  ];

  return (
    <header className="sticky top-0 z-50 bg-slate-900 border-b border-slate-800 text-white shadow-xl backdrop-blur-md bg-opacity-95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Title */}
          <div
            className="flex items-center gap-3 cursor-pointer select-none"
            onClick={() => setActivePage('customer')}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 via-rose-500 to-amber-500 flex items-center justify-center shadow-lg shadow-red-500/20 ring-2 ring-red-400/30">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-amber-200 bg-clip-text text-transparent">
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
          <nav className="hidden md:flex items-center gap-1 bg-slate-800/60 p-1 rounded-2xl border border-slate-700/50">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-900/30 ring-1 ring-red-400/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Action Section */}
          <div className="hidden sm:flex items-center gap-3">
            {/* Quick Emergency Hotline */}
            <a
              href="tel:081271829301"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-950/60 border border-red-800/60 text-red-300 hover:bg-red-900/50 hover:text-red-200 text-xs font-medium transition"
              title="Hotline Bengkel Darurat UBB"
            >
              <PhoneCall className="w-3.5 h-3.5 text-red-400 animate-pulse" />
              <span className="hidden lg:inline text-[11px]">Hotline 24 Jam:</span>
              <span className="font-bold text-white">0812-7182-9301</span>
            </a>

            {/* User Profile or Login */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 hover:border-slate-600 text-xs text-slate-200 transition"
                >
                  <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-amber-300 font-bold text-xs border border-slate-600">
                    {user.full_name ? user.full_name.charAt(0) : 'U'}
                  </div>
                  <div className="text-left max-w-[120px] truncate">
                    <div className="font-semibold text-white truncate text-[11px]">{user.full_name}</div>
                    <div className="text-[10px] text-slate-400 capitalize">{user.role}</div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {/* User Dropdown */}
                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 py-2 z-50 text-xs">
                    <div className="px-4 py-2 border-b border-slate-700/60">
                      <p className="font-bold text-white">{user.full_name}</p>
                      <p className="text-slate-400 text-[11px]">{user.phone_number}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-700 text-amber-300 border border-slate-600">
                        Peran: {user.role === 'customer' ? 'Pelanggan (Mahasiswa)' : user.role === 'mechanic' ? 'Montir Siaga' : 'Admin GIS'}
                      </span>
                    </div>

                    {/* Fast Demo Role Switcher */}
                    <div className="px-3 py-2 bg-slate-900/50 my-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">Ganti Akun Demo:</p>
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            quickSwitch('customer', '081271829301', 'Rizky Pratama (Mahasiswa UBB)');
                            setUserDropdownOpen(false);
                            setActivePage('customer');
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-slate-700/60 text-[11px] text-slate-300 flex items-center justify-between"
                        >
                          <span>👤 Pelanggan (Rizky)</span>
                          <span className="text-[9px] text-slate-400">UBB</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            quickSwitch('mechanic', '081368123456', 'Budi Santoso (Pos Pangkalpinang)');
                            setUserDropdownOpen(false);
                            setActivePage('mechanic');
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-slate-700/60 text-[11px] text-slate-300 flex items-center justify-between"
                        >
                          <span>🔧 Montir (Budi Santoso)</span>
                          <span className="text-[9px] text-emerald-400">Siaga</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            quickSwitch('admin', '081100001111', 'Admin Dispatch GIS');
                            setUserDropdownOpen(false);
                            setActivePage('admin');
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-slate-700/60 text-[11px] text-slate-300 flex items-center justify-between"
                        >
                          <span>📡 Administrator GIS</span>
                          <span className="text-[9px] text-blue-400">Monitoring</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-red-500/10 text-red-400 hover:text-red-300 font-medium flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar (Logout)</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePage('login')}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" /> Masuk
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('register')}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-md shadow-red-900/30"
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
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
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

            {/* Mobile Auth options */}
            <div className="pt-2 border-t border-slate-800 flex flex-col gap-1.5">
              {user ? (
                <div className="px-3 py-1 flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">{user.full_name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="text-red-400 font-bold"
                  >
                    Logout
                  </button>
                </div>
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
