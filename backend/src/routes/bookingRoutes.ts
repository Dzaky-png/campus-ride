import { Router } from 'express';
import { sendRouteError } from '../config/database.ts';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  BookingStatus,
  createBooking,
  estimateTrip,
  findBookingById,
  findDriverById,
  findDriverByUserId,
  findVehiclesByDriverId,
  GeoPoint,
  getFareSettings,
  listBookingsForUser,
  updateBookingStatus,
  VehicleType,
} from '../repositories/campusRideRepo.ts';

const router = Router();

function parseGeoPoint(value: unknown): GeoPoint | null {
  if (!value || typeof value !== 'object') return null;
  const obj = value as Record<string, unknown>;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return { lat, lng };
}

router.get('/fares', async (_req, res) => {
  try {
    const fares = await getFareSettings();
    res.json({ fares });
  } catch (error) {
    console.error('Fare settings error:', error);
    sendRouteError(res, error, 'Gagal mengambil pengaturan tarif.');
  }
});

router.post('/bookings/estimate', async (req, res) => {
  try {
    const { pickup_location, destination_location, vehicle_type, route_distance_km } =
      req.body ?? {};
    const pickupLoc = parseGeoPoint(pickup_location);
    const destLoc = parseGeoPoint(destination_location);
    const vType: VehicleType =
      String(vehicle_type || '').trim().toUpperCase() === 'CAR' ? 'CAR' : 'MOTORCYCLE';
    const routeDistanceKm =
      route_distance_km !== undefined ? Number(route_distance_km) : undefined;

    if (!pickupLoc || !destLoc) {
      res.status(400).json({
        error: 'Koordinat pickup_location dan destination_location ({ lat, lng }) wajib valid.',
      });
      return;
    }

    const estimate = await estimateTrip({
      pickupLat: pickupLoc.lat,
      pickupLng: pickupLoc.lng,
      destinationLat: destLoc.lat,
      destinationLng: destLoc.lng,
      vehicleType: vType,
      routeDistanceKm,
    });

    res.json(estimate);
  } catch (error) {
    console.error('Estimate error:', error);
    sendRouteError(res, error, 'Gagal menghitung estimasi perjalanan.');
  }
});

router.post('/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      driver_id,
      vehicle_type,
      pickup_address,
      destination_address,
      pickup_location,
      destination_location,
      route_distance_km,
    } = req.body ?? {};

    const pickupLoc = parseGeoPoint(pickup_location);
    const destLoc = parseGeoPoint(destination_location);
    const rawVehicleType = String(vehicle_type || '').trim().toUpperCase();
    const requestedVehicleType: VehicleType | null =
      rawVehicleType === 'MOTORCYCLE' || rawVehicleType === 'CAR'
        ? (rawVehicleType as VehicleType)
        : null;
    const routeDistanceKm =
      route_distance_km !== undefined ? Number(route_distance_km) : undefined;

    if (!pickup_address || !destination_address || !pickupLoc || !destLoc) {
      res.status(400).json({
        error:
          'pickup_address, destination_address, pickup_location, dan destination_location wajib diisi dengan valid.',
      });
      return;
    }

    let selectedDriverId: number | null = null;
    if (driver_id !== undefined && driver_id !== null && driver_id !== '') {
      const parsedDriverId = Number(driver_id);
      if (!Number.isInteger(parsedDriverId)) {
        res.status(400).json({ error: 'ID pengendara tidak valid.' });
        return;
      }
      const driver = await findDriverById(parsedDriverId);
      if (!driver) {
        res.status(404).json({ error: 'Pengendara yang dipilih tidak ditemukan.' });
        return;
      }
      if (driver.user_id === req.authUser!.userId) {
        res.status(400).json({
          error: 'Anda tidak dapat memesan tumpangan ke akun pengendara Anda sendiri.',
        });
        return;
      }
      if (driver.availability_status !== 'AVAILABLE') {
        res.status(409).json({
          error:
            'Pengendara yang dipilih sedang tidak berstatus AVAILABLE. Silakan pilih pengendara lain.',
        });
        return;
      }
      const driverVehicles = await findVehiclesByDriverId(driver.driver_id);
      if (driverVehicles.length === 0) {
        res.status(400).json({ error: 'Pengendara tersebut belum mendaftarkan kendaraan.' });
        return;
      }
      if (
        requestedVehicleType &&
        !driverVehicles.some((v) => v.vehicle_type === requestedVehicleType)
      ) {
        res.status(400).json({
          error: `Pengendara yang dipilih tidak memiliki kendaraan jenis ${requestedVehicleType}.`,
        });
        return;
      }
      selectedDriverId = driver.driver_id;
    }

    // Hitung ulang estimasi jarak & biaya di sisi server berdasarkan fare_settings
    const estimate = await estimateTrip({
      pickupLat: pickupLoc.lat,
      pickupLng: pickupLoc.lng,
      destinationLat: destLoc.lat,
      destinationLng: destLoc.lng,
      vehicleType: requestedVehicleType || 'MOTORCYCLE',
      routeDistanceKm,
    });

    const booking = await createBooking({
      userId: req.authUser!.userId,
      driverId: selectedDriverId,
      pickupLat: pickupLoc.lat,
      pickupLng: pickupLoc.lng,
      destinationLat: destLoc.lat,
      destinationLng: destLoc.lng,
      pickupAddress: String(pickup_address).trim(),
      destinationAddress: String(destination_address).trim(),
      distance: estimate.distance,
      totalAmount: estimate.total_amount,
    });

    res.status(201).json({ booking });
  } catch (error) {
    console.error('Create booking error:', error);
    sendRouteError(res, error, 'Gagal membuat pesanan tumpangan.');
  }
});

