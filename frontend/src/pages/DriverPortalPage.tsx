import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, Car, CheckCircle2, MapPin, RefreshCw, ShieldAlert } from 'lucide-react';
import { CampusMap } from '../components/CampusMap';
import { useAuth } from '../context/AuthContext';
import { ALL_LANDMARKS, formatRupiah, UBB_CENTER } from '../data/ubbLandmarks';
import {
  apiGetIncomingDriverBookings,
  apiRegisterVehicle,
  apiUpdateBookingStatus,
  apiUpdateDriverLocation,
  apiUpdateDriverStatus,
  extractApiError,
} from '../services/api';
import {
  AvailabilityStatus,
  Booking,
  BookingStatus,
  VEHICLE_TYPE_LABEL,
  VehicleType,
} from '../types/campusRide';

const STATUS_BADGE_TEXT: Record<BookingStatus, string> = {
  PENDING: 'Pesanan Baru',
  ACCEPTED: 'Sedang Berlangsung',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

const DRIVER_STATUS_OPTIONS: {
  value: AvailabilityStatus;
  codeLabel: string;
  desc: string;
}[] = [
  {
    value: 'AVAILABLE',
    codeLabel: 'AVAILABLE',
    desc: 'Siap menerima pesanan terdekat',
  },
  {
    value: 'BUSY',
    codeLabel: 'BUSY',
    desc: 'Sedang mengantar atau tidak menerima order baru',
  },
  {
    value: 'OFFLINE',
    codeLabel: 'OFFLINE',
    desc: 'Tidak aktif di peta pencarian',
  },
];

export function DriverPortalPage() {
  const {
    isAuthenticated,
    user,
    driver,
    vehicles,
    refreshProfile,
    setDriverAndVehicles,
    upgradeToDriver,
  } = useAuth();

  const [driverLat, setDriverLat] = useState<number>(
    driver?.current_location?.lat ?? ALL_LANDMARKS[0].lat
  );
  const [driverLng, setDriverLng] = useState<number>(
    driver?.current_location?.lng ?? ALL_LANDMARKS[0].lng
  );

  // Form kendaraan (vehicle_type: MOTORCYCLE/CAR, license_plate, vehicle_brand)
  const [vehicleType, setVehicleType] = useState<VehicleType>('MOTORCYCLE');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [licensePlate, setLicensePlate] = useState('');

  const [incomingBookings, setIncomingBookings] = useState<Booking[]>([]);
  const pickupMarkers = useMemo(
    () =>
      incomingBookings.map((booking) => ({
        bookingId: booking.booking_id,
        lat: booking.pickup_location.lat,
        lng: booking.pickup_location.lng,
        pickupAddress: booking.pickup_address,
        passengerName: booking.passenger_name,
      })),
    [incomingBookings]
  );
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (driver?.current_location) {
      setDriverLat(driver.current_location.lat);
      setDriverLng(driver.current_location.lng);
    }
  }, [driver]);

  const isDriverReady = Boolean(driver && vehicles.length > 0);

  const loadIncomingOrders = useCallback(async () => {
    if (!isAuthenticated || !isDriverReady) return;
    setLoadingBookings(true);
    try {
      const list = await apiGetIncomingDriverBookings();
      setIncomingBookings(list);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal memuat pesanan masuk.'));
    } finally {
      setLoadingBookings(false);
    }
  }, [isAuthenticated, isDriverReady]);

  useEffect(() => {
    loadIncomingOrders();
  }, [loadIncomingOrders]);

  const handleRegisterDriverProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      await upgradeToDriver({
        current_location: { lat: driverLat, lng: driverLng },
      });
      setSuccessMsg(
        'Profil lokasi pengendara berhasil disimpan. Silakan pastikan kendaraan Anda terdaftar.'
      );
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal menyimpan data pengendara.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterVehicle = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await apiRegisterVehicle({
        vehicle_type: vehicleType,
        license_plate: licensePlate,
        vehicle_brand: vehicleBrand,
      });
      setDriverAndVehicles(driver, res.vehicles);
      setVehicleBrand('');
      setLicensePlate('');
      setSuccessMsg(
        'Kendaraan berhasil didaftarkan! Sekarang Anda dapat mengaktifkan status AVAILABLE.'
      );
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal mendaftarkan kendaraan.'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangeStatus = async (availabilityStatus: AvailabilityStatus) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const updated = await apiUpdateDriverStatus(availabilityStatus);
      setDriverAndVehicles(updated, vehicles);
      setSuccessMsg(`Status pengendara diperbarui menjadi ${availabilityStatus}.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal memperbarui status pengendara.'));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateLocation = async (lat: number, lng: number) => {
    setDriverLat(lat);
    setDriverLng(lng);
    if (!driver) return;
    try {
      const updated = await apiUpdateDriverLocation({ lat, lng });
      setDriverAndVehicles(updated, vehicles);
      setSuccessMsg(`Lokasi pengendara diperbarui ke (${lat.toFixed(4)}, ${lng.toFixed(4)}).`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal memperbarui lokasi pada server.'));
    }
  };

  const handleBookingAction = async (
    bookingId: number,
    nextStatus: 'ACCEPTED' | 'COMPLETED' | 'CANCELLED'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiUpdateBookingStatus(bookingId, nextStatus);
      await Promise.all([loadIncomingOrders(), refreshProfile()]);
      setSuccessMsg(`Status pesanan #${bookingId} diperbarui menjadi ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal memperbarui status pesanan.'));
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Dashboard Pengendara Campus Ride
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            Masuk akun terlebih dahulu atau isi formulir registrasi pengendara beserta data kendaraan wajib untuk mulai menerima pesanan di UBB Balunijuk.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/masuk"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              Masuk Akun
            </Link>
            <Link
              to="/daftar-pengendara"
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
            >
              Daftar Pengendara &amp; Kendaraan
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Dashboard Pengendara · Status Operasional
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Halo, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Atur status ketersediaan (AVAILABLE, BUSY, OFFLINE), perbarui lokasi pada peta UBB, dan kelola pesanan penumpang.
          </p>
        </div>

        {/* Kontrol Status AVAILABLE / BUSY / OFFLINE */}
        {isDriverReady && driver && (
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-1.5 self-start">
            {DRIVER_STATUS_OPTIONS.map((opt) => {
              const active = driver.availability_status === opt.value;
              const activeClass =
                opt.value === 'AVAILABLE'
                  ? 'bg-emerald-600 text-white'
                  : opt.value === 'BUSY'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-900 text-white';
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={saving}
                  onClick={() => handleChangeStatus(opt.value)}
                  title={opt.desc}
                  className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                    active ? activeClass : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {opt.codeLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ringkasan Status Pengendara Saat Ini */}
      {isDriverReady && driver && (
        <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Status Ketersediaan</p>
            <p
              className={`mt-1 font-display text-lg font-bold ${
                driver.availability_status === 'AVAILABLE'
                  ? 'text-emerald-700'
                  : driver.availability_status === 'BUSY'
                    ? 'text-amber-700'
                    : 'text-slate-700'
              }`}
            >
              {driver.availability_status}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">ID Pengendara</p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
              #{driver.driver_id}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Lokasi Saat Ini</p>
            <p className="mt-1 font-mono-num text-sm font-bold text-slate-900 truncate">
              {driver.current_location
                ? `${driver.current_location.lat.toFixed(4)}, ${driver.current_location.lng.toFixed(4)}`
                : 'Belum diatur'}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Kendaraan Utama</p>
            <p className="mt-1 font-display text-base font-bold text-slate-900 truncate">
              {vehicles[0].vehicle_brand} · {vehicles[0].license_plate}
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900"
        >
          {successMsg}
        </div>
      )}

      {/* Peringatan Ketentuan Wajib Kendaraan */}
      {!isDriverReady && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-950">
                Registrasi Pengendara &amp; Kendaraan Wajib Sebelum Mengaktifkan AVAILABLE
              </p>
              <p className="mt-1 text-sm text-amber-900">
                Simpan lokasi profil pengendara dan daftarkan minimal satu kendaraan Anda di bawah ini agar akun dapat diubah ke status AVAILABLE dan menerima pesanan.
              </p>
            </div>
          </div>
          <Link
            to="/daftar-pengendara"
            className="px-4 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-center"
          >
            Buka Formulir Terpadu
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Kolom Kiri: Pesanan Masuk + Profil & Kendaraan */}
        <div className="lg:col-span-6 space-y-6">
          {isDriverReady && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Pesanan Masuk &amp; Tugas Aktif
                </h2>
                <button
                  type="button"
                  onClick={loadIncomingOrders}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang</span>
                </button>
              </div>

              {incomingBookings.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  Belum ada pesanan masuk saat ini. Pastikan status Anda <strong>AVAILABLE</strong>.
                </div>
              ) : (
                <div className="space-y-3">
                  {incomingBookings.map((b) => (
                    <div
                      key={b.booking_id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-emerald-700">
                          {STATUS_BADGE_TEXT[b.status] || b.status} · Pesanan #{b.booking_id}
                        </span>
                        <span className="font-display text-base font-bold text-slate-900 tabular-nums">
                          {formatRupiah(b.total_amount)}
                        </span>
                      </div>

                      <div className="text-sm text-slate-700 space-y-1">
                        <p>
                          <span className="font-semibold text-slate-900">Penumpang:</span>{' '}
                          {b.passenger_name} ({b.passenger_phone})
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">Jemput:</span>{' '}
                          {b.pickup_address}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">Tujuan:</span>{' '}
                          {b.destination_address}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          Jarak: {Number(b.distance).toFixed(2)} km
                        </p>
                      </div>

                      <div className="pt-2 flex flex-wrap gap-2">
                        {b.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.booking_id, 'ACCEPTED')}
                            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Terima Pesanan (ACCEPTED)
                          </button>
                        )}
                        {b.status === 'ACCEPTED' && (
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.booking_id, 'COMPLETED')}
                            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Selesaikan Perjalanan (COMPLETED)
                          </button>
                        )}
                        {(b.status === 'PENDING' || b.status === 'ACCEPTED') && (
                          <button
                            type="button"
                            onClick={() => handleBookingAction(b.booking_id, 'CANCELLED')}
                            className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            Tolak / Batalkan
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Profil Pengendara (tabel drivers) */}
          <form
            onSubmit={handleRegisterDriverProfile}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                1. Profil Lokasi Pengendara (Tabel drivers)
              </h2>
              {driver && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Terdaftar (#{driver.driver_id})</span>
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <p>
                <span className="font-semibold text-slate-900">Koordinat current_location:</span>{' '}
                <span className="font-mono-num">
                  {driverLat.toFixed(5)}, {driverLng.toFixed(5)}
                </span>
              </p>
              <p className="text-slate-500">
                Klik titik mana saja di peta atau pilih lokasi cepat di sebelah kanan untuk memperbarui titik stand-by Anda.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {driver ? 'Simpan Koordinat Pengendara' : 'Aktifkan Profil Pengendara'}
            </button>
          </form>

          {/* Pendaftaran Kendaraan (tabel vehicles) */}
          <form
            onSubmit={handleRegisterVehicle}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                2. Data Kendaraan Wajib (Tabel vehicles)
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {vehicles.length} terdaftar
              </span>
            </div>

            {vehicles.length > 0 && (
              <div className="space-y-2">
                {vehicles.map((v) => (
                  <div
                    key={v.vehicle_id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      {v.vehicle_type === 'CAR' ? (
                        <Car className="w-4 h-4 text-emerald-700" />
                      ) : (
                        <Bike className="w-4 h-4 text-emerald-700" />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">{v.vehicle_brand}</p>
                        <p className="text-xs text-slate-600">
                          {v.license_plate} · {VEHICLE_TYPE_LABEL[v.vehicle_type]}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label
                  htmlFor="veh-type"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Jenis Kendaraan
                </label>
                <select
                  id="veh-type"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                >
                  <option value="MOTORCYCLE">Sepeda Motor</option>
                  <option value="CAR">Mobil</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="veh-brand"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Merek Kendaraan
                </label>
                <input
                  id="veh-brand"
                  type="text"
                  required
                  value={vehicleBrand}
                  onChange={(e) => setVehicleBrand(e.target.value)}
                  placeholder="Contoh: Honda Vario"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="veh-plate"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nomor Polisi (Plat BN)
                </label>
                <input
                  id="veh-plate"
                  type="text"
                  required
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="BN 4321 AB"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !driver}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Tambahkan Kendaraan
            </button>
          </form>
        </div>

        {/* Kolom Kanan: Pembaruan Posisi Peta Pengendara */}
        <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Posisi Pengendara di Peta UBB &amp; Pangkalpinang
                </h2>
                <p className="text-xs text-slate-600">
                  Klik peta untuk memperbarui lokasi Anda. Titik jemput pesanan masuk ditandai dengan label oranye.
                </p>
              </div>
              <select
                aria-label="Pilih lokasi cepat pengendara"
                onChange={(e) => {
                  const lm = ALL_LANDMARKS.find((l) => l.id === e.target.value);
                  if (lm) handleUpdateLocation(lm.lat, lm.lng);
                }}
                defaultValue=""
                className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800"
              >
                <option value="" disabled>
                  Pindah cepat ke titik UBB / PKP...
                </option>
                {ALL_LANDMARKS.map((lm) => (
                  <option key={lm.id} value={lm.id}>
                    {lm.name}
                  </option>
                ))}
              </select>
            </div>

            <CampusMap
              driverLocation={{
                lat: driverLat || UBB_CENTER.lat,
                lng: driverLng || UBB_CENTER.lng,
                label: 'Posisi Anda Saat Ini',
              }}
              pickupMarkers={pickupMarkers}
              landmarks={ALL_LANDMARKS}
              onMapClick={handleUpdateLocation}
              onSelectLandmark={(lm) => handleUpdateLocation(lm.lat, lm.lng)}
              heightClass="h-[380px] lg:h-[520px]"
            />

            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>Koordinat Tersimpan (POINT SRID 4326):</span>
              </span>
              <span className="font-mono-num text-slate-900">
                {driverLat.toFixed(5)}, {driverLng.toFixed(5)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
