import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bike, Car, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UBB_LANDMARKS } from '../data/ubbLandmarks';
import { extractApiError } from '../services/api';
import { VehicleType } from '../types/campusRide';

export function DriverRegisterPage() {
  const { isAuthenticated, user, driver, vehicles, registerDriverFull, upgradeToDriver } =
    useAuth();
  const navigate = useNavigate();

  // Bagian akun (tabel users)
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Bagian profil pengendara (tabel drivers: current_location, availability_status)
  const [baseLandmarkId, setBaseLandmarkId] = useState(UBB_LANDMARKS[0].id);

  // Bagian data kendaraan wajib (tabel vehicles: vehicle_type, license_plate, vehicle_brand)
  const [vehicleType, setVehicleType] = useState<VehicleType>('MOTORCYCLE');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [licensePlate, setLicensePlate] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const selectedLandmark =
    UBB_LANDMARKS.find((l) => l.id === baseLandmarkId) || UBB_LANDMARKS[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!vehicleBrand.trim() || !licensePlate.trim()) {
      setErrorMsg('Merek kendaraan dan nomor polisi wajib diisi sebelum mendaftar.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isAuthenticated) {
        await registerDriverFull({
          full_name: fullName,
          phone_number: phoneNumber,
          email,
          password,
          current_location: {
            lat: selectedLandmark.lat,
            lng: selectedLandmark.lng,
          },
          vehicle_type: vehicleType,
          license_plate: licensePlate,
          vehicle_brand: vehicleBrand,
        });
      } else {
        await upgradeToDriver({
          current_location: {
            lat: selectedLandmark.lat,
            lng: selectedLandmark.lng,
          },
          vehicle_type: vehicleType,
          license_plate: licensePlate,
          vehicle_brand: vehicleBrand,
        });
      }

      setCompleted(true);
    } catch (err) {
      setErrorMsg(
        extractApiError(err, 'Gagal menyelesaikan pendaftaran pengendara dan kendaraan.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (completed || (isAuthenticated && driver && vehicles.length > 0)) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-emerald-200 rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Pendaftaran Pengendara &amp; Kendaraan Lengkap
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            Akun pengendara dan kendaraan Anda sudah tersimpan ke database dalam satu transaksi yang konsisten. Buka Dashboard Pengendara untuk mengubah status menjadi AVAILABLE dan menerima pesanan mahasiswa UBB.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/pengendara')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Buka Dashboard Pengendara
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <p className="text-xs font-semibold text-emerald-700">
          Kemitraan Mahasiswa UBB Balunijuk
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Registrasi Pengendara &amp; Kendaraan Wajib
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Setiap pengendara Campus Ride wajib mendaftarkan akun, lokasi awal di area UBB, serta data kendaraan resmi sebelum dapat mengaktifkan status AVAILABLE dan menerima pesanan.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Bagian 1: Akun Mahasiswa (tabel users) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900">
              1. Identitas Akun Pengguna (Tabel users)
            </h2>
            {isAuthenticated && user && (
              <span className="text-xs font-semibold text-emerald-700">
                Masuk sebagai {user.full_name}
              </span>
            )}
          </div>

          {isAuthenticated && user ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <p>
                <span className="font-semibold text-slate-900">Nama:</span> {user.full_name}
              </p>
              <p>
                <span className="font-semibold text-slate-900">Email:</span> {user.email}
              </p>
              <p>
                <span className="font-semibold text-slate-900">Telepon:</span> {user.phone_number}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="drv-full-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="drv-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="drv-phone-number"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nomor Telepon / WhatsApp
                </label>
                <input
                  id="drv-phone-number"
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="drv-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Email
                </label>
                <input
                  id="drv-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@ubb.ac.id"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="drv-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Kata Sandi
                </label>
                <input
                  id="drv-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bagian 2: Lokasi Awal Pengendara (tabel drivers) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            2. Lokasi Awal Pengendara di Area UBB (Tabel drivers)
          </h2>
          <div>
            <label
              htmlFor="drv-base"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Titik Stand-by Awal (current_location)
            </label>
            <select
              id="drv-base"
              value={baseLandmarkId}
              onChange={(e) => setBaseLandmarkId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {UBB_LANDMARKS.map((lm) => (
                <option key={lm.id} value={lm.id}>
                  {lm.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500 font-mono-num">
              Koordinat POINT SRID 4326 (Lat, Lng): {selectedLandmark.lat.toFixed(5)},{' '}
              {selectedLandmark.lng.toFixed(5)}
            </p>
          </div>
        </div>

        {/* Bagian 3: Data Kendaraan Wajib (tabel vehicles) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                3. Data Kendaraan Wajib (Tabel vehicles)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Wajib diisi lengkap. Pengendara tanpa kendaraan terdaftar tidak dapat menerima pesanan.
              </p>
            </div>
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Jenis Kendaraan (vehicle_type) *
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setVehicleType('MOTORCYCLE')}
                className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  vehicleType === 'MOTORCYCLE'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Bike className="w-4 h-4" />
                <span>Sepeda Motor</span>
              </button>
              <button
                type="button"
                onClick={() => setVehicleType('CAR')}
                className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  vehicleType === 'CAR'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Car className="w-4 h-4" />
                <span>Mobil</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="drv-vehicle-brand"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Merek &amp; Tipe Kendaraan (vehicle_brand) *
              </label>
              <input
                id="drv-vehicle-brand"
                type="text"
                required
                value={vehicleBrand}
                onChange={(e) => setVehicleBrand(e.target.value)}
                placeholder="Contoh: Honda Vario 160 / Toyota Avanza"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label
                htmlFor="drv-license-plate"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nomor Polisi / Plat (license_plate) *
              </label>
              <input
                id="drv-license-plate"
                type="text"
                required
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                placeholder="Contoh: BN 4321 AB"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <Link
            to="/pengendara"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Kembali ke Dashboard Pengendara
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting
              ? 'Menyimpan Pendaftaran...'
              : 'Daftarkan Akun & Kendaraan Pengendara'}
          </button>
        </div>
      </form>
    </div>
  );
}
