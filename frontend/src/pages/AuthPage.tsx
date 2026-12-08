import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bike, Car } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UBB_LANDMARKS } from '../data/ubbLandmarks';
import { extractApiError } from '../services/api';
import { UserRole, VehicleType } from '../types/campusRide';

export function AuthPage({ defaultMode }: { defaultMode?: 'login' | 'register' }) {
  const { login, loginAsDemoAdmin, register, registerDriverFull } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'login' | 'register'>(
    defaultMode || (location.pathname === '/daftar' ? 'register' : 'login')
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<UserRole>('USER');

  // Data wajib jika mendaftar sebagai DRIVER (transaksi atomik users + drivers + vehicles)
  const [baseLandmarkId, setBaseLandmarkId] = useState(UBB_LANDMARKS[0].id);
  const [vehicleType, setVehicleType] = useState<VehicleType>('MOTORCYCLE');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [licensePlate, setLicensePlate] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (defaultMode) {
      setMode(defaultMode);
    } else if (location.pathname === '/daftar') {
      setMode('register');
    } else if (location.pathname === '/masuk') {
      setMode('login');
    }
  }, [defaultMode, location.pathname]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const loggedUser = await login(email, password);
        if (loggedUser.role === 'DRIVER') {
          navigate('/pengendara');
        } else if (loggedUser.role === 'ADMIN') {
          navigate('/admin');
        } else {
          navigate('/penumpang');
        }
      } else if (role === 'DRIVER') {
        if (!vehicleBrand.trim() || !licensePlate.trim()) {
          setErrorMsg('Merek kendaraan dan nomor polisi wajib diisi untuk pendaftaran pengendara.');
          setSubmitting(false);
          return;
        }
        const landmark = UBB_LANDMARKS.find((l) => l.id === baseLandmarkId) || UBB_LANDMARKS[0];
        await registerDriverFull({
          full_name: fullName,
          phone_number: phoneNumber,
          email,
          password,
          current_location: { lat: landmark.lat, lng: landmark.lng },
          vehicle_type: vehicleType,
          license_plate: licensePlate,
          vehicle_brand: vehicleBrand,
        });
        navigate('/pengendara');
      } else {
        await register({
          full_name: fullName,
          phone_number: phoneNumber,
          email,
          password,
          role: 'USER',
        });
        navigate('/penumpang');
      }
    } catch (err) {
      setErrorMsg(
        extractApiError(
          err,
          mode === 'login' ? 'Gagal masuk ke akun.' : 'Gagal mendaftarkan akun baru.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = async (demoEmail: string, targetRoute: string) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(demoEmail, 'campus123');
      navigate(targetRoute);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal masuk dengan akun demo.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminDemo = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginAsDemoAdmin();
      navigate('/admin');
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal masuk sebagai admin.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {mode === 'login' ? 'Masuk ke Campus Ride' : 'Registrasi Akun Campus Ride'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Layanan mobilitas sivitas Universitas Bangka Belitung, Balunijuk.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Akun Baru
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Peran Akun
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRole('USER')}
                    className={`h-11 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      role === 'USER'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    Penumpang Mahasiswa
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('DRIVER')}
                    className={`h-11 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      role === 'DRIVER'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    Pengendara (Wajib Kendaraan)
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Muhammad Zaky"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-phone-number"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nomor Telepon / WhatsApp
                </label>
                <input
                  id="auth-phone-number"
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Email
            </label>
            <input
              id="auth-email"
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
              htmlFor="auth-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Kata Sandi
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {mode === 'register' && role === 'DRIVER' && (
            <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
              <p className="text-xs font-bold text-emerald-900">
                Data Profil Pengendara &amp; Kendaraan Wajib
              </p>
              <div>
                <label
                  htmlFor="auth-drv-base"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Titik Stand-by Awal
                </label>
                <select
                  id="auth-drv-base"
                  value={baseLandmarkId}
                  onChange={(e) => setBaseLandmarkId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                >
                  {UBB_LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVehicleType('MOTORCYCLE')}
                  className={`flex items-center justify-center gap-1.5 h-10 rounded-xl border text-xs font-semibold cursor-pointer ${
                    vehicleType === 'MOTORCYCLE'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <Bike className="w-3.5 h-3.5" />
                  <span>Sepeda Motor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVehicleType('CAR')}
                  className={`flex items-center justify-center gap-1.5 h-10 rounded-xl border text-xs font-semibold cursor-pointer ${
                    vehicleType === 'CAR'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>Mobil</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={vehicleBrand}
                  onChange={(e) => setVehicleBrand(e.target.value)}
                  placeholder="Merek (mis. Honda Vario)"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="text"
                  required
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="Plat BN (mis. BN 4321 AB)"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk ke Akun'
                : role === 'DRIVER'
                  ? 'Daftarkan Akun & Kendaraan'
                  : 'Daftar Sekarang'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-600">
            Ingin mengisi formulir pendaftaran pengendara pada halaman khusus?{' '}
            <Link to="/daftar-pengendara" className="text-emerald-700 font-semibold hover:underline">
              Buka Formulir Pendaftaran Pengendara
            </Link>
          </p>
        </div>

        {/* Akses Cepat Uji Coba Semua Peran */}
        <div className="mt-5 pt-5 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-600 mb-2.5">
            Uji Coba Cepat Akun Database:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleQuickDemo('nadia.putri@ubb.ac.id', '/penumpang')}
              className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              Penumpang
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleQuickDemo('raka.pratama@ubb.ac.id', '/pengendara')}
              className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              Pengendara
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleAdminDemo}
              className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
