import { Router } from 'express';
import { sendRouteError } from '../config/database.ts';
import { UBB_CENTER } from '../data/ubbLandmarks.ts';
import { AuthRequest, hashPassword, requireAuth, signAuthToken } from '../middleware/auth.ts';
import {
  AvailabilityStatus,
  createVehicle,
  findDriverByUserId,
  findNearbyDrivers,
  findUserByEmail,
  findVehiclesByDriverId,
  listIncomingBookingsForDriver,
  registerDriverAccountTransaction,
  updateDriverLocation,
  updateDriverStatus,
  upgradeExistingUserToDriverTransaction,
  VehicleType,
} from '../repositories/campusRideRepo.ts';

const router = Router();

function extractLatLng(body: unknown): { lat: number; lng: number } | null {
  if (!body || typeof body !== 'object') return null;
  const obj = body as Record<string, unknown>;
  const loc =
    obj.current_location && typeof obj.current_location === 'object'
      ? (obj.current_location as Record<string, unknown>)
      : obj;

  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return { lat, lng };
}

// Pencarian pengendara terdekat menggunakan POINT SRID 4326 dan MySQL ST_Distance_Sphere()
router.get('/nearby', async (req, res) => {
  try {
    const lat = Number(req.query.lat ?? UBB_CENTER.lat);
    const lng = Number(req.query.lng ?? UBB_CENTER.lng);
    const radius = Math.min(30000, Math.max(200, Number(req.query.radius ?? 20000)));
    const vehicleTypeRaw = String(req.query.vehicle_type || '').trim().toUpperCase();
    const vehicleType: VehicleType | null =
      vehicleTypeRaw === 'MOTORCYCLE' || vehicleTypeRaw === 'CAR'
        ? (vehicleTypeRaw as VehicleType)
        : null;

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Koordinat lokasi (lat, lng) tidak valid.' });
      return;
    }

    const drivers = await findNearbyDrivers({
      lat,
      lng,
      vehicleType,
      radiusMeters: radius,
    });

    res.json({
      center: { lat, lng },
      radius_meters: radius,
      count: drivers.length,
      drivers,
    });
  } catch (error) {
    console.error('Nearby drivers error:', error);
    sendRouteError(res, error, 'Gagal mencari pengendara terdekat.');
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const driver = await findDriverByUserId(req.authUser!.userId);
    if (!driver) {
      res.json({ driver: null, vehicles: [], is_ready_to_accept: false });
      return;
    }
    const vehicles = await findVehiclesByDriverId(driver.driver_id);
    res.json({
      driver,
      vehicles,
      is_ready_to_accept: vehicles.length > 0,
    });
  } catch (error) {
    console.error('Driver me error:', error);
    sendRouteError(res, error, 'Gagal mengambil data pengendara.');
  }
});

/**
 * Registrasi lengkap pengendara baru dalam SATU transaksi MySQL:
 * Membuat akun di users (role = 'DRIVER'), profil di drivers, dan kendaraan di vehicles.
 */
router.post('/register-full', async (req, res) => {
  try {
    const {
      full_name,
      phone_number,
      email,
      password,
      current_location,
      vehicle_type,
      license_plate,
      vehicle_brand,
    } = req.body ?? {};

    if (!full_name || !phone_number || !email || !password) {
      res.status(400).json({
        error: 'Nama lengkap, nomor telepon, email, dan kata sandi wajib diisi.',
      });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const normalizedType = String(vehicle_type || '').trim().toUpperCase();
    if (
      (normalizedType !== 'MOTORCYCLE' && normalizedType !== 'CAR') ||
      !license_plate ||
      !vehicle_brand
    ) {
      res.status(400).json({
        error:
          'Jenis kendaraan (MOTORCYCLE atau CAR), nomor polisi (license_plate), dan merek (vehicle_brand) wajib diisi.',
      });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existingUser = await findUserByEmail(cleanEmail);
    if (existingUser) {
      res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk terlebih dahulu.' });
      return;
    }

    const coords = extractLatLng({ current_location }) || UBB_CENTER;
    const passwordHash = await hashPassword(password);

    const created = await registerDriverAccountTransaction({
      full_name: String(full_name).trim(),
      phone_number: String(phone_number).trim(),
      email: cleanEmail,
      passwordHash,
      lat: coords.lat,
      lng: coords.lng,
      vehicleType: normalizedType as VehicleType,
      licensePlate: String(license_plate).trim().toUpperCase(),
      vehicleBrand: String(vehicle_brand).trim(),
    });

    const token = signAuthToken({
      userId: created.user.user_id,
      email: created.user.email,
      role: created.user.role,
    });

    res.status(201).json({
      token,
      user: {
        user_id: created.user.user_id,
        full_name: created.user.full_name,
        phone_number: created.user.phone_number,
        email: created.user.email,
        role: created.user.role,
        created_at: created.user.created_at,
      },
      driver: created.driver,
      vehicles: created.vehicles,
    });
  } catch (error) {
    console.error('Driver full register transaction error:', error);
    sendRouteError(res, error, 'Gagal mendaftarkan pengendara dan kendaraan.');
  }
});

// Registrasi / pembaruan profil pengendara (beserta kendaraan dalam transaksi jika disertakan)
router.post('/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    const coords = extractLatLng(req.body) || UBB_CENTER;
    const { vehicle_type, license_plate, vehicle_brand } = req.body ?? {};
    const hasAnyVehicleField = Boolean(vehicle_type || license_plate || vehicle_brand);

    let normalizedType: VehicleType | undefined;
    if (hasAnyVehicleField) {
      const upper = String(vehicle_type || '').trim().toUpperCase();
      if ((upper !== 'MOTORCYCLE' && upper !== 'CAR') || !license_plate || !vehicle_brand) {
        res.status(400).json({
          error:
            'Jenis kendaraan (MOTORCYCLE/CAR), nomor polisi (license_plate), dan merek (vehicle_brand) harus lengkap.',
        });
        return;
      }
      normalizedType = upper as VehicleType;
    }

    const result = await upgradeExistingUserToDriverTransaction({
      userId: req.authUser!.userId,
      lat: coords.lat,
      lng: coords.lng,
      vehicleType: normalizedType,
      licensePlate: license_plate ? String(license_plate).trim().toUpperCase() : undefined,
      vehicleBrand: vehicle_brand ? String(vehicle_brand).trim() : undefined,
    });

    const token = signAuthToken({
      userId: result.user.user_id,
      email: result.user.email,
      role: result.user.role,
    });

    res.status(201).json({
      token,
      user: {
        user_id: result.user.user_id,
        full_name: result.user.full_name,
        phone_number: result.user.phone_number,
        email: result.user.email,
        role: result.user.role,
        created_at: result.user.created_at,
      },
      driver: result.driver,
      vehicles: result.vehicles,
    });
  } catch (error) {
    console.error('Driver register error:', error);
    sendRouteError(res, error, 'Gagal menyimpan profil pengendara.');
  }
});

