import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors pb-0.5 ${
      isActive
        ? 'text-emerald-700 border-b-2 border-emerald-600'
        : 'text-slate-600 hover:text-slate-900'
    }`;

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
        {/* Zona 1: Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-emerald-600 shrink-0"
          >
            <path
              d="M12 2C7.58 2 4 5.58 4 10c0 5.25 6.4 11.15 7.42 12.04a.88.88 0 0 0 1.16 0C13.6 21.15 20 15.25 20 10c0-4.42-3.58-8-8-8Z"
              fill="currentColor"
              fillOpacity="0.16"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="12" cy="10" r="3" fill="currentColor" />
          </svg>
          <span>Campus Ride</span>
        </Link>

        {/* Zona 2: 5 Tautan Navigasi Satu Baris */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi utama">
          <NavLink to="/penumpang" className={navLinkClass}>
            Penumpang
          </NavLink>
          <NavLink to="/pesan" className={navLinkClass}>
            Pesan
          </NavLink>
          <NavLink to="/pengendara" className={navLinkClass}>
            Pengendara
          </NavLink>
          <NavLink to="/riwayat" className={navLinkClass}>
            Riwayat
          </NavLink>
          <NavLink to="/admin" className={navLinkClass}>
            Admin
          </NavLink>
        </nav>

        {/* Zona 3: 1 Aksi Utama */}
        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Keluar ({user.full_name.split(' ')[0]})
            </button>
          ) : (
            <Link
              to="/masuk"
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Masuk
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menu Seluler */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <NavLink
            to="/"
            end
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Beranda
          </NavLink>
          <NavLink
            to="/penumpang"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Dashboard Penumpang
          </NavLink>
          <NavLink
            to="/pesan"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Pesan Tumpangan
          </NavLink>
          <NavLink
            to="/pengendara"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Dashboard Pengendara
          </NavLink>
          <NavLink
            to="/riwayat"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Riwayat Pemesanan
          </NavLink>
          <NavLink
            to="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Dashboard Admin
          </NavLink>
          <div className="pt-2 border-t border-slate-100">
            {isAuthenticated && user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full px-3 py-2.5 text-left rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                Keluar ({user.full_name})
              </button>
            ) : (
              <Link
                to="/masuk"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700"
              >
                Masuk / Daftar Akun
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
