import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bike,
  Car,
  Check,
  Crosshair,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Search,
} from 'lucide-react';
import { CampusMap } from '../components/CampusMap';
import { useAuth } from '../context/AuthContext';
import {
  ALL_LANDMARKS,
  DIRECTION_INFO,
  formatDistanceMeters,
  formatRupiah,
  getDriverAvatar,
  inferTravelDirection,
  PANGKALPINANG_LANDMARKS,
  UBB_CENTER,
  UBB_LANDMARKS,
} from '../data/ubbLandmarks';
import {
  apiCreateBooking,
  apiEstimateTrip,
  apiFindNearbyDrivers,
  apiGetBookings,
  apiUpdateBookingStatus,
  extractApiError,
} from '../services/api';
import { fetchOsrmRoute, OsrmRouteResult } from '../services/osrm';
import {
  AddressSuggestion,
  searchCampusAndPangkalpinangAddresses,
} from '../services/geocoding';
import {
  Booking,
  BookingStatus,
  CampusLandmark,
  NearbyDriver,
  TravelDirection,
  TripEstimate,
  VEHICLE_TYPE_LABEL,
  VehicleType,
} from '../types/campusRide';

interface LocationState {
  direction?: TravelDirection;
  pickup?: CampusLandmark;
  dropoff?: CampusLandmark;
  vehicleType?: VehicleType;
}

const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: 'Menunggu Konfirmasi Pengendara',
  ACCEPTED: 'Pengendara Menjemput & Mengantar',
  COMPLETED: 'Perjalanan Selesai',
  CANCELLED: 'Pesanan Dibatalkan',
};

