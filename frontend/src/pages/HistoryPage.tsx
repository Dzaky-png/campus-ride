import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../data/ubbLandmarks';
import { apiGetBookings, apiGetFares, extractApiError } from '../services/api';
import {
  BOOKING_STATUS_LABEL,
  Booking,
  FareSetting,
  VEHICLE_TYPE_LABEL,
} from '../types/campusRide';

type FilterTab = 'all' | 'active' | 'completed' | 'cancelled';

export function HistoryPage() {
  const { isAuthenticated } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [fares, setFares] = useState<FareSetting[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fareErrorMsg, setFareErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setFareErrorMsg(null);
    apiGetFares()
      .then(setFares)
      .catch((err) => {
        setFares([]);
        setFareErrorMsg(extractApiError(err, 'Gagal memuat tarif resmi dari database.'));
      });
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setBookings([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    apiGetBookings()
      .then(setBookings)
      .catch((err) => setErrorMsg(extractApiError(err, 'Gagal memuat riwayat perjalanan.')))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'active' && !['PENDING', 'ACCEPTED'].includes(b.status)) {
      return false;
    }
    if (filter === 'completed' && b.status !== 'COMPLETED') return false;
    if (filter === 'cancelled' && b.status !== 'CANCELLED') return false;

    if (searchTerm.trim().length > 0) {
      const q = searchTerm.trim().toLowerCase();
      const matchId = String(b.booking_id).includes(q);
      const matchPickup = b.pickup_address.toLowerCase().includes(q);
      const matchDest = b.destination_address.toLowerCase().includes(q);
      const matchDriver = (b.driver_name || '').toLowerCase().includes(q);
      return matchId || matchPickup || matchDest || matchDriver;
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Riwayat Pemesanan
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Catatan seluruh pemesanan tumpangan Anda dari database Campus Ride sebagai penumpang maupun pengendara.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari rute, pengendara, atau ID..."
                className="h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 w-56 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'active', label: 'Aktif' },
                  { id: 'completed', label: 'Selesai' },
                  { id: 'cancelled', label: 'Dibatalkan' },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {!isAuthenticated ? (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Masuk ke akun Anda untuk melihat seluruh catatan perjalanan yang tersimpan di database.
            </p>
            <Link
              to="/masuk"
              className="mt-4 inline-flex px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              Masuk Sekarang
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Belum ada data perjalanan untuk filter atau pencarian ini.
            </p>
            <Link
              to="/pesan"
              className="mt-4 inline-flex px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              Pesan Tumpangan Pertama
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div
              className={`${
                selectedBooking ? 'lg:col-span-8' : 'lg:col-span-12'
              } bg-white border border-slate-200 rounded-2xl overflow-hidden`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-4">ID &amp; Tanggal</th>
                      <th className="py-3.5 px-4">Rute Perjalanan</th>
                      <th className="py-3.5 px-4">Pengendara &amp; Kendaraan</th>
                      <th className="py-3.5 px-4 text-right">Jarak</th>
                      <th className="py-3.5 px-4 text-right">Total Biaya</th>
                      <th className="py-3.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBookings.map((b) => (
                      <tr
                        key={b.booking_id}
                        onClick={() => setSelectedBooking(b)}
                        className={`cursor-pointer transition-colors ${
                          selectedBooking?.booking_id === b.booking_id
                            ? 'bg-emerald-50/50'
                            : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <p className="font-mono-num font-semibold text-slate-900">
                            #{b.booking_id}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {new Date(b.created_at).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-slate-900">{b.pickup_address}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            → {b.destination_address}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-slate-900">
                            {b.driver_name || 'Menunggu penugasan'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {b.license_plate
                              ? `${b.vehicle_brand} · ${b.license_plate}`
                              : b.vehicle_type
                                ? VEHICLE_TYPE_LABEL[b.vehicle_type]
                                : '-'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-mono-num text-slate-700 whitespace-nowrap">
                          {Number(b.distance).toFixed(2)} km
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {formatRupiah(b.total_amount)}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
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

            {selectedBooking && (
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Detail Pesanan #{selectedBooking.booking_id}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSelectedBooking(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>

                <div className="space-y-2 text-sm text-slate-700 border-t border-slate-100 pt-3">
                  <p>
                    <span className="font-semibold text-slate-900">Status:</span>{' '}
                    {BOOKING_STATUS_LABEL[selectedBooking.status] || selectedBooking.status}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Jemput:</span>{' '}
                    {selectedBooking.pickup_address}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Tujuan:</span>{' '}
                    {selectedBooking.destination_address}
                  </p>
                  <p className="tabular-nums">
                    <span className="font-semibold text-slate-900">Jarak &amp; Biaya:</span>{' '}
                    {Number(selectedBooking.distance).toFixed(2)} km ·{' '}
                    {formatRupiah(selectedBooking.total_amount)}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Pengendara:</span>{' '}
                    {selectedBooking.driver_name || 'Belum ditugaskan'}
                  </p>
                  {selectedBooking.license_plate && (
                    <p>
                      <span className="font-semibold text-slate-900">Kendaraan:</span>{' '}
                      {selectedBooking.vehicle_brand} ({selectedBooking.license_plate})
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Referensi Tarif Resmi Kampus (fare_settings) */}
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Pengaturan Tarif Resmi Campus Ride (fare_settings)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Acuan perhitungan biaya perjalanan dari tabel fare_settings di database.
        </p>

        {fareErrorMsg ? (
          <div className="mt-4 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {fareErrorMsg}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fares.map((f) => (
              <div
                key={f.setting_id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-display text-base font-bold text-slate-900">
                    Tarif Standar #{f.setting_id}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    Tarif Dasar {formatRupiah(f.base_fare)} · Tambahan {formatRupiah(f.price_per_km)}/km
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Biaya per km</p>
                  <p className="font-display text-lg font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(f.price_per_km)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
