import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { BookRidePage } from './pages/BookRidePage';
import { DriverPortalPage } from './pages/DriverPortalPage';
import { DriverRegisterPage } from './pages/DriverRegisterPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { PassengerDashboardPage } from './pages/PassengerDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/penumpang" element={<PassengerDashboardPage />} />
              <Route path="/pesan" element={<BookRidePage />} />
              <Route path="/pengendara" element={<DriverPortalPage />} />
              <Route path="/daftar-pengendara" element={<DriverRegisterPage />} />
              <Route path="/riwayat" element={<HistoryPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/masuk" element={<AuthPage defaultMode="login" />} />
              <Route path="/daftar" element={<AuthPage defaultMode="register" />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </main>
          <footer className="bg-white border-t border-slate-200 py-8 mt-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
              <p>
                Campus Ride · Wilayah Operasional Universitas Bangka Belitung (UBB), Balunijuk, Kab. Bangka
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <Link to="/penumpang" className="hover:text-slate-900 transition-colors">
                  Dashboard Penumpang
                </Link>
                <Link to="/pesan" className="hover:text-slate-900 transition-colors">
                  Pesan Tumpangan
                </Link>
                <Link to="/daftar-pengendara" className="hover:text-slate-900 transition-colors">
                  Daftar Pengendara
                </Link>
                <Link to="/riwayat" className="hover:text-slate-900 transition-colors">
                  Riwayat
                </Link>
                <Link to="/admin" className="hover:text-slate-900 transition-colors">
                  Admin
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
