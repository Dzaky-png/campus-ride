import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../data/ubbLandmarks';
import {
  AdminOverviewResponse,
  apiAdminUpdateDriverStatus,
  apiAdminUpdateFare,
  apiGetAdminOverview,
  extractApiError,
} from '../services/api';
import {
  AvailabilityStatus,
  BOOKING_STATUS_LABEL,
  BookingStatus,
  USER_ROLE_LABEL,
  VEHICLE_TYPE_LABEL,
} from '../types/campusRide';

type AdminTab = 'bookings' | 'drivers' | 'users' | 'fares';

export function AdminDashboardPage() {
  const { user, loginAsDemoAdmin } = useAuth();
  const [overview, setOverview] = useState<AdminOverviewResponse>({
    users: [],
    drivers: [],
    bookings: [],
    fare_settings: [],
  });
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [bookingFilter, setBookingFilter] = useState<'all' | BookingStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [settingId, setSettingId] = useState<number>(1);
  const [baseFareInput, setBaseFareInput] = useState('');
  const [pricePerKmInput, setPricePerKmInput] = useState('');

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiGetAdminOverview();
      setOverview(data);
      const firstFare = data.fare_settings[0];
      if (firstFare) {
        setSettingId(firstFare.setting_id);
        setBaseFareInput(String(firstFare.base_fare));
        setPricePerKmInput(String(firstFare.price_per_km));
      }
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal memuat data operasional dari backend.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="text-xs font-semibold text-emerald-700">
            Panel Pengelola Campus Ride UBB
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold text-slate-900">
            Dashboard Admin Operasional
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            Halaman ini dikhususkan untuk pengelola operasional kampus guna memantau data pengguna, pengendara, kendaraan, pemesanan, dan pengaturan tarif.
          </p>
          {errorMsg && <p className="mt-3 text-xs text-rose-700">{errorMsg}</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                loginAsDemoAdmin().catch((err) =>
                  setErrorMsg(extractApiError(err, 'Gagal masuk sebagai admin.'))
                );
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Masuk sebagai Admin Kampus
            </button>
            <Link
              to="/masuk"
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors"
            >
              Halaman Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const availableDriversCount = overview.drivers.filter(
    (d) => d.driver.availability_status === 'AVAILABLE'
  ).length;
  const completedBookings = overview.bookings.filter((b) => b.status === 'COMPLETED');
  const totalCompletedRevenue = completedBookings.reduce(
    (sum, b) => sum + Number(b.total_amount),
    0
  );

  const filteredBookings = overview.bookings.filter((b) => {
    if (bookingFilter !== 'all' && b.status !== bookingFilter) return false;
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.trim().toLowerCase();
      return (
        String(b.booking_id).includes(q) ||
        b.passenger_name.toLowerCase().includes(q) ||
        (b.driver_name || '').toLowerCase().includes(q) ||
        b.pickup_address.toLowerCase().includes(q) ||
        b.destination_address.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleToggleDriverStatus = async (
    driverId: number,
    availabilityStatus: AvailabilityStatus
  ) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await apiAdminUpdateDriverStatus(driverId, availabilityStatus);
      await loadOverview();
      setFeedback(`Status pengendara #${driverId} diperbarui menjadi ${availabilityStatus}.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal memperbarui status pengendara.'));
    }
  };

  const handleSaveFare = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    const base_fare = Number(baseFareInput);
    const price_per_km = Number(pricePerKmInput);

    if (!Number.isFinite(base_fare) || !Number.isFinite(price_per_km)) {
      setErrorMsg('Nilai tarif dasar dan tarif per kilometer harus valid.');
      return;
    }
    try {
      await apiAdminUpdateFare(settingId, { base_fare, price_per_km });
      await loadOverview();
      setFeedback(`Pengaturan tarif #${settingId} berhasil disimpan ke database.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal menyimpan pengaturan tarif.'));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Dashboard Admin · Universitas Bangka Belitung
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Operasional Campus Ride UBB Balunijuk
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pemantauan terpusat untuk tabel users, drivers, vehicles, bookings, dan fare_settings.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 self-start md:self-center cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      {/* 4 Kartu KPI Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Pengguna Terdaftar</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {overview.users.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">Penumpang, Pengendara &amp; Admin</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Pengendara AVAILABLE</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {availableDriversCount} / {overview.drivers.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">Siap menjemput di area UBB</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Pemesanan</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {overview.bookings.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {completedBookings.length} perjalanan selesai
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Nilai Transaksi Selesai</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(totalCompletedRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-600">Berdasarkan kolom total_amount</p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-4"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-emerald-800 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Navigasi Tab Admin */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'bookings', label: 'Monitor Pesanan' },
              { id: 'drivers', label: 'Pengendara & Kendaraan' },
              { id: 'users', label: 'Data Pengguna' },
              { id: 'fares', label: 'Pengaturan Tarif' },
            ] as { id: AdminTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'bookings' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pesanan / penumpang..."
                className="h-9 pl-9 pr-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 w-52 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <select
              aria-label="Filter status pesanan admin"
              value={bookingFilter}
              onChange={(e) => setBookingFilter(e.target.value as 'all' | BookingStatus)}
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-800"
            >
              <option value="all">Semua Status</option>
              <option value="PENDING">PENDING</option>
              <option value="ACCEPTED">ACCEPTED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
        )}
      </div>

      {/* Konten Tab 1: Monitor Pesanan */}
      {activeTab === 'bookings' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Penumpang</th>
                  <th className="py-3.5 px-4">Pengendara &amp; Kendaraan</th>
                  <th className="py-3.5 px-4">Rute Kampus UBB</th>
                  <th className="py-3.5 px-4 text-right">Jarak</th>
                  <th className="py-3.5 px-4 text-right">Total Biaya</th>
                  <th className="py-3.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900">
                      #{b.booking_id}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{b.passenger_name}</p>
                      <p className="text-xs text-slate-500">{b.passenger_phone}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">
                        {b.driver_name || 'Belum ditugaskan'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {b.license_plate
                          ? `${b.vehicle_brand} · ${b.license_plate}`
                          : b.vehicle_type
                            ? VEHICLE_TYPE_LABEL[b.vehicle_type]
                            : '-'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-900 font-medium">{b.pickup_address}</p>
                      <p className="text-xs text-slate-500">→ {b.destination_address}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-slate-700 whitespace-nowrap">
                      {Number(b.distance).toFixed(2)} km
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(b.total_amount)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          b.status === 'COMPLETED'
                            ? 'text-emerald-700'
                            : b.status === 'CANCELLED'
                              ? 'text-rose-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {BOOKING_STATUS_LABEL[b.status] || b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Konten Tab 2: Pengendara & Kendaraan */}
      {activeTab === 'drivers' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">ID &amp; Pengendara</th>
                  <th className="py-3.5 px-4">Lokasi (current_location)</th>
                  <th className="py-3.5 px-4">Kendaraan Terdaftar</th>
                  <th className="py-3.5 px-4">Status Saat Ini</th>
                  <th className="py-3.5 px-4">Ubah Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.drivers.map((row) => (
                  <tr key={row.driver.driver_id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">
                        #{row.driver.driver_id} · {row.user.full_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.user.phone_number} · {row.user.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-slate-700">
                      {row.driver.current_location
                        ? `${row.driver.current_location.lat.toFixed(5)}, ${row.driver.current_location.lng.toFixed(5)}`
                        : '-'}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.vehicles.length === 0 ? (
                        <span className="text-xs text-slate-400">Belum ada kendaraan</span>
                      ) : (
                        row.vehicles.map((v) => (
                          <div key={v.vehicle_id}>
                            <p className="font-medium text-slate-900">{v.vehicle_brand}</p>
                            <p className="text-xs text-slate-500">
                              {v.license_plate} · {VEHICLE_TYPE_LABEL[v.vehicle_type]}
                            </p>
                          </div>
                        ))
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold ${
                          row.driver.availability_status === 'AVAILABLE'
                            ? 'text-emerald-700'
                            : row.driver.availability_status === 'BUSY'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.driver.availability_status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {(['AVAILABLE', 'BUSY', 'OFFLINE'] as AvailabilityStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleToggleDriverStatus(row.driver.driver_id, st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              row.driver.availability_status === st
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Konten Tab 3: Data Pengguna */}
      {activeTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">user_id</th>
                  <th className="py-3.5 px-4">Nama Lengkap</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">No. Telepon</th>
                  <th className="py-3.5 px-4">Peran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900">
                      #{u.user_id}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-900">{u.full_name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3.5 px-4 font-mono-num text-slate-700">{u.phone_number}</td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold text-slate-800">
                        {USER_ROLE_LABEL[u.role]} ({u.role})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Konten Tab 4: Pengaturan Tarif (fare_settings) */}
      {activeTab === 'fares' && (
        <div className="max-w-xl">
          <form
            onSubmit={handleSaveFare}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Pengaturan Tarif Resmi (fare_settings)
              </h2>
              <span className="font-mono-num text-xs text-slate-500">
                setting_id #{settingId}
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tarif Dasar (base_fare · IDR)
              </label>
              <input
                type="number"
                required
                min={0}
                step={500}
                value={baseFareInput}
                onChange={(e) => setBaseFareInput(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono-num text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tarif per Kilometer (price_per_km · IDR/km)
              </label>
              <input
                type="number"
                required
                min={0}
                step={500}
                value={pricePerKmInput}
                onChange={(e) => setPricePerKmInput(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono-num text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Simpan Pengaturan Tarif
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
