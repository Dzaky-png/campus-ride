import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mysql, { Pool } from 'mysql2/promise';

// Muat .env dari folder backend atau root proyek secara otomatis
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendEnvPath = path.resolve(currentDir, '../../.env');
const rootEnvPath = path.resolve(currentDir, '../../../.env');

if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

let pool: Pool | null = null;

export class DatabaseUnavailableError extends Error {
  statusCode = 503;

  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

/**
 * Mode simulasi hanya aktif jika diaktifkan secara eksplisit via USE_SIMULATION_MODE=true.
 * Tidak pernah menggantikan MySQL secara diam-diam saat koneksi gagal.
 */
export function isSimulationMode(): boolean {
  return String(process.env.USE_SIMULATION_MODE || '').trim().toLowerCase() === 'true';
}

export function getDatabaseConfigStatus(): {
  valid: boolean;
  databaseName: string;
  missingVars: string[];
} {
  const missingVars: string[] = [];
  if (!process.env.DB_HOST || !process.env.DB_HOST.trim()) missingVars.push('DB_HOST');
  if (!process.env.DB_USER || !process.env.DB_USER.trim()) missingVars.push('DB_USER');
  if (!process.env.DB_NAME || !process.env.DB_NAME.trim()) missingVars.push('DB_NAME');
  return {
    valid: missingVars.length === 0,
    databaseName: (process.env.DB_NAME || 'campus_ride').trim(),
    missingVars,
  };
}

export function getPool(): Pool {
  const cfg = getDatabaseConfigStatus();
  if (!cfg.valid) {
    throw new DatabaseUnavailableError(
      `Konfigurasi database MySQL belum lengkap (${cfg.missingVars.join(', ')}). Atur file .env sesuai .env.example untuk menghubungkan ke database campus_ride.`
    );
  }

  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST!.trim(),
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER!.trim(),
      password: process.env.DB_PASSWORD ?? '',
      database: cfg.databaseName,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 5000,
      decimalNumbers: true,
    });
  }
  return pool;
}

export function mapDatabaseError(err: unknown): { status: number; message: string } | null {
  if (err instanceof DatabaseUnavailableError) {
    return { status: 503, message: err.message };
  }

  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'ECONNREFUSED':
    case 'ENOTFOUND':
    case 'EHOSTUNREACH':
    case 'ETIMEDOUT':
    case 'PROTOCOL_CONNECTION_LOST':
    case 'ECONNRESET':
      return {
        status: 503,
        message:
          'Tidak dapat terhubung ke server MySQL. Pastikan layanan MySQL di Laragon berjalan dan konfigurasi DB_HOST serta DB_PORT pada .env sudah benar.',
      };
    case 'ER_ACCESS_DENIED_ERROR':
      return {
        status: 503,
        message:
          'Akses ke MySQL ditolak. Periksa kembali kredensial database pada file .env backend.',
      };
    case 'ER_BAD_DB_ERROR':
      return {
        status: 503,
        message:
          'Database campus_ride tidak ditemukan di MySQL. Pastikan database campus_ride sudah tersedia di Laragon.',
      };
    case 'ER_NO_SUCH_TABLE':
      return {
        status: 503,
        message:
          'Struktur tabel pada database campus_ride belum lengkap. Pastikan 5 tabel (users, drivers, vehicles, bookings, fare_settings) tersedia.',
      };
    case 'ER_DUP_ENTRY':
      return {
        status: 409,
        message: 'Data sudah terdaftar sebelumnya (email atau nomor polisi duplikat).',
      };
    default:
      return null;
  }
}

export function sendRouteError(
  res: { status: (code: number) => { json: (body: { error: string }) => void } },
  err: unknown,
  fallbackMessage: string
): void {
  const mapped = mapDatabaseError(err);
  if (mapped) {
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }
  res.status(500).json({ error: fallbackMessage });
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
