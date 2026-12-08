import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bike, Car, Compass, MapPin, Route, ShieldCheck } from 'lucide-react';
import { apiEstimateTrip, apiGetFares } from '../services/api';
import { fetchOsrmRoute } from '../services/osrm';
import {
  DIRECTION_INFO,
  formatRupiah,
  HERO_IMAGE_PATH,
  PANGKALPINANG_LANDMARKS,
  UBB_LANDMARKS,
} from '../data/ubbLandmarks';
import { FareSetting, TravelDirection, TripEstimate, VehicleType } from '../types/campusRide';

export function HomePage() {
  const navigate = useNavigate();
  const [direction, setDirection] = useState<TravelDirection>('pkp_to_ubb');
  const [pickupId, setPickupId] = useState(PANGKALPINANG_LANDMARKS[0].id);
  const [dropoffId, setDropoffId] = useState(UBB_LANDMARKS[0].id);
  const [vehicleType, setVehicleType] = useState<VehicleType>('MOTORCYCLE');
  const [estimate, setEstimate] = useState<TripEstimate | null>(null);
  const [fareSetting, setFareSetting] = useState<FareSetting | null>(null);
  const [osrmSummary, setOsrmSummary] = useState<{
    distanceKm: number;
    durationMinutes: number;
  } | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const originList =
    direction === 'pkp_to_ubb' ? PANGKALPINANG_LANDMARKS : UBB_LANDMARKS;
  const destList =
    direction === 'pkp_to_ubb' ? UBB_LANDMARKS : PANGKALPINANG_LANDMARKS;

  const pickupLandmark =
    originList.find((l) => l.id === pickupId) || originList[0];
  const dropoffLandmark =
    destList.find((l) => l.id === dropoffId) || destList[0];

  const handleDirectionChange = (nextDir: TravelDirection) => {
    if (nextDir === direction) return;
    setDirection(nextDir);
    if (nextDir === 'pkp_to_ubb') {
      setPickupId(PANGKALPINANG_LANDMARKS[0].id);
      setDropoffId(UBB_LANDMARKS[0].id);
    } else {
      setPickupId(UBB_LANDMARKS[0].id);
      setDropoffId(PANGKALPINANG_LANDMARKS[0].id);
    }
  };

  useEffect(() => {
    apiGetFares()
      .then((fares) => setFareSetting(fares[0] || null))
      .catch(() => setFareSetting(null));
  }, []);

  useEffect(() => {
    let active = true;
    fetchOsrmRoute(pickupLandmark, dropoffLandmark)
      .then(async (route) => {
        if (!active) return;
        setOsrmSummary({
          distanceKm: route.distanceKm,
          durationMinutes: route.durationMinutes,
        });
        const est = await apiEstimateTrip({
          pickup_location: { lat: pickupLandmark.lat, lng: pickupLandmark.lng },
          destination_location: { lat: dropoffLandmark.lat, lng: dropoffLandmark.lng },
          vehicle_type: vehicleType,
          route_distance_km: route.distanceKm,
        });
        if (active) setEstimate(est);
      })
      .catch(() => {
        if (active) setEstimate(null);
      });

    return () => {
      active = false;
    };
  }, [pickupLandmark, dropoffLandmark, vehicleType]);

  const handleContinueToMap = () => {
    navigate('/pesan', {
      state: {
        direction,
        pickup: pickupLandmark,
        dropoff: dropoffLandmark,
        vehicleType,
      },
    });
  };

  return (
    <div className="bg-slate-50">
      {/* Bagian Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-emerald-700 mb-3">
              Koridor Pangkalpinang ↔ Universitas Bangka Belitung (UBB) Balunijuk
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
              Mobilitas Mahasiswa Pangkalpinang &amp; Kampus UBB Lebih Terjangkau
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Campus Ride menghubungkan mahasiswa dari Pangkalpinang menuju Universitas Bangka Belitung maupun sebaliknya dengan rute jalan OSRM dan pencarian pengendara terdekat yang transparan.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/pesan"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>Pesan Tumpangan</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/daftar-pengendara"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold border border-slate-200 transition-colors whitespace-nowrap"
              >
                <span>Daftar Jadi Pengendara</span>
              </Link>
              <Link
                to="/penumpang"
                className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
              >
                <span>Dashboard Penumpang</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Mahasiswa mengendarai sepeda motor di area gerbang kampus Universitas Bangka Belitung"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-emerald-800 via-teal-900 to-slate-900 flex items-center justify-center p-8 text-center">
                  <div>
                    <Compass className="w-12 h-12 text-emerald-300 mx-auto mb-3" />
                    <p className="text-white font-display font-semibold text-lg">
                      Kampus Terpadu UBB Balunijuk
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="text-xs font-medium text-emerald-300">
                  Jangkauan Layanan Dua Arah
                </p>
                <p className="font-display text-lg font-semibold mt-0.5">
                  Pangkalpinang (Alun-Alun, Sudirman, Bandara) ↔ Kampus UBB Balunijuk
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Strip Metrik Kampus (4 Kolom Sejajar di Bawah Hero) */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Tarif Dasar (base_fare)</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {fareSetting ? formatRupiah(fareSetting.base_fare) : '-'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Sesuai tabel fare_settings</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Tarif per km (price_per_km)</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {fareSetting ? `${formatRupiah(fareSetting.price_per_km)}/km` : '-'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Transparan berbasis jarak rute</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Cakupan Wilayah</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              18 Titik
            </p>
            <p className="mt-1 text-xs text-slate-600">
              10 area UBB · 8 titik Pangkalpinang
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Pencarian Spasial</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
              Leaflet + MySQL
            </p>
            <p className="mt-1 text-xs text-slate-600">
              OSRM + ST_Distance_Sphere()
            </p>
          </div>
        </div>
      </section>

      {/* Kalkulator Estimasi Rute Dua Arah Pangkalpinang <-> UBB */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                Cek Estimasi Rute Pangkalpinang ↔ UBB Balunijuk
              </h2>
              <p className="mt-3 text-slate-600 leading-relaxed">
                Tentukan arah perjalanan menuju kampus atau menuju kota Pangkalpinang untuk melihat estimasi jarak rute jalan OSRM dan biaya perjalanan.
              </p>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <Route className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Dua Arah Fleksibel + Pilihan Manual Peta
                    </p>
                    <p className="text-sm text-slate-600">
                      Pilih rute Pangkalpinang → UBB atau UBB → Pangkalpinang, lalu sesuaikan pin lokasi langsung pada peta OpenStreetMap.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Pengendara &amp; Kendaraan Terverifikasi
                    </p>
                    <p className="text-sm text-slate-600">
                      Setiap pengendara wajib mendaftarkan kendaraan sebelum dapat mengaktifkan status AVAILABLE dan menerima pesanan.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8">
              {/* Pilihan Arah */}
              <div className="mb-4">
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Arah Perjalanan
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/75 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleDirectionChange('pkp_to_ubb')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      direction === 'pkp_to_ubb'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Pangkalpinang → UBB
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectionChange('ubb_to_pkp')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      direction === 'ubb_to_pkp'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    UBB → Pangkalpinang
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {DIRECTION_INFO[direction].label}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="home-pickup"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Titik Jemput ({DIRECTION_INFO[direction].originZone})
                  </label>
                  <select
                    id="home-pickup"
                    value={pickupLandmark.id}
                    onChange={(e) => setPickupId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {originList.map((lm) => (
                      <option key={lm.id} value={lm.id}>
                        {lm.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="home-dropoff"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Titik Tujuan ({DIRECTION_INFO[direction].destinationZone})
                  </label>
                  <select
                    id="home-dropoff"
                    value={dropoffLandmark.id}
                    onChange={(e) => setDropoffId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {destList.map((lm) => (
                      <option key={lm.id} value={lm.id}>
                        {lm.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5">
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Filter Jenis Kendaraan
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setVehicleType('MOTORCYCLE')}
                    className={`flex items-center justify-center gap-2.5 h-12 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                      vehicleType === 'MOTORCYCLE'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Bike className="w-4 h-4" />
                    <span>Sepeda Motor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVehicleType('CAR')}
                    className={`flex items-center justify-center gap-2.5 h-12 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                      vehicleType === 'CAR'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Car className="w-4 h-4" />
                    <span>Mobil</span>
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    Estimasi Jarak Jalan &amp; Biaya Perjalanan
                  </p>
                  {estimate ? (
                    <div className="mt-1 flex items-baseline gap-3">
                      <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                        {formatRupiah(estimate.total_amount)}
                      </span>
                      <span className="text-sm text-slate-600 tabular-nums">
                        {(osrmSummary?.distanceKm ?? estimate.distance).toFixed(2)} km · ±
                        {osrmSummary?.durationMinutes ?? estimate.eta_minutes} menit
                      </span>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate-500">Menghitung tarif dari server...</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleContinueToMap}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Lihat Rute &amp; Pesan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Fitur & Akses Peran */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Ekosistem Transportasi Mahasiswa UBB
          </h2>
          <p className="mt-2 text-slate-600">
            Satu platform terpadu untuk perjalanan Pangkalpinang ↔ Universitas Bangka Belitung bagi penumpang, pengendara, dan pengelola kampus.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="font-mono-num text-xs font-semibold text-emerald-700">
                01. Penumpang &amp; Pemesanan Dua Arah
              </p>
              <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                Pencarian Pengendara Terdekat &amp; Pratinjau Jalur OSRM
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-xl">
                Penumpang dapat memilih arah perjalanan dari Pangkalpinang menuju UBB maupun dari UBB menuju Pangkalpinang, melihat garis rute jalan aktual melalui OSRM, serta memilih pengendara berstatus AVAILABLE terdekat dari lokasi penjemputan.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/penumpang"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                <span>Buka Dashboard Penumpang</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/riwayat"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
              >
                <span>Lihat Riwayat</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="font-mono-num text-xs font-semibold text-emerald-700">
                02. Pengendara Mahasiswa
              </p>
              <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                Registrasi Kendaraan Wajib &amp; Kontrol Status
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                Mahasiswa pemilik motor atau mobil dapat mendaftar sebagai pengendara dengan mengisi data kendaraan terlebih dahulu, lalu mengatur status AVAILABLE, BUSY, atau OFFLINE secara fleksibel.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/daftar-pengendara"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Daftar Pengendara</span>
              </Link>
              <Link
                to="/pengendara"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
              >
                <span>Dashboard Pengendara</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
