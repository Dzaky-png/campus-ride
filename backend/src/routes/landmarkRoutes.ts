import { Router } from 'express';
import {
  ALL_LANDMARKS,
  PANGKALPINANG_CENTER,
  PANGKALPINANG_LANDMARKS,
  UBB_CENTER,
  UBB_LANDMARKS,
} from '../data/ubbLandmarks.ts';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    campus: 'Universitas Bangka Belitung (UBB), Balunijuk, Kabupaten Bangka',
    corridor: 'Pangkalpinang <-> Universitas Bangka Belitung (UBB Balunijuk)',
    center: UBB_CENTER,
    pangkalpinang_center: PANGKALPINANG_CENTER,
    ubb_landmarks: UBB_LANDMARKS,
    pangkalpinang_landmarks: PANGKALPINANG_LANDMARKS,
    landmarks: ALL_LANDMARKS,
  });
});

export default router;