// Pendaftaran kendaraan tambahan pengendara (wajib minimal 1 sebelum menerima pesanan)
router.post('/vehicles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const driver = await findDriverByUserId(req.authUser!.userId);
    if (!driver) {
      res.status(400).json({
        error: 'Lengkapi registrasi profil pengendara terlebih dahulu sebelum mendaftarkan kendaraan.',
      });
      return;
    }

    const { vehicle_type, license_plate, vehicle_brand } = req.body ?? {};
    const normalizedType = String(vehicle_type || '').trim().toUpperCase();
    if (
      (normalizedType !== 'MOTORCYCLE' && normalizedType !== 'CAR') ||
      !license_plate ||
      !vehicle_brand
    ) {
      res.status(400).json({
        error:
          'Jenis kendaraan (MOTORCYCLE atau CAR), nomor polisi (license_plate), dan merek (vehicle_brand) wajib diisi.',
      });
      return;
    }

    const vehicle = await createVehicle({
      driverId: driver.driver_id,
      vehicleType: normalizedType as VehicleType,
      licensePlate: String(license_plate).trim().toUpperCase(),
      vehicleBrand: String(vehicle_brand).trim(),
    });

    const vehicles = await findVehiclesByDriverId(driver.driver_id);
    res.status(201).json({ vehicle, vehicles });
  } catch (error) {
    console.error('Vehicle register error:', error);
    sendRouteError(res, error, 'Gagal mendaftarkan kendaraan.');
  }
});

router.patch('/location', requireAuth, async (req: AuthRequest, res) => {
  try {
    const driver = await findDriverByUserId(req.authUser!.userId);
    if (!driver) {
      res.status(404).json({ error: 'Profil pengendara belum terdaftar.' });
      return;
    }

    const coords = extractLatLng(req.body);
    if (!coords) {
      res.status(400).json({ error: 'Koordinat lokasi tidak valid.' });
      return;
    }

    const updated = await updateDriverLocation(driver.driver_id, coords.lat, coords.lng);
    res.json({ driver: updated });
  } catch (error) {
    console.error('Driver location update error:', error);
    sendRouteError(res, error, 'Gagal memperbarui lokasi pengendara.');
  }
});

router.patch('/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const driver = await findDriverByUserId(req.authUser!.userId);
    if (!driver) {
      res.status(403).json({ error: 'Anda wajib mendaftar sebagai pengendara terlebih dahulu.' });
      return;
    }

    const vehicles = await findVehiclesByDriverId(driver.driver_id);
    if (vehicles.length === 0) {
      res.status(403).json({
        error: 'Anda wajib mendaftarkan minimal satu kendaraan sebelum mengaktifkan mode siap menerima pesanan.',
      });
      return;
    }

    const rawStatus = req.body?.availability_status ?? req.body?.status;
    const normalized = String(rawStatus || '').trim().toUpperCase();
    if (!['OFFLINE', 'AVAILABLE', 'BUSY'].includes(normalized)) {
      res.status(400).json({ error: 'Status ketersediaan pengendara harus AVAILABLE, BUSY, atau OFFLINE.' });
      return;
    }

    const updated = await updateDriverStatus(driver.driver_id, normalized as AvailabilityStatus);
    res.json({ driver: updated });
  } catch (error) {
    console.error('Driver status update error:', error);
    sendRouteError(res, error, 'Gagal mengubah status pengendara.');
  }
});

router.get('/bookings/incoming', requireAuth, async (req: AuthRequest, res) => {
  try {
    const driver = await findDriverByUserId(req.authUser!.userId);
    if (!driver) {
      res.status(403).json({ error: 'Profil pengendara belum terdaftar.' });
      return;
    }
    const vehicles = await findVehiclesByDriverId(driver.driver_id);
    if (vehicles.length === 0) {
      res.status(403).json({
        error: 'Daftarkan kendaraan terlebih dahulu sebelum melihat dan menerima pesanan.',
      });
      return;
    }

    const bookings = await listIncomingBookingsForDriver(driver.driver_id);
    res.json({ bookings });
  } catch (error) {
    console.error('Incoming bookings error:', error);
    sendRouteError(res, error, 'Gagal memuat daftar pesanan masuk.');
  }
});

export default router;