router.get('/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookings = await listBookingsForUser(req.authUser!.userId);
    res.json({ bookings });
  } catch (error) {
    console.error('List bookings error:', error);
    sendRouteError(res, error, 'Gagal memuat riwayat pesanan.');
  }
});

router.get('/bookings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId)) {
      res.status(400).json({ error: 'ID pesanan tidak valid.' });
      return;
    }

    const booking = await findBookingById(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }

    const driver = await findDriverByUserId(req.authUser!.userId);
    const isPassenger = booking.user_id === req.authUser!.userId;
    const isAssignedDriver = driver && booking.driver_id === driver.driver_id;
    if (!isPassenger && !isAssignedDriver) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke pesanan ini.' });
      return;
    }

    res.json({ booking });
  } catch (error) {
    console.error('Get booking error:', error);
    sendRouteError(res, error, 'Gagal memuat detail pesanan.');
  }
});

router.patch('/bookings/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    const normalizedStatus = String(req.body?.status || '').trim().toUpperCase();

    if (!Number.isInteger(bookingId)) {
      res.status(400).json({ error: 'ID pesanan tidak valid.' });
      return;
    }
    if (!['ACCEPTED', 'COMPLETED', 'CANCELLED'].includes(normalizedStatus)) {
      res.status(400).json({
        error: 'Status pembaruan pesanan harus ACCEPTED, COMPLETED, atau CANCELLED.',
      });
      return;
    }

    const nextStatus = normalizedStatus as BookingStatus;
    const booking = await findBookingById(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }

    const userId = req.authUser!.userId;
    const isPassenger = booking.user_id === userId;
    const driver = await findDriverByUserId(userId);

    if (nextStatus === 'CANCELLED') {
      const isAssignedDriver = driver && booking.driver_id === driver.driver_id;
      if (!isPassenger && !isAssignedDriver) {
        res.status(403).json({
          error: 'Hanya penumpang atau pengendara terkait yang dapat membatalkan pesanan.',
        });
        return;
      }
      if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
        res.status(400).json({
          error: 'Pesanan yang sudah selesai atau dibatalkan tidak dapat diubah.',
        });
        return;
      }
      const updated = await updateBookingStatus({ bookingId, status: 'CANCELLED' });
      res.json({ booking: updated });
      return;
    }

    // Untuk aksi ACCEPTED dan COMPLETED -> Wajib pengendara terdaftar dengan kendaraan
    if (!driver) {
      res.status(403).json({ error: 'Hanya pengendara terdaftar yang dapat memproses pesanan ini.' });
      return;
    }
    const vehicles = await findVehiclesByDriverId(driver.driver_id);
    if (vehicles.length === 0) {
      res.status(403).json({ error: 'Pengendara wajib mendaftarkan kendaraan terlebih dahulu.' });
      return;
    }
    if (booking.user_id === userId) {
      res.status(403).json({ error: 'Anda tidak dapat menerima pesanan milik Anda sendiri.' });
      return;
    }

    if (nextStatus === 'ACCEPTED') {
      if (booking.status !== 'PENDING') {
        res.status(400).json({ error: 'Pesanan ini tidak lagi berstatus PENDING.' });
        return;
      }
      if (booking.driver_id !== null && booking.driver_id !== driver.driver_id) {
        res.status(403).json({ error: 'Pesanan ini ditujukan untuk pengendara lain.' });
        return;
      }
      const updated = await updateBookingStatus({
        bookingId,
        status: 'ACCEPTED',
        assignDriverId: driver.driver_id,
      });
      res.json({ booking: updated });
      return;
    }

    if (booking.driver_id !== driver.driver_id) {
      res.status(403).json({ error: 'Pesanan ini ditangani oleh pengendara lain.' });
      return;
    }

    if (nextStatus === 'COMPLETED' && booking.status !== 'ACCEPTED') {
      res.status(400).json({
        error: 'Pesanan harus berstatus ACCEPTED terlebih dahulu sebelum diselesaikan.',
      });
      return;
    }

    const updated = await updateBookingStatus({ bookingId, status: nextStatus });
    res.json({ booking: updated });
  } catch (error) {
    console.error('Update booking status error:', error);
    sendRouteError(res, error, 'Gagal memperbarui status pesanan.');
  }
});

export default router;