export function BookRidePage() {
  const location = useLocation();
  const initialState = (location.state as LocationState | null) || null;
  const { isAuthenticated } = useAuth();

  const [direction, setDirection] = useState<TravelDirection>(() => {
    if (initialState?.direction) return initialState.direction;
    if (initialState?.pickup && initialState?.dropoff) {
      return inferTravelDirection(initialState.pickup.lat, initialState.dropoff.lat);
    }
    return 'pkp_to_ubb';
  });

  const [pickup, setPickup] = useState<{ lat: number; lng: number; label: string }>(() => {
    if (initialState?.pickup) {
      return {
        lat: initialState.pickup.lat,
        lng: initialState.pickup.lng,
        label: initialState.pickup.name,
      };
    }
    if (initialState?.direction === 'ubb_to_pkp') {
      return {
        lat: UBB_LANDMARKS[0].lat,
        lng: UBB_LANDMARKS[0].lng,
        label: UBB_LANDMARKS[0].name,
      };
    }
    return {
      lat: PANGKALPINANG_LANDMARKS[0].lat,
      lng: PANGKALPINANG_LANDMARKS[0].lng,
      label: PANGKALPINANG_LANDMARKS[0].name,
    };
  });

  const [dropoff, setDropoff] = useState<{ lat: number; lng: number; label: string }>(() => {
    if (initialState?.dropoff) {
      return {
        lat: initialState.dropoff.lat,
        lng: initialState.dropoff.lng,
        label: initialState.dropoff.name,
      };
    }
    if (initialState?.direction === 'ubb_to_pkp') {
      return {
        lat: PANGKALPINANG_LANDMARKS[0].lat,
        lng: PANGKALPINANG_LANDMARKS[0].lng,
        label: PANGKALPINANG_LANDMARKS[0].name,
      };
    }
    return {
      lat: UBB_LANDMARKS[0].lat,
      lng: UBB_LANDMARKS[0].lng,
      label: UBB_LANDMARKS[0].name,
    };
  });

  const [mapSelectMode, setMapSelectMode] = useState<'pickup' | 'dropoff'>('pickup');
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    initialState?.vehicleType || 'MOTORCYCLE'
  );
  const [osrmRoute, setOsrmRoute] = useState<OsrmRouteResult | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [estimate, setEstimate] = useState<TripEstimate | null>(null);
  const [nearbyDrivers, setNearbyDrivers] = useState<NearbyDriver[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<number | null>(null);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [trackedBookingId, setTrackedBookingId] = useState<number | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  // Pencarian alamat jemput & tujuan
  const [pickupQuery, setPickupQuery] = useState('');
  const [pickupResults, setPickupResults] = useState<AddressSuggestion[]>([]);
  const [pickupSearching, setPickupSearching] = useState(false);
  const [dropoffQuery, setDropoffQuery] = useState('');
  const [dropoffResults, setDropoffResults] = useState<AddressSuggestion[]>([]);
  const [dropoffSearching, setDropoffSearching] = useState(false);

  const originLandmarks =
    direction === 'pkp_to_ubb' ? PANGKALPINANG_LANDMARKS : UBB_LANDMARKS;
  const destinationLandmarks =
    direction === 'pkp_to_ubb' ? UBB_LANDMARKS : PANGKALPINANG_LANDMARKS;

  const handleChangeDirection = (nextDir: TravelDirection) => {
    if (nextDir === direction) return;
    setDirection(nextDir);
    if (nextDir === 'pkp_to_ubb') {
      const nextOrigin =
        PANGKALPINANG_LANDMARKS.find((l) => l.name === dropoff.label) ||
        PANGKALPINANG_LANDMARKS[0];
      const nextDest =
        UBB_LANDMARKS.find((l) => l.name === pickup.label) || UBB_LANDMARKS[0];
      setPickup({ lat: nextOrigin.lat, lng: nextOrigin.lng, label: nextOrigin.name });
      setDropoff({ lat: nextDest.lat, lng: nextDest.lng, label: nextDest.name });
    } else {
      const nextOrigin =
        UBB_LANDMARKS.find((l) => l.name === dropoff.label) || UBB_LANDMARKS[0];
      const nextDest =
        PANGKALPINANG_LANDMARKS.find((l) => l.name === pickup.label) ||
        PANGKALPINANG_LANDMARKS[0];
      setPickup({ lat: nextOrigin.lat, lng: nextOrigin.lng, label: nextOrigin.name });
      setDropoff({ lat: nextDest.lat, lng: nextDest.lng, label: nextDest.name });
    }
  };

  const handleReverseDirection = () => {
    const nextDir: TravelDirection =
      direction === 'pkp_to_ubb' ? 'ubb_to_pkp' : 'pkp_to_ubb';
    setDirection(nextDir);
    setPickup(dropoff);
    setDropoff(pickup);
  };

  const loadRouteEstimateAndDrivers = useCallback(async () => {
    setLoadingRoute(true);
    setLoadingDrivers(true);
    setErrorMsg(null);
    try {
      const [route, nearby] = await Promise.all([
        fetchOsrmRoute(pickup, dropoff),
        apiFindNearbyDrivers({
          lat: pickup.lat,
          lng: pickup.lng,
          vehicle_type: vehicleType,
          radius: 25000,
        }),
      ]);

      setOsrmRoute(route);
      setNearbyDrivers(nearby.drivers);
      setSelectedDriverId((prev) => {
        if (prev && nearby.drivers.some((d) => d.driver_id === prev)) return prev;
        return nearby.drivers[0]?.driver_id ?? null;
      });

      const est = await apiEstimateTrip({
        pickup_location: { lat: pickup.lat, lng: pickup.lng },
        destination_location: { lat: dropoff.lat, lng: dropoff.lng },
        vehicle_type: vehicleType,
        route_distance_km: route.distanceKm,
      });
      setEstimate(est);
    } catch (err) {
      setEstimate(null);
      setNearbyDrivers([]);
      setErrorMsg(
        extractApiError(err, 'Gagal memuat rute, estimasi tarif, atau pengendara terdekat.')
      );
    } finally {
      setLoadingRoute(false);
      setLoadingDrivers(false);
    }
  }, [pickup, dropoff, vehicleType]);

  useEffect(() => {
    loadRouteEstimateAndDrivers();
  }, [loadRouteEstimateAndDrivers]);

  useEffect(() => {
    const q = pickupQuery.trim();
    if (!q) {
      setPickupResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setPickupSearching(true);
      const res = await searchCampusAndPangkalpinangAddresses(
        q,
        direction === 'pkp_to_ubb' ? 'pangkalpinang' : 'ubb'
      );
      if (!cancelled) {
        setPickupResults(res);
        setPickupSearching(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pickupQuery, direction]);

  useEffect(() => {
    const q = dropoffQuery.trim();
    if (!q) {
      setDropoffResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setDropoffSearching(true);
      const res = await searchCampusAndPangkalpinangAddresses(
        q,
        direction === 'pkp_to_ubb' ? 'ubb' : 'pangkalpinang'
      );
      if (!cancelled) {
        setDropoffResults(res);
        setDropoffSearching(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dropoffQuery, direction]);

  const loadActiveBooking = useCallback(async () => {
    if (!isAuthenticated) {
      setActiveBooking(null);
      setTrackedBookingId(null);
      return;
    }
    try {
      const list = await apiGetBookings();
      const ongoing = list.find((b) => ['PENDING', 'ACCEPTED'].includes(b.status));
      if (ongoing) {
        setActiveBooking(ongoing);
        setTrackedBookingId(ongoing.booking_id);
        return;
      }
      if (trackedBookingId) {
        const tracked = list.find((b) => b.booking_id === trackedBookingId);
        if (tracked) {
          setActiveBooking(tracked);
          return;
        }
      }
      setActiveBooking(null);
    } catch {
      // Abaikan jika belum ada pesanan
    }
  }, [isAuthenticated, trackedBookingId]);

  useEffect(() => {
    loadActiveBooking();
  }, [loadActiveBooking]);

  useEffect(() => {
    if (
      !isAuthenticated ||
      !activeBooking ||
      !['PENDING', 'ACCEPTED'].includes(activeBooking.status)
    ) {
      return;
    }
    const interval = setInterval(() => {
      loadActiveBooking();
    }, 6000);
    return () => clearInterval(interval);
  }, [isAuthenticated, activeBooking, loadActiveBooking]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg(
        'Browser tidak mendukung deteksi lokasi GPS. Pilih titik secara manual pada peta.'
      );
      return;
    }
    setLocatingGps(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const isInBangka =
          Math.abs(latitude - UBB_CENTER.lat) < 0.6 &&
          Math.abs(longitude - UBB_CENTER.lng) < 0.6;
        if (isInBangka) {
          setPickup({
            lat: Number(latitude.toFixed(6)),
            lng: Number(longitude.toFixed(6)),
            label: 'Lokasi GPS Saya',
          });
        } else {
          const fallbackPoint =
            direction === 'pkp_to_ubb' ? PANGKALPINANG_LANDMARKS[0] : UBB_LANDMARKS[0];
          setPickup({
            lat: fallbackPoint.lat,
            lng: fallbackPoint.lng,
            label: `${fallbackPoint.name} (Area Operasional)`,
          });
        }
        setLocatingGps(false);
      },
      () => {
        const fallbackPoint =
          direction === 'pkp_to_ubb' ? PANGKALPINANG_LANDMARKS[0] : UBB_LANDMARKS[0];
        setPickup({
          lat: fallbackPoint.lat,
          lng: fallbackPoint.lng,
          label: fallbackPoint.name,
        });
        setErrorMsg(
          `Izin lokasi tidak aktif. Titik jemput diarahkan ke ${fallbackPoint.name}.`
        );
        setLocatingGps(false);
      },
      { timeout: 6000 }
    );
  };

  const handleMapClick = (lat: number, lng: number) => {
    const coordLabel = `Titik Peta (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    if (mapSelectMode === 'pickup') {
      setPickup({ lat, lng, label: coordLabel });
    } else {
      setDropoff({ lat, lng, label: coordLabel });
    }
  };

  const handleSelectLandmarkFromMap = (lm: CampusLandmark) => {
    if (mapSelectMode === 'pickup') {
      setPickup({ lat: lm.lat, lng: lm.lng, label: lm.name });
      if (lm.zone === 'pangkalpinang' && direction !== 'pkp_to_ubb') {
        setDirection('pkp_to_ubb');
      } else if (lm.zone === 'ubb' && direction !== 'ubb_to_pkp') {
        setDirection('ubb_to_pkp');
      }
    } else {
      setDropoff({ lat: lm.lat, lng: lm.lng, label: lm.name });
      if (lm.zone === 'ubb' && direction !== 'pkp_to_ubb') {
        setDirection('pkp_to_ubb');
      } else if (lm.zone === 'pangkalpinang' && direction !== 'ubb_to_pkp') {
        setDirection('ubb_to_pkp');
      }
    }
  };

  const handleCreateBooking = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isAuthenticated) {
      setErrorMsg('Silakan masuk akun terlebih dahulu untuk membuat pesanan tumpangan.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiCreateBooking({
        driver_id: selectedDriverId,
        vehicle_type: vehicleType,
        pickup_address: pickup.label,
        destination_address: dropoff.label,
        pickup_location: { lat: pickup.lat, lng: pickup.lng },
        destination_location: { lat: dropoff.lat, lng: dropoff.lng },
        route_distance_km: osrmRoute?.distanceKm,
      });
      setActiveBooking(created);
      setTrackedBookingId(created.booking_id);
      setSuccessMsg(
        `Pesanan #${created.booking_id} tersimpan dengan status PENDING. Menunggu konfirmasi pengendara.`
      );
      await loadRouteEstimateAndDrivers();
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal mengirim pesanan tumpangan.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelActiveBooking = async () => {
    if (!activeBooking) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiUpdateBookingStatus(activeBooking.booking_id, 'CANCELLED');
      setActiveBooking(null);
      setSuccessMsg('Pesanan telah dibatalkan.');
      await loadRouteEstimateAndDrivers();
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Gagal membatalkan pesanan.'));
    } finally {
      setSubmitting(false);
    }
  };

  const displayedDistanceKm = osrmRoute?.distanceKm ?? estimate?.distance ?? 0;
  const displayedDurationMin = osrmRoute?.durationMinutes ?? estimate?.eta_minutes ?? 2;
  const selectedDriverObj = nearbyDrivers.find((d) => d.driver_id === selectedDriverId) || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold text-emerald-700">
          Layanan Rute Dua Arah · Pangkalpinang ↔ Kampus UBB Balunijuk
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Pesan Tumpangan Campus Ride
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pilih arah perjalanan antara Pangkalpinang dan Universitas Bangka Belitung, sesuaikan lokasi di peta, dan temukan pengendara AVAILABLE terdekat dari titik jemput.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center justify-between gap-4"
        >
          <span>{errorMsg}</span>
          {!isAuthenticated && (
            <Link
              to="/masuk"
              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Masuk Sekarang
            </Link>
          )}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Panel Kiri: Arah Perjalanan, Titik Jemput/Tujuan, Tarif, Pengendara & Ringkasan */}
        <div className="lg:col-span-5 space-y-6">
          {/* Status Perjalanan Aktif */}
          {activeBooking && (
            <div className="bg-white border border-emerald-300 rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-700">
                  Pesanan #{activeBooking.booking_id} · Status: {activeBooking.status} ·{' '}
                  {
                    DIRECTION_INFO[
                      inferTravelDirection(
                        activeBooking.pickup_location.lat,
                        activeBooking.destination_location.lat
                      )
                    ].shortLabel
                  }
                </span>
                <button
                  type="button"
                  onClick={loadActiveBooking}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Muat Ulang</span>
                </button>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-slate-900">
                {BOOKING_STATUS_LABEL[activeBooking.status] || activeBooking.status}
              </p>

              {/* Alur Status: PENDING -> ACCEPTED -> COMPLETED */}
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
                <div
                  className={`px-2 py-1.5 rounded-lg text-center ${
                    ['PENDING', 'ACCEPTED', 'COMPLETED'].includes(activeBooking.status)
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  1. PENDING
                </div>
                <div
                  className={`px-2 py-1.5 rounded-lg text-center ${
                    ['ACCEPTED', 'COMPLETED'].includes(activeBooking.status)
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  2. ACCEPTED
                </div>
                <div
                  className={`px-2 py-1.5 rounded-lg text-center ${
                    activeBooking.status === 'COMPLETED'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  3. COMPLETED
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                <p>
                  <span className="font-medium text-slate-900">Jemput:</span>{' '}
                  {activeBooking.pickup_address}
                </p>
                <p>
                  <span className="font-medium text-slate-900">Tujuan:</span>{' '}
                  {activeBooking.destination_address}
                </p>
                {activeBooking.driver_name && (
                  <p>
                    <span className="font-medium text-slate-900">Pengendara:</span>{' '}
                    {activeBooking.driver_name}
                    {activeBooking.license_plate
                      ? ` (${activeBooking.vehicle_brand} · ${activeBooking.license_plate})`
                      : ''}
                  </p>
                )}
                <p className="tabular-nums">
                  <span className="font-medium text-slate-900">Jarak &amp; Biaya:</span>{' '}
                  {Number(activeBooking.distance).toFixed(2)} km ·{' '}
                  {formatRupiah(activeBooking.total_amount)}
                </p>
              </div>
              {(activeBooking.status === 'PENDING' || activeBooking.status === 'ACCEPTED') && (
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleCancelActiveBooking}
                    disabled={submitting}
                    className="w-full h-10 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Batalkan Pesanan
                  </button>
                </div>
              )}
              {(activeBooking.status === 'COMPLETED' || activeBooking.status === 'CANCELLED') && (
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    to="/riwayat"
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Lihat di Riwayat Pemesanan
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBooking(null);
                      setTrackedBookingId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Tutup Ringkasan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Langkah 1: Pilihan Arah Perjalanan & Lokasi Jemput/Tujuan */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                1. Arah Perjalanan &amp; Lokasi
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleReverseDirection}
                  title="Balik arah perjalanan"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Balik Arah</span>
                </button>
                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  disabled={locatingGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{locatingGps ? 'Mendeteksi...' : 'GPS'}</span>
                </button>
              </div>
            </div>

            {/* Pemilih Arah Dua Arah */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Arah Rute
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleChangeDirection('pkp_to_ubb')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    direction === 'pkp_to_ubb'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Pangkalpinang → UBB
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeDirection('ubb_to_pkp')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    direction === 'ubb_to_pkp'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  UBB → Pangkalpinang
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Jemput: {DIRECTION_INFO[direction].originZone} · Tujuan:{' '}
                {DIRECTION_INFO[direction].destinationZone}
              </p>
            </div>

            {/* Pencarian & Pilihan Titik Jemput */}
            <div className="space-y-2">
              <label
                htmlFor="pickup-select"
                className="block text-xs font-semibold text-slate-700"
              >
                Titik Jemput ({DIRECTION_INFO[direction].originZone})
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="pickup-search"
                  type="search"
                  value={pickupQuery}
                  onChange={(e) => setPickupQuery(e.target.value)}
                  placeholder="Cari alamat jemput di Pangkalpinang / UBB..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                {pickupQuery.trim().length > 0 && (
                  <div className="mt-1 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-sm max-h-48 overflow-y-auto">
                    {pickupSearching ? (
                      <p className="px-3 py-2 text-xs text-slate-500">Mencari alamat...</p>
                    ) : pickupResults.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-slate-500">
                        Alamat tidak ditemukan. Klik langsung titik pada peta.
                      </p>
                    ) : (
                      pickupResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setPickup({ lat: item.lat, lng: item.lng, label: item.label });
                            setPickupQuery('');
                            setPickupResults([]);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-emerald-50 transition-colors cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{item.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <select
                id="pickup-select"
                value={
                  originLandmarks.find((l) => l.name === pickup.label)?.id || 'custom'
                }
                onChange={(e) => {
                  const lm = ALL_LANDMARKS.find((l) => l.id === e.target.value);
                  if (lm) setPickup({ lat: lm.lat, lng: lm.lng, label: lm.name });
                }}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {originLandmarks.map((lm) => (
                  <option key={lm.id} value={lm.id}>
                    {lm.name}
                  </option>
                ))}
                {!originLandmarks.some((l) => l.name === pickup.label) && (
                  <option value="custom">{pickup.label}</option>
                )}
              </select>
            </div>

            {/* Pencarian & Pilihan Titik Tujuan */}
            <div className="space-y-2">
              <label
                htmlFor="dropoff-select"
                className="block text-xs font-semibold text-slate-700"
              >
                Titik Tujuan ({DIRECTION_INFO[direction].destinationZone})
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="dropoff-search"
                  type="search"
                  value={dropoffQuery}
                  onChange={(e) => setDropoffQuery(e.target.value)}
                  placeholder="Cari alamat tujuan di UBB / Pangkalpinang..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                {dropoffQuery.trim().length > 0 && (
                  <div className="mt-1 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-sm max-h-48 overflow-y-auto">
                    {dropoffSearching ? (
                      <p className="px-3 py-2 text-xs text-slate-500">Mencari alamat...</p>
                    ) : dropoffResults.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-slate-500">
                        Alamat tidak ditemukan. Klik langsung titik pada peta.
                      </p>
                    ) : (
                      dropoffResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setDropoff({ lat: item.lat, lng: item.lng, label: item.label });
                            setDropoffQuery('');
                            setDropoffResults([]);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-emerald-50 transition-colors cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{item.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <select
                id="dropoff-select"
                value={
                  destinationLandmarks.find((l) => l.name === dropoff.label)?.id ||
                  'custom'
                }
                onChange={(e) => {
                  const lm = ALL_LANDMARKS.find((l) => l.id === e.target.value);
                  if (lm) setDropoff({ lat: lm.lat, lng: lm.lng, label: lm.name });
                }}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {destinationLandmarks.map((lm) => (
                  <option key={lm.id} value={lm.id}>
                    {lm.name}
                  </option>
                ))}
                {!destinationLandmarks.some((l) => l.name === dropoff.label) && (
                  <option value="custom">{dropoff.label}</option>
                )}
              </select>
            </div>

            <div>
              <span className="block text-xs text-slate-500 mb-1.5">
                Pilih Lokasi Manual pada Peta:
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMapSelectMode('pickup')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mapSelectMode === 'pickup'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Atur Titik Jemput
                </button>
                <button
                  type="button"
                  onClick={() => setMapSelectMode('dropoff')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mapSelectMode === 'dropoff'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Atur Titik Tujuan
                </button>
              </div>
            </div>
          </div>

          {/* Langkah 2: Filter Jenis Kendaraan & Estimasi Biaya */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              2. Jenis Kendaraan &amp; Estimasi Biaya
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setVehicleType('MOTORCYCLE')}
                className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  vehicleType === 'MOTORCYCLE'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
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
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Car className="w-4 h-4" />
                <span>Mobil</span>
              </button>
            </div>

            {estimate && (
              <div className="pt-3 border-t border-slate-100 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">
                    Jarak Rute Jalan ({osrmRoute?.source === 'osrm' ? 'OSRM' : 'Estimasi'})
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {displayedDistanceKm.toFixed(2)} km
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Perkiraan Waktu Tempuh</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {displayedDurationMin} menit
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Rincian (Dasar + Tarif/km)</span>
                  <span className="font-mono-num">
                    {formatRupiah(estimate.base_fare)} + {formatRupiah(estimate.price_per_km)}/km
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-semibold text-slate-900">Total Estimasi Biaya</span>
                  <span className="font-display text-xl font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(estimate.total_amount)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Langkah 3: Pengendara AVAILABLE Terdekat dari Titik Jemput */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                3. Pengendara AVAILABLE Terdekat ({nearbyDrivers.length})
              </h2>
              <button
                type="button"
                onClick={loadRouteEstimateAndDrivers}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDrivers ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>

            {nearbyDrivers.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                Belum ada pengendara {VEHICLE_TYPE_LABEL[vehicleType]} berstatus AVAILABLE di sekitar titik jemput.
              </div>
            ) : (
              <div className="space-y-2.5">
                {nearbyDrivers.map((d) => {
                  const isSelected = selectedDriverId === d.driver_id;
                  const avatar = getDriverAvatar(d.driver_id);
                  return (
                    <button
                      key={d.driver_id}
                      type="button"
                      onClick={() => setSelectedDriverId(d.driver_id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center gap-3.5 cursor-pointer ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/40'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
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
                          <span className="font-mono-num text-xs font-semibold text-emerald-700 shrink-0">
                            {formatDistanceMeters(d.distance_meters)} dari jemput
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate mt-0.5">
                          {d.vehicle_brand} · {d.license_plate}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {VEHICLE_TYPE_LABEL[d.vehicle_type]} · {d.availability_status}
                        </p>
                      </div>

                      {isSelected && (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Ringkasan Pemesanan (Booking Summary) */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
              <p className="font-display text-sm font-bold text-slate-900">
                Ringkasan Pemesanan
              </p>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Arah Rute</span>
                <span className="font-semibold text-slate-900 text-right">
                  {DIRECTION_INFO[direction].label}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Titik Jemput</span>
                <span className="font-medium text-slate-900 text-right truncate">
                  {pickup.label}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Titik Tujuan</span>
                <span className="font-medium text-slate-900 text-right truncate">
                  {dropoff.label}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Pengendara</span>
                <span className="font-medium text-slate-900 text-right truncate">
                  {selectedDriverObj
                    ? `${selectedDriverObj.full_name} (${selectedDriverObj.license_plate})`
                    : 'Pencarian otomatis terdekat'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between gap-3">
                <span className="text-slate-700 font-semibold">
                  Estimasi ({displayedDistanceKm.toFixed(2)} km · ±{displayedDurationMin} mnt)
                </span>
                <span className="font-display text-sm font-bold text-emerald-700 tabular-nums">
                  {estimate ? formatRupiah(estimate.total_amount) : '-'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreateBooking}
              disabled={submitting || !estimate}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Navigation className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Membuat Pesanan...'
                  : selectedDriverObj
                    ? 'Konfirmasi & Pesan Pengendara'
                    : 'Konfirmasi & Cari Pengendara'}
              </span>
            </button>
          </div>
        </div>

        {/* Panel Kanan: Route Preview & Peta Interaktif Leaflet + OSRM */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 space-y-3">
          {/* Bar Ringkasan Route Preview OSRM */}
          <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <Route className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  Route Preview ({osrmRoute?.source === 'osrm' ? 'Jalur Jalan OSRM' : 'Jalur Estimasi'}) ·{' '}
                  {DIRECTION_INFO[direction].shortLabel}
                </p>
                <p className="text-xs text-slate-600 truncate max-w-md">
                  {pickup.label} → {dropoff.label}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs shrink-0">
              <span className="font-mono-num font-semibold text-slate-900">
                {loadingRoute ? 'Menghitung rute...' : `${displayedDistanceKm.toFixed(2)} km`}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="font-mono-num font-semibold text-emerald-700">
                ±{displayedDurationMin} menit
              </span>
            </div>
          </div>

          <CampusMap
            pickup={pickup}
            dropoff={dropoff}
            routeCoordinates={osrmRoute?.coordinates || []}
            routeSource={osrmRoute?.source || 'fallback'}
            nearbyDrivers={nearbyDrivers}
            selectedDriverId={selectedDriverId}
            landmarks={ALL_LANDMARKS}
            onMapClick={handleMapClick}
            onSelectDriver={(driver) => setSelectedDriverId(driver.driver_id)}
            onSelectLandmark={handleSelectLandmarkFromMap}
            heightClass="h-[420px] lg:h-[620px]"
          />

          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Klik area mana saja di peta Pangkalpinang atau UBB untuk memindahkan{' '}
                <strong className="text-slate-900">
                  {mapSelectMode === 'pickup' ? 'Titik Jemput' : 'Titik Tujuan'}
                </strong>
                .
              </span>
            </div>
            <span className="font-mono-num text-slate-500">
              {pickup.lat.toFixed(4)}, {pickup.lng.toFixed(4)} → {dropoff.lat.toFixed(4)},{' '}
              {dropoff.lng.toFixed(4)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
