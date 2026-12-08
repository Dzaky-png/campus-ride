import { Router } from 'express';
import { sendRouteError } from '../config/database.ts';
import { AuthRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import {
  AvailabilityStatus,
  findDriverById,
  findUserById,
  findVehiclesByDriverId,
  getAdminOverview,
  updateDriverStatus,
  updateFareSetting,
} from '../repositories/campusRideRepo.ts';

const router = Router();

router.use(requireAuth, requireAdmin);

async function verifyAdminInStore(req: AuthRequest): Promise<boolean> {
  if (!req.authUser) return false;
  const user = await findUserById(req.authUser.userId);
  return Boolean(user && String(user.role).toUpperCase() === 'ADMIN');
}

router.get('/overview', async (req: AuthRequest, res) => {
  try {
    if (!(await verifyAdminInStore(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error('Admin overview error:', error);
    sendRouteError(res, error, 'Gagal memuat data operasional admin.');
  }
});

router.patch('/drivers/:id/status', async (req: AuthRequest, res) => {
  try {
    if (!(await verifyAdminInStore(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const driverId = Number(req.params.id);
    const rawStatus = req.body?.availability_status ?? req.body?.status;
    const normalized = String(rawStatus || '').trim().toUpperCase();

    if (!Number.isInteger(driverId)) {
      res.status(400).json({ error: 'ID pengendara tidak valid.' });
      return;
    }
    if (!['AVAILABLE', 'BUSY', 'OFFLINE'].includes(normalized)) {
      res.status(400).json({
        error: 'Status pengendara harus AVAILABLE, BUSY, atau OFFLINE.',
      });
      return;
    }

    const nextStatus = normalized as AvailabilityStatus;
    const driver = await findDriverById(driverId);
    if (!driver) {
      res.status(404).json({ error: 'Pengendara tidak ditemukan.' });
      return;
    }
    if (nextStatus === 'AVAILABLE') {
      const vehicles = await findVehiclesByDriverId(driver.driver_id);
      if (vehicles.length === 0) {
        res.status(400).json({
          error: 'Pengendara belum mendaftarkan kendaraan sehingga tidak dapat diaktifkan.',
        });
        return;
      }
    }

    const updated = await updateDriverStatus(driverId, nextStatus);
    res.json({ driver: updated });
  } catch (error) {
    console.error('Admin driver status error:', error);
    sendRouteError(res, error, 'Gagal memperbarui status pengendara.');
  }
});

router.patch('/fares/:settingId?', async (req: AuthRequest, res) => {
  try {
    if (!(await verifyAdminInStore(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }

    const settingId = req.params.settingId ? Number(req.params.settingId) : 1;
    if (!Number.isInteger(settingId) || settingId <= 0) {
      res.status(400).json({ error: 'setting_id tidak valid.' });
      return;
    }

    const base_fare = Number(req.body?.base_fare);
    const price_per_km = Number(req.body?.price_per_km);

    if (
      !Number.isFinite(base_fare) ||
      !Number.isFinite(price_per_km) ||
      base_fare < 0 ||
      price_per_km < 0
    ) {
      res.status(400).json({
        error: 'Nilai base_fare dan price_per_km harus berupa angka positif yang valid.',
      });
      return;
    }

    const fares = await updateFareSetting(settingId, { base_fare, price_per_km });
    res.json({ fares });
  } catch (error) {
    console.error('Admin fare update error:', error);
    sendRouteError(res, error, 'Gagal memperbarui pengaturan tarif.');
  }
});

export default router;
