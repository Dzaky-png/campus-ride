import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bike, Car, Clock, MapPin, RefreshCw } from 'lucide-react';
import { CampusMap } from '../components/CampusMap';
import { useAuth } from '../context/AuthContext';
import {
  ALL_LANDMARKS,
  formatDistanceMeters,
  formatRupiah,
  getDriverAvatar,
  PANGKALPINANG_LANDMARKS,
  UBB_LANDMARKS,
} from '../data/ubbLandmarks';
import { apiFindNearbyDrivers, apiGetBookings, extractApiError } from '../services/api';
import {
  BOOKING_STATUS_LABEL,
  Booking,
  CampusLandmark,
  NearbyDriver,
  TravelDirection,
  VEHICLE_TYPE_LABEL,
  VehicleType,
} from '../types/campusRide';

export function PassengerDashboardPage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [direction, setDirection] = useState<TravelDirection>('pkp_to_ubb');
  const [vehicleFilter, setVehicleFilter] = useState<VehicleType | 'ALL'>('ALL');
  const [selectedOrigin, setSelectedOrigin] = useState<CampusLandmark>(
    PANGKALPINANG_LANDMARKS[0]
  );
  const [nearbyDrivers, setNearbyDrivers] = useState<NearbyDriver[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [driverError, setDriverError] = useState<string | null>(null);

  const quickDestinations =
    direction === 'pkp_to_ubb' ? UBB_LANDMARKS.slice(0, 5) : PANGKALPINANG_LANDMARKS.slice(0, 5);

  const handleSwitchDirection = (nextDir: TravelDirection) => {
    if (nextDir === direction) return;
    setDirection(nextDir);
    setSelectedOrigin(
      nextDir === 'pkp_to_ubb' ? PANGKALPINANG_LANDMARKS[0] : UBB_LANDMARKS[0]
    );
  };

  const loadNearby = useCallback(async () => {
    setLoadingDrivers(true);
    setDriverError(null);
    try {
      const res = await apiFindNearbyDrivers({
        lat: selectedOrigin.lat,
        lng: selectedOrigin.lng,
        vehicle_type: vehicleFilter,
        radius: 25000,
      });
      setNearbyDrivers(res.drivers);
    } catch (err) {
      setNearbyDrivers([]);
      setDriverError(
        extractApiError(err, 'Gagal memuat daftar pengendara terdekat dari database.')
      );
    } finally {
      setLoadingDrivers(false);
    }
  }, [selectedOrigin.lat, selectedOrigin.lng, vehicleFilter]);

  useEffect(() => {
    loadNearby();
  }, [loadNearby]);

  useEffect(() => {
    if (!isAuthenticated) {
      setBookings([]);
      return;
    }
    apiGetBookings()
      .then(setBookings)
      .catch(() => setBookings([]));
  }, [isAuthenticated]);

  const activeBooking = bookings.find((b) =>
    ['PENDING', 'ACCEPTED'].includes(b.status)
  );

  const handleQuickDestination = (dest: CampusLandmark) => {
    navigate('/pesan', {
      state: {
        direction,
        pickup: selectedOrigin,
        dropoff: dest,
        vehicleType: vehicleFilter === 'CAR' ? 'CAR' : 'MOTORCYCLE',
      },
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Dashboard Penumpang */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Dashboard Penumpang · Pangkalpinang ↔ Universitas Bangka Belitung
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {isAuthenticated && user
              ? `Selamat datang, ${user.full_name}`
              : 'Jelajahi Rute Pangkalpinang & Kampus UBB'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih arah perjalanan, pantau pengendara AVAILABLE terdekat dari titik jemput, dan pesan langsung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/pesan"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <span>Pesan Tumpangan Baru</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          {!isAuthenticated && (
            <Link
              to="/masuk"
              className="inline-flex items-center px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold border border-slate-200 transition-colors whitespace-nowrap"
            >
              Masuk Akun
            </Link>
          )}
        </div>
      </div>

      {driverError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
        >
          {driverError}
        </div>
      )}

      {/* Kartu Pintasan Layanan ala Gojek/Grab */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() =>
            navigate('/pesan', {
              state: { direction: 'pkp_to_ubb', vehicleType: 'MOTORCYCLE' },
            })
          }
          className="text-left bg-white hover:border-emerald-400 border border-slate-200 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Bike className="w-5 h-5" />
          </div>
          <p className="mt-3 font-display text-base font-bold text-slate-900">
            Pangkalpinang → UBB
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Berangkat dari kota menuju kampus UBB
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            navigate('/pesan', {
              state: { direction: 'ubb_to_pkp', vehicleType: 'MOTORCYCLE' },
            })
          }
          className="text-left bg-white hover:border-emerald-400 border border-slate-200 rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Car className="w-5 h-5" />
          </div>
          <p className="mt-3 font-display text-base font-bold text-slate-900">
            UBB → Pangkalpinang
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Pulang dari kampus UBB ke Pangkalpinang
          </p>
        </button>

        <Link
          to="/riwayat"
          className="bg-white hover:border-emerald-400 border border-slate-200 rounded-2xl p-5 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <p className="mt-3 font-display text-base font-bold text-slate-900">
            Riwayat Perjalanan
          </p>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {isAuthenticated ? `${bookings.length} catatan pesanan` : 'Masuk untuk melihat'}
          </p>
        </Link>

        <Link
          to="/daftar-pengendara"
          className="bg-white hover:border-emerald-400 border border-slate-200 rounded-2xl p-5 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <p className="mt-3 font-display text-base font-bold text-slate-900">
            Jadi Pengendara
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Daftar mitra dengan kendaraan Anda
          </p>
        </Link>
      </div>

      {/* Pesanan Aktif (jika ada) */}
      {activeBooking && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              Perjalanan Aktif · Pesanan #{activeBooking.booking_id}
            </p>
            <p className="mt-1 font-display text-base font-bold text-slate-900">
              {activeBooking.pickup_address} → {activeBooking.destination_address}
            </p>
            <p className="mt-0.5 text-xs text-slate-700 tabular-nums">
              Status: {BOOKING_STATUS_LABEL[activeBooking.status]} ({activeBooking.status}) · Tarif{' '}
              {formatRupiah(activeBooking.total_amount)}
            </p>
          </div>
          <Link
            to="/pesan"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-center"
          >
            Pantau di Peta
          </Link>
        </div>
      )}

      {/* Peta Interaktif Koridor Pangkalpinang <-> UBB + Daftar Pengendara Tersedia */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => handleSwitchDirection('pkp_to_ubb')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    direction === 'pkp_to_ubb'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pangkalpinang → UBB
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchDirection('ubb_to_pkp')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    direction === 'ubb_to_pkp'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  UBB → Pangkalpinang
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
                {(['ALL', 'MOTORCYCLE', 'CAR'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setVehicleFilter(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      vehicleFilter === type
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {type === 'ALL' ? 'Semua' : type === 'MOTORCYCLE' ? 'Motor' : 'Mobil'}
                  </button>
                ))}
              </div>
            </div>

            <CampusMap
              pickup={{
                lat: selectedOrigin.lat,
                lng: selectedOrigin.lng,
                label: selectedOrigin.name,
              }}
              nearbyDrivers={nearbyDrivers}
              landmarks={ALL_LANDMARKS}
              onSelectLandmark={(lm) => setSelectedOrigin(lm)}
              heightClass="h-[380px] lg:h-[500px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Titik pantau jemput: <strong className="text-slate-900">{selectedOrigin.name}</strong>
              </span>
              <span className="text-slate-500">
                Klik titik peta di Pangkalpinang atau UBB untuk memindahkan titik jemput
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Daftar Pengendara AVAILABLE Terdekat */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                Pengendara AVAILABLE ({nearbyDrivers.length})
              </h2>
              <button
                type="button"
                onClick={loadNearby}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDrivers ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>

            {nearbyDrivers.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                Tidak ada pengendara AVAILABLE untuk filter kendaraan ini di sekitar {selectedOrigin.name}.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {nearbyDrivers.map((d) => {
                  const avatar = getDriverAvatar(d.driver_id);
                  return (
                    <div
                      key={d.driver_id}
                      className="p-3.5 rounded-xl border border-slate-200 flex items-center gap-3.5"
                    >
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={d.full_name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover shrink-0 border border-slate-200"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-800 font-display font-bold text-sm flex items-center justify-center shrink-0">
                          {d.full_name
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {d.full_name}
                          </p>
                          <span className="font-mono-num text-xs font-semibold text-emerald-700">
                            {formatDistanceMeters(d.distance_meters)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate">
                          {d.vehicle_brand} · {d.license_plate}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {VEHICLE_TYPE_LABEL[d.vehicle_type]} · {d.availability_status}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tujuan Populer Sesuai Arah */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Tujuan {direction === 'pkp_to_ubb' ? 'di Kampus UBB' : 'di Pangkalpinang'}
            </h2>
            <div className="divide-y divide-slate-100">
              {quickDestinations.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  onClick={() => handleQuickDestination(lm)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{lm.name}</p>
                    <p className="text-xs text-slate-500">{lm.category}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-emerald-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
