import { Router } from 'express';
import { sendRouteError } from '../config/database.ts';
import { UBB_CENTER } from '../data/ubbLandmarks.ts';
import {
  AuthRequest,
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from '../middleware/auth.ts';
import {
  createUser,
  findDriverByUserId,
  findUserByEmail,
  findUserById,
  findVehiclesByDriverId,
  registerDriverAccountTransaction,
  VehicleType,
} from '../repositories/campusRideRepo.ts';

const router = Router();

function parseLocation(raw: unknown): { lat: number; lng: number } {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const lat = Number(obj.lat);
    const lng = Number(obj.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }
  return UBB_CENTER;
}

router.post('/register', async (req, res) => {
  try {
    const {
      full_name,
      phone_number,
      email,
      password,
      role,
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

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await findUserByEmail(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk ke akun Anda.' });
      return;
    }

    const requestedRole = String(role || 'USER').trim().toUpperCase();
    if (!['USER', 'DRIVER'].includes(requestedRole)) {
      res.status(400).json({ error: 'Peran registrasi harus USER atau DRIVER.' });
      return;
    }

    const passwordHash = await hashPassword(password);

    if (requestedRole === 'DRIVER') {
      const normalizedVehicleType = String(vehicle_type || '').trim().toUpperCase();
      if (
        (normalizedVehicleType !== 'MOTORCYCLE' && normalizedVehicleType !== 'CAR') ||
        !license_plate ||
        !vehicle_brand
      ) {
        res.status(400).json({
          error:
            'Registrasi DRIVER wajib menyertakan vehicle_type (MOTORCYCLE/CAR), license_plate, dan vehicle_brand.',
        });
        return;
      }

      const coords = parseLocation(current_location);
      const created = await registerDriverAccountTransaction({
        full_name: String(full_name).trim(),
        phone_number: String(phone_number).trim(),
        email: cleanEmail,
        passwordHash,
        lat: coords.lat,
        lng: coords.lng,
        vehicleType: normalizedVehicleType as VehicleType,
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
      return;
    }

    const created = await createUser({
      full_name: String(full_name).trim(),
      phone_number: String(phone_number).trim(),
      email: cleanEmail,
      passwordHash,
      role: 'USER',
    });

    const token = signAuthToken({
      userId: created.user_id,
      email: created.email,
      role: created.role,
    });

    res.status(201).json({
      token,
      user: {
        user_id: created.user_id,
        full_name: created.full_name,
        phone_number: created.phone_number,
        email: created.email,
        role: created.role,
        created_at: created.created_at,
      },
      driver: null,
      vehicles: [],
    });
  } catch (error) {
    console.error('Register error:', error);
    sendRouteError(res, error, 'Gagal mendaftarkan akun baru.');
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await findUserByEmail(cleanEmail);
    if (!user) {
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }

    const isValid = await verifyPassword(String(password), user.password);
    if (!isValid) {
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }

    const driver = await findDriverByUserId(user.user_id);
    const vehicles = driver ? await findVehiclesByDriverId(driver.driver_id) : [];

    const token = signAuthToken({
      userId: user.user_id,
      email: user.email,
      role: user.role,
    });

    res.json({
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        phone_number: user.phone_number,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
      },
      driver,
      vehicles,
    });
  } catch (error) {
    console.error('Login error:', error);
    sendRouteError(res, error, 'Gagal memproses login.');
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await findUserById(req.authUser!.userId);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const driver = await findDriverByUserId(user.user_id);
    const vehicles = driver ? await findVehiclesByDriverId(driver.driver_id) : [];

    res.json({
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        phone_number: user.phone_number,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
      },
      driver,
      vehicles,
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    sendRouteError(res, error, 'Gagal memuat profil pengguna.');
  }
});

export default router;
