import bcrypt from 'bcryptjs';
import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  getDatabaseConfigStatus,
  getPool,
  haversineMeters,
  isSimulationMode,
  mapDatabaseError,
} from '../config/database.ts';

export type UserRole = 'USER' | 'DRIVER' | 'ADMIN';
export type AvailabilityStatus = 'AVAILABLE' | 'BUSY' | 'OFFLINE';
export type VehicleType = 'MOTORCYCLE' | 'CAR';
export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface UserRecord {
  user_id: number;
  full_name: string;
  phone_number: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: string;
}

export interface DriverRecord {
  driver_id: number;
  user_id: number;
  current_location: GeoPoint | null;
  availability_status: AvailabilityStatus;
  created_at: string;
}

export interface VehicleRecord {
  vehicle_id: number;
  driver_id: number;
  vehicle_type: VehicleType;
  license_plate: string;
  vehicle_brand: string;
}

export interface FareSettingRecord {
  setting_id: number;
  base_fare: number;
  price_per_km: number;
  updated_at: string;
}

export interface BookingRecord {
  booking_id: number;
  user_id: number;
  driver_id: number | null;
  pickup_location: GeoPoint;
  destination_location: GeoPoint;
  pickup_address: string;
  destination_address: string;
  distance: number;
  total_amount: number;
  status: BookingStatus;
  created_at: string;
}

export interface NearbyDriverResult {
  driver_id: number;
  user_id: number;
  full_name: string;
  phone_number: string;
  current_location: GeoPoint;
  availability_status: AvailabilityStatus;
  created_at: string;
  vehicle_id: number;
  vehicle_type: VehicleType;
  license_plate: string;
  vehicle_brand: string;
  distance_meters: number;
}

export interface EnrichedBooking extends BookingRecord {
  passenger_name: string;
  passenger_phone: string;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_type: VehicleType | null;
  vehicle_brand: string | null;
  license_plate: string | null;
}

export function normalizeUserRole(raw: unknown): UserRole {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'DRIVER') return 'DRIVER';
  if (val === 'ADMIN') return 'ADMIN';
  return 'USER';
}

export function normalizeAvailabilityStatus(raw: unknown): AvailabilityStatus {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'AVAILABLE') return 'AVAILABLE';
  if (val === 'BUSY') return 'BUSY';
  return 'OFFLINE';
}

export function normalizeVehicleType(raw: unknown): VehicleType {
  const val = String(raw || '').trim().toUpperCase();
  return val === 'CAR' ? 'CAR' : 'MOTORCYCLE';
}

export function normalizeBookingStatus(raw: unknown): BookingStatus {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'ACCEPTED') return 'ACCEPTED';
  if (val === 'COMPLETED') return 'COMPLETED';
  if (val === 'CANCELLED') return 'CANCELLED';
  return 'PENDING';
}

// Ekspresi SQL standar MySQL 8 untuk POINT SRID 4326 dengan X = longitude dan Y = latitude
const SQL_POINT_SRID_4326 =
  "ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')'), 4326, 'axis-order=long-lat')";

function mapUserRow(row: RowDataPacket): UserRecord {
  return {
    user_id: Number(row.user_id),
    full_name: String(row.full_name),
    phone_number: String(row.phone_number),
    email: String(row.email),
    password: String(row.password),
    role: normalizeUserRole(row.role),
    created_at: String(row.created_at),
  };
}

function mapDriverRow(row: RowDataPacket): DriverRecord {
  const hasLocation =
    row.loc_lat !== null &&
    row.loc_lat !== undefined &&
    row.loc_lng !== null &&
    row.loc_lng !== undefined;
  return {
    driver_id: Number(row.driver_id),
    user_id: Number(row.user_id),
    current_location: hasLocation
      ? { lat: Number(row.loc_lat), lng: Number(row.loc_lng) }
      : null,
    availability_status: normalizeAvailabilityStatus(row.availability_status),
    created_at: String(row.created_at),
  };
}

function mapVehicleRow(row: RowDataPacket): VehicleRecord {
  return {
    vehicle_id: Number(row.vehicle_id),
    driver_id: Number(row.driver_id),
    vehicle_type: normalizeVehicleType(row.vehicle_type),
    license_plate: String(row.license_plate),
    vehicle_brand: String(row.vehicle_brand),
  };
}

function mapFareSettingRow(row: RowDataPacket): FareSettingRecord {
  return {
    setting_id: Number(row.setting_id),
    base_fare: Number(row.base_fare),
    price_per_km: Number(row.price_per_km),
    updated_at: String(row.updated_at),
  };
}

function mapBookingRow(row: RowDataPacket): EnrichedBooking {
  return {
    booking_id: Number(row.booking_id),
    user_id: Number(row.user_id),
    driver_id: row.driver_id !== null && row.driver_id !== undefined ? Number(row.driver_id) : null,
    pickup_location: {
      lat: Number(row.pickup_lat_val),
      lng: Number(row.pickup_lng_val),
    },
    destination_location: {
      lat: Number(row.dest_lat_val),
      lng: Number(row.dest_lng_val),
    },
    pickup_address: String(row.pickup_address),
    destination_address: String(row.destination_address),
    distance: Number(row.distance),
    total_amount: Number(row.total_amount),
    status: normalizeBookingStatus(row.status),
    created_at: String(row.created_at),
    passenger_name: String(row.passenger_name),
    passenger_phone: String(row.passenger_phone),
    driver_name: row.driver_name ? String(row.driver_name) : null,
    driver_phone: row.driver_phone ? String(row.driver_phone) : null,
    vehicle_type: row.vehicle_type ? normalizeVehicleType(row.vehicle_type) : null,
    vehicle_brand: row.vehicle_brand ? String(row.vehicle_brand) : null,
    license_plate: row.license_plate ? String(row.license_plate) : null,
  };
}

// ============================================================================
// In-Memory Mirror of the 5 Official MySQL Tables (Active only when USE_SIMULATION_MODE=true)
// ============================================================================
const demoPasswordHash = bcrypt.hashSync('campus123', 10);

const memoryStore: {
  users: UserRecord[];
  drivers: DriverRecord[];
  vehicles: VehicleRecord[];
  fare_settings: FareSettingRecord[];
  bookings: BookingRecord[];
} = {
  users: [
    {
      user_id: 1,
      full_name: 'Nadia Putri',
      phone_number: '081271884501',
      email: 'nadia.putri@ubb.ac.id',
      password: demoPasswordHash,
      role: 'USER',
      created_at: '2026-11-12T08:30:00.000Z',
    },
    {
      user_id: 2,
      full_name: 'Raka Pratama',
      phone_number: '081367229104',
      email: 'raka.pratama@ubb.ac.id',
      password: demoPasswordHash,
      role: 'DRIVER',
      created_at: '2026-11-10T09:00:00.000Z',
    },
    {
      user_id: 3,
      full_name: 'Siti Aisyah',
      phone_number: '085268401299',
      email: 'siti.aisyah@ubb.ac.id',
      password: demoPasswordHash,
      role: 'DRIVER',
      created_at: '2026-11-11T10:15:00.000Z',
    },
    {
      user_id: 4,
      full_name: 'Dimas Saputra',
      phone_number: '082178331920',
      email: 'dimas.saputra@ubb.ac.id',
      password: demoPasswordHash,
      role: 'DRIVER',
      created_at: '2026-11-14T11:20:00.000Z',
    },
    {
      user_id: 5,
      full_name: 'Bagus Hidayat',
      phone_number: '085381092234',
      email: 'bagus.hidayat@ubb.ac.id',
      password: demoPasswordHash,
      role: 'DRIVER',
      created_at: '2026-11-15T14:00:00.000Z',
    },
    {
      user_id: 6,
      full_name: 'Admin Kampus UBB',
      phone_number: '081171002026',
      email: 'admin@ubb.ac.id',
      password: demoPasswordHash,
      role: 'ADMIN',
      created_at: '2026-11-01T07:00:00.000Z',
    },
    {
      user_id: 7,
      full_name: 'Fajar Ramadhan',
      phone_number: '081278904411',
      email: 'fajar.ramadhan@ubb.ac.id',
      password: demoPasswordHash,
      role: 'DRIVER',
      created_at: '2026-11-16T09:30:00.000Z',
    },
    {
      user_id: 8,
      full_name: 'Alya Wulandari',
      phone_number: '082281305522',
      email: 'alya.wulandari@ubb.ac.id',
      password: demoPasswordHash,
      role: 'DRIVER',
      created_at: '2026-11-17T11:10:00.000Z',
    },
  ],
  drivers: [
    {
      driver_id: 1,
      user_id: 2,
      current_location: { lat: -2.0722, lng: 106.0786 },
      availability_status: 'AVAILABLE',
      created_at: '2026-11-10T09:05:00.000Z',
    },
    {
      driver_id: 2,
      user_id: 3,
      current_location: { lat: -2.0745, lng: 106.0769 },
      availability_status: 'AVAILABLE',
      created_at: '2026-11-11T10:20:00.000Z',
    },
    {
      driver_id: 3,
      user_id: 4,
      current_location: { lat: -2.0701, lng: 106.0812 },
      availability_status: 'AVAILABLE',
      created_at: '2026-11-14T11:25:00.000Z',
    },
    {
      driver_id: 4,
      user_id: 5,
      current_location: { lat: -2.0755, lng: 106.0789 },
      availability_status: 'AVAILABLE',
      created_at: '2026-11-15T14:05:00.000Z',
    },
    {
      driver_id: 5,
      user_id: 7,
      current_location: { lat: -2.1285, lng: 106.1128 },
      availability_status: 'AVAILABLE',
      created_at: '2026-11-16T09:35:00.000Z',
    },
    {
      driver_id: 6,
      user_id: 8,
      current_location: { lat: -2.1112, lng: 106.1018 },
      availability_status: 'AVAILABLE',
      created_at: '2026-11-17T11:15:00.000Z',
    },
  ],
  vehicles: [
    {
      vehicle_id: 1,
      driver_id: 1,
      vehicle_type: 'MOTORCYCLE',
      license_plate: 'BN 2841 PA',
      vehicle_brand: 'Honda Vario 125',
    },
    {
      vehicle_id: 2,
      driver_id: 2,
      vehicle_type: 'MOTORCYCLE',
      license_plate: 'BN 5192 QE',
      vehicle_brand: 'Yamaha NMAX 155',
    },
    {
      vehicle_id: 3,
      driver_id: 3,
      vehicle_type: 'CAR',
      license_plate: 'BN 1407 KX',
      vehicle_brand: 'Honda Brio Satya',
    },
    {
      vehicle_id: 4,
      driver_id: 4,
      vehicle_type: 'MOTORCYCLE',
      license_plate: 'BN 3908 RB',
      vehicle_brand: 'Honda Beat Street',
    },
    {
      vehicle_id: 5,
      driver_id: 5,
      vehicle_type: 'MOTORCYCLE',
      license_plate: 'BN 6214 KC',
      vehicle_brand: 'Yamaha Aerox 155',
    },
    {
      vehicle_id: 6,
      driver_id: 6,
      vehicle_type: 'CAR',
      license_plate: 'BN 1852 PQ',
      vehicle_brand: 'Toyota Avanza',
    },
  ],
  fare_settings: [
    {
      setting_id: 1,
      base_fare: 4000,
      price_per_km: 2500,
      updated_at: '2026-11-01T00:00:00.000Z',
    },
  ],
  bookings: [
    {
      booking_id: 1,
      user_id: 1,
      driver_id: 1,
      pickup_location: { lat: -2.0714, lng: 106.0793 },
      destination_location: { lat: -2.0748, lng: 106.0762 },
      pickup_address: 'Gerbang Utama UBB Balunijuk',
      destination_address: 'Fakultas Teknik (FT) UBB',
      distance: 0.51,
      total_amount: 5500,
      status: 'COMPLETED',
      created_at: '2026-12-06T07:45:00.000Z',
    },
    {
      booking_id: 2,
      user_id: 1,
      driver_id: 3,
      pickup_location: { lat: -2.0741, lng: 106.0771 },
      destination_location: { lat: -2.0692, lng: 106.0824 },
      pickup_address: 'UPT Perpustakaan & Lab Terpadu UBB',
      destination_address: 'Simpang Empat Balunijuk (Area Kost)',
      distance: 0.8,
      total_amount: 6000,
      status: 'COMPLETED',
      created_at: '2026-12-07T16:15:00.000Z',
    },
  ],
};

// ============================================================================
// Repository Functions (Strictly 5 Official Tables: users, drivers, vehicles, bookings, fare_settings)
// ============================================================================

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  if (isSimulationMode()) {
    return memoryStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  }
  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT user_id, full_name, phone_number, email, password, role, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] ? mapUserRow(rows[0]) : null;
}

export async function findUserById(userId: number): Promise<UserRecord | null> {
  if (isSimulationMode()) {
    return memoryStore.users.find((u) => u.user_id === userId) || null;
  }
  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT user_id, full_name, phone_number, email, password, role, created_at FROM users WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0] ? mapUserRow(rows[0]) : null;
}

export async function createUser(data: {
  full_name: string;
  phone_number: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}): Promise<UserRecord> {
  if (isSimulationMode()) {
    const dup = memoryStore.users.some(
      (u) => u.email.toLowerCase() === data.email.toLowerCase()
    );
    if (dup) {
      const err = new Error('Duplicate email') as Error & { code?: string };
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }
    const newId = memoryStore.users.reduce((max, u) => Math.max(max, u.user_id), 0) + 1;
    const created: UserRecord = {
      user_id: newId,
      full_name: data.full_name,
      phone_number: data.phone_number,
      email: data.email,
      password: data.passwordHash,
      role: data.role,
      created_at: new Date().toISOString(),
    };
    memoryStore.users.push(created);
    return created;
  }

  const pool = getPool();
  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO users (full_name, phone_number, email, password, role) VALUES (?, ?, ?, ?, ?)',
    [data.full_name, data.phone_number, data.email, data.passwordHash, data.role]
  );
  const created = await findUserById(result.insertId);
  if (!created) throw new Error('Gagal membaca pengguna yang baru dibuat');
  return created;
}

export async function findDriverByUserId(
  userId: number,
  conn?: PoolConnection
): Promise<DriverRecord | null> {
  if (isSimulationMode()) {
    return memoryStore.drivers.find((d) => d.user_id === userId) || null;
  }
  const executor = conn ?? getPool();
  const [rows] = await executor.execute<RowDataPacket[]>(
    `SELECT
      driver_id,
      user_id,
      ST_Latitude(current_location) AS loc_lat,
      ST_Longitude(current_location) AS loc_lng,
      availability_status,
      created_at
    FROM drivers
    WHERE user_id = ?
    LIMIT 1`,
    [userId]
  );
  return rows[0] ? mapDriverRow(rows[0]) : null;
}

export async function findDriverById(
  driverId: number,
  conn?: PoolConnection
): Promise<DriverRecord | null> {
  if (isSimulationMode()) {
    return memoryStore.drivers.find((d) => d.driver_id === driverId) || null;
  }
  const executor = conn ?? getPool();
  const [rows] = await executor.execute<RowDataPacket[]>(
    `SELECT
      driver_id,
      user_id,
      ST_Latitude(current_location) AS loc_lat,
      ST_Longitude(current_location) AS loc_lng,
      availability_status,
      created_at
    FROM drivers
    WHERE driver_id = ?
    LIMIT 1`,
    [driverId]
  );
  return rows[0] ? mapDriverRow(rows[0]) : null;
}

export async function findVehiclesByDriverId(
  driverId: number,
  conn?: PoolConnection
): Promise<VehicleRecord[]> {
  if (isSimulationMode()) {
    return memoryStore.vehicles.filter((v) => v.driver_id === driverId);
  }
  const executor = conn ?? getPool();
  const [rows] = await executor.execute<RowDataPacket[]>(
    'SELECT vehicle_id, driver_id, vehicle_type, license_plate, vehicle_brand FROM vehicles WHERE driver_id = ? ORDER BY vehicle_id ASC',
    [driverId]
  );
  return rows.map(mapVehicleRow);
}

/**
 * Transaksi atomik registrasi DRIVER baru:
 * Membuat baris di tabel users (role = 'DRIVER'), drivers, dan vehicles secara bersamaan.
 * Jika salah satu gagal (mis. plat nomor duplikat), seluruh transaksi di-ROLLBACK.
 */
export async function registerDriverAccountTransaction(data: {
  full_name: string;
  phone_number: string;
  email: string;
  passwordHash: string;
  lat: number;
  lng: number;
  vehicleType: VehicleType;
  licensePlate: string;
  vehicleBrand: string;
}): Promise<{
  user: UserRecord;
  driver: DriverRecord;
  vehicles: VehicleRecord[];
}> {
  const cleanPlate = data.licensePlate.trim().toUpperCase();

  if (isSimulationMode()) {
    const emailDup = memoryStore.users.some(
      (u) => u.email.toLowerCase() === data.email.toLowerCase()
    );
    if (emailDup) {
      const err = new Error('Duplicate email') as Error & { code?: string };
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }
    const plateDup = memoryStore.vehicles.some(
      (v) => v.license_plate.toUpperCase() === cleanPlate
    );
    if (plateDup) {
      const err = new Error('Duplicate license_plate') as Error & { code?: string };
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }

    const nowIso = new Date().toISOString();
    const userId = memoryStore.users.reduce((max, u) => Math.max(max, u.user_id), 0) + 1;
    const driverId = memoryStore.drivers.reduce((max, d) => Math.max(max, d.driver_id), 0) + 1;
    const vehicleId = memoryStore.vehicles.reduce((max, v) => Math.max(max, v.vehicle_id), 0) + 1;

    const user: UserRecord = {
      user_id: userId,
      full_name: data.full_name,
      phone_number: data.phone_number,
      email: data.email,
      password: data.passwordHash,
      role: 'DRIVER',
      created_at: nowIso,
    };
    const driver: DriverRecord = {
      driver_id: driverId,
      user_id: userId,
      current_location: { lat: data.lat, lng: data.lng },
      availability_status: 'OFFLINE',
      created_at: nowIso,
    };
    const vehicle: VehicleRecord = {
      vehicle_id: vehicleId,
      driver_id: driverId,
      vehicle_type: data.vehicleType,
      license_plate: cleanPlate,
      vehicle_brand: data.vehicleBrand,
    };

    memoryStore.users.push(user);
    memoryStore.drivers.push(driver);
    memoryStore.vehicles.push(vehicle);

    return { user, driver, vehicles: [vehicle] };
  }

  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Insert ke tabel users dengan role = 'DRIVER'
    const [userRes] = await conn.execute<ResultSetHeader>(
      "INSERT INTO users (full_name, phone_number, email, password, role) VALUES (?, ?, ?, ?, 'DRIVER')",
      [data.full_name, data.phone_number, data.email, data.passwordHash]
    );
    const userId = userRes.insertId;

    // 2. Insert ke tabel drivers (POINT SRID 4326: X = longitude, Y = latitude)
    const [driverRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO drivers (user_id, current_location, availability_status) VALUES (?, ${SQL_POINT_SRID_4326}, 'OFFLINE')`,
      [userId, data.lng, data.lat]
    );
    const driverId = driverRes.insertId;

    // 3. Insert ke tabel vehicles
    await conn.execute<ResultSetHeader>(
      'INSERT INTO vehicles (driver_id, vehicle_type, license_plate, vehicle_brand) VALUES (?, ?, ?, ?)',
      [driverId, data.vehicleType, cleanPlate, data.vehicleBrand]
    );

    await conn.commit();

    const [userRows] = await conn.execute<RowDataPacket[]>(
      'SELECT user_id, full_name, phone_number, email, password, role, created_at FROM users WHERE user_id = ? LIMIT 1',
      [userId]
    );
    const driver = await findDriverById(driverId, conn);
    const vehicles = await findVehiclesByDriverId(driverId, conn);

    if (!userRows[0] || !driver) {
      throw new Error('Gagal memuat data pengendara yang baru dibuat.');
    }

    return {
      user: mapUserRow(userRows[0]),
      driver,
      vehicles,
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * Transaksi atomik untuk pengguna yang sudah login agar menjadi DRIVER:
 * Memperbarui role pada users menjadi 'DRIVER', membuat/memperbarui profil drivers,
 * dan mendaftarkan kendaraan pada vehicles secara bersama-sama.
 */
export async function upgradeExistingUserToDriverTransaction(data: {
  userId: number;
  lat: number;
  lng: number;
  vehicleType?: VehicleType;
  licensePlate?: string;
  vehicleBrand?: string;
}): Promise<{
  user: UserRecord;
  driver: DriverRecord;
  vehicles: VehicleRecord[];
}> {
  const hasVehicleInput = Boolean(data.vehicleType && data.licensePlate && data.vehicleBrand);
  const cleanPlate = data.licensePlate ? data.licensePlate.trim().toUpperCase() : '';

  if (isSimulationMode()) {
    const user = memoryStore.users.find((u) => u.user_id === data.userId);
    if (!user) throw new Error('Pengguna tidak ditemukan.');

    if (hasVehicleInput) {
      const plateDup = memoryStore.vehicles.some(
        (v) => v.license_plate.toUpperCase() === cleanPlate
      );
      if (plateDup) {
        const err = new Error('Duplicate license_plate') as Error & { code?: string };
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
    }

    if (user.role !== 'ADMIN') {
      user.role = 'DRIVER';
    }

    let driver = memoryStore.drivers.find((d) => d.user_id === data.userId);
    if (driver) {
      driver.current_location = { lat: data.lat, lng: data.lng };
    } else {
      const driverId = memoryStore.drivers.reduce((max, d) => Math.max(max, d.driver_id), 0) + 1;
      driver = {
        driver_id: driverId,
        user_id: data.userId,
        current_location: { lat: data.lat, lng: data.lng },
        availability_status: 'OFFLINE',
        created_at: new Date().toISOString(),
      };
      memoryStore.drivers.push(driver);
    }

    if (hasVehicleInput && data.vehicleType && data.vehicleBrand) {
      const vehicleId =
        memoryStore.vehicles.reduce((max, v) => Math.max(max, v.vehicle_id), 0) + 1;
      memoryStore.vehicles.push({
        vehicle_id: vehicleId,
        driver_id: driver.driver_id,
        vehicle_type: data.vehicleType,
        license_plate: cleanPlate,
        vehicle_brand: data.vehicleBrand,
      });
    }

    const vehicles = memoryStore.vehicles.filter((v) => v.driver_id === driver!.driver_id);
    return { user, driver, vehicles };
  }

  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Pastikan role pada users menjadi 'DRIVER' (kecuali ADMIN)
    await conn.execute(
      "UPDATE users SET role = CASE WHEN role = 'ADMIN' THEN 'ADMIN' ELSE 'DRIVER' END WHERE user_id = ?",
      [data.userId]
    );

    // 2. Buat atau perbarui profil pada drivers (X = longitude, Y = latitude)
    const existingDriver = await findDriverByUserId(data.userId, conn);
    let driverId: number;
    if (existingDriver) {
      driverId = existingDriver.driver_id;
      await conn.execute(
        `UPDATE drivers SET current_location = ${SQL_POINT_SRID_4326} WHERE driver_id = ?`,
        [data.lng, data.lat, driverId]
      );
    } else {
      const [driverRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO drivers (user_id, current_location, availability_status) VALUES (?, ${SQL_POINT_SRID_4326}, 'OFFLINE')`,
        [data.userId, data.lng, data.lat]
      );
      driverId = driverRes.insertId;
    }

    // 3. Daftarkan kendaraan pada vehicles bila diisi
    if (hasVehicleInput && data.vehicleType && data.vehicleBrand) {
      await conn.execute<ResultSetHeader>(
        'INSERT INTO vehicles (driver_id, vehicle_type, license_plate, vehicle_brand) VALUES (?, ?, ?, ?)',
        [driverId, data.vehicleType, cleanPlate, data.vehicleBrand]
      );
    }

    await conn.commit();

    const [userRows] = await conn.execute<RowDataPacket[]>(
      'SELECT user_id, full_name, phone_number, email, password, role, created_at FROM users WHERE user_id = ? LIMIT 1',
      [data.userId]
    );
    const driver = await findDriverById(driverId, conn);
    const vehicles = await findVehiclesByDriverId(driverId, conn);

    if (!userRows[0] || !driver) {
      throw new Error('Gagal membaca profil pengendara.');
    }

    return {
      user: mapUserRow(userRows[0]),
      driver,
      vehicles,
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function createVehicle(data: {
  driverId: number;
  vehicleType: VehicleType;
  licensePlate: string;
  vehicleBrand: string;
}): Promise<VehicleRecord> {
  const cleanPlate = data.licensePlate.trim().toUpperCase();

  if (isSimulationMode()) {
    const plateDup = memoryStore.vehicles.some(
      (v) => v.license_plate.toUpperCase() === cleanPlate
    );
    if (plateDup) {
      const err = new Error('Duplicate license_plate') as Error & { code?: string };
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }
    const newId = memoryStore.vehicles.reduce((max, v) => Math.max(max, v.vehicle_id), 0) + 1;
    const created: VehicleRecord = {
      vehicle_id: newId,
      driver_id: data.driverId,
      vehicle_type: data.vehicleType,
      license_plate: cleanPlate,
      vehicle_brand: data.vehicleBrand,
    };
    memoryStore.vehicles.push(created);
    return created;
  }

  const pool = getPool();
  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO vehicles (driver_id, vehicle_type, license_plate, vehicle_brand) VALUES (?, ?, ?, ?)',
    [data.driverId, data.vehicleType, cleanPlate, data.vehicleBrand]
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT vehicle_id, driver_id, vehicle_type, license_plate, vehicle_brand FROM vehicles WHERE vehicle_id = ? LIMIT 1',
    [result.insertId]
  );
  return mapVehicleRow(rows[0]);
}

export async function updateDriverLocation(
  driverId: number,
  lat: number,
  lng: number
): Promise<DriverRecord | null> {
  if (isSimulationMode()) {
    const driver = memoryStore.drivers.find((d) => d.driver_id === driverId);
    if (!driver) return null;
    driver.current_location = { lat, lng };
    return driver;
  }

  const pool = getPool();
  await pool.execute(
    `UPDATE drivers SET current_location = ${SQL_POINT_SRID_4326} WHERE driver_id = ?`,
    [lng, lat, driverId]
  );
  return findDriverById(driverId);
}

export async function updateDriverStatus(
  driverId: number,
  availabilityStatus: AvailabilityStatus
): Promise<DriverRecord | null> {
  if (isSimulationMode()) {
    const driver = memoryStore.drivers.find((d) => d.driver_id === driverId);
    if (!driver) return null;
    driver.availability_status = availabilityStatus;
    return driver;
  }

  const pool = getPool();
  await pool.execute(
    'UPDATE drivers SET availability_status = ? WHERE driver_id = ?',
    [availabilityStatus, driverId]
  );
  return findDriverById(driverId);
}

/**
 * Pencarian pengendara terdekat menggunakan POINT SRID 4326 (X = longitude, Y = latitude)
 * dan fungsi spasial MySQL ST_Distance_Sphere().
 * Query hanya menggunakan 3 tabel resmi: drivers, users, vehicles.
 */
export async function findNearbyDrivers(params: {
  lat: number;
  lng: number;
  vehicleType?: VehicleType | null;
  radiusMeters?: number;
}): Promise<NearbyDriverResult[]> {
  const radius = params.radiusMeters ?? 20000;
  const vehicleFilter = params.vehicleType ?? null;

  if (isSimulationMode()) {
    const results: NearbyDriverResult[] = [];
    for (const d of memoryStore.drivers) {
      if (d.availability_status !== 'AVAILABLE' || !d.current_location) continue;
      const user = memoryStore.users.find((u) => u.user_id === d.user_id);
      const vehicle = memoryStore.vehicles.find(
        (v) => v.driver_id === d.driver_id && (!vehicleFilter || v.vehicle_type === vehicleFilter)
      );
      if (!user || !vehicle) continue;
      const distance_meters = haversineMeters(
        params.lat,
        params.lng,
        d.current_location.lat,
        d.current_location.lng
      );
      if (distance_meters <= radius) {
        results.push({
          driver_id: d.driver_id,
          user_id: d.user_id,
          full_name: user.full_name,
          phone_number: user.phone_number,
          current_location: d.current_location,
          availability_status: d.availability_status,
          created_at: d.created_at,
          vehicle_id: vehicle.vehicle_id,
          vehicle_type: vehicle.vehicle_type,
          license_plate: vehicle.license_plate,
          vehicle_brand: vehicle.vehicle_brand,
          distance_meters: Math.round(distance_meters),
        });
      }
    }
    return results.sort((a, b) => a.distance_meters - b.distance_meters).slice(0, 20);
  }

  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
      d.driver_id,
      d.user_id,
      u.full_name,
      u.phone_number,
      ST_Latitude(d.current_location) AS loc_lat,
      ST_Longitude(d.current_location) AS loc_lng,
      d.availability_status,
      d.created_at,
      v.vehicle_id,
      v.vehicle_type,
      v.license_plate,
      v.vehicle_brand,
      ROUND(ST_Distance_Sphere(d.current_location, ${SQL_POINT_SRID_4326})) AS distance_meters
    FROM drivers d
    INNER JOIN users u ON d.user_id = u.user_id
    INNER JOIN vehicles v ON v.vehicle_id = (
      SELECT v2.vehicle_id
      FROM vehicles v2
      WHERE v2.driver_id = d.driver_id
        AND (? IS NULL OR v2.vehicle_type = ?)
      ORDER BY v2.vehicle_id ASC
      LIMIT 1
    )
    WHERE d.availability_status = 'AVAILABLE'
      AND d.current_location IS NOT NULL
    HAVING distance_meters <= ?
    ORDER BY distance_meters ASC
    LIMIT 20`,
    [params.lng, params.lat, vehicleFilter, vehicleFilter, radius]
  );

  return rows.map((row) => ({
    driver_id: Number(row.driver_id),
    user_id: Number(row.user_id),
    full_name: String(row.full_name),
    phone_number: String(row.phone_number),
    current_location: {
      lat: Number(row.loc_lat),
      lng: Number(row.loc_lng),
    },
    availability_status: normalizeAvailabilityStatus(row.availability_status),
    created_at: String(row.created_at),
    vehicle_id: Number(row.vehicle_id),
    vehicle_type: normalizeVehicleType(row.vehicle_type),
    license_plate: String(row.license_plate),
    vehicle_brand: String(row.vehicle_brand),
    distance_meters: Number(row.distance_meters),
  }));
}

export async function getFareSettings(): Promise<FareSettingRecord[]> {
  if (isSimulationMode()) {
    return memoryStore.fare_settings.map((f) => ({ ...f }));
  }
  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT setting_id, base_fare, price_per_km, updated_at FROM fare_settings ORDER BY setting_id ASC'
  );
  return rows.map(mapFareSettingRow);
}

export async function estimateTrip(params: {
  pickupLat: number;
  pickupLng: number;
  destinationLat: number;
  destinationLng: number;
  vehicleType?: VehicleType;
  routeDistanceKm?: number;
}): Promise<{
  distance: number;
  total_amount: number;
  base_fare: number;
  price_per_km: number;
  eta_minutes: number;
}> {
  const meters = haversineMeters(
    params.pickupLat,
    params.pickupLng,
    params.destinationLat,
    params.destinationLng
  );
  const haversineKm = Math.max(0.2, Number((meters / 1000).toFixed(2)));
  // Terima jarak rute OSRM apabila masih dalam batas wajar terhadap jarak garis lurus
  const hasValidRouteDist =
    typeof params.routeDistanceKm === 'number' &&
    Number.isFinite(params.routeDistanceKm) &&
    params.routeDistanceKm >= haversineKm * 0.9 &&
    params.routeDistanceKm <= Math.max(haversineKm * 3.5, 45);

  const distance = hasValidRouteDist
    ? Math.max(0.2, Number(params.routeDistanceKm!.toFixed(2)))
    : haversineKm;

  const fares = await getFareSettings();
  const setting = fares[0] || {
    setting_id: 1,
    base_fare: 4000,
    price_per_km: 2500,
    updated_at: new Date().toISOString(),
  };

  const baseFare = Number(setting.base_fare);
  const pricePerKm = Number(setting.price_per_km);
  const rawFare = baseFare + distance * pricePerKm;
  const total_amount = Math.ceil(Math.max(baseFare, rawFare) / 500) * 500;
  const speedKmPerHour = params.vehicleType === 'CAR' ? 30 : 35;
  const eta_minutes = Math.max(2, Math.ceil((distance / speedKmPerHour) * 60) + 1);

  return {
    distance,
    total_amount,
    base_fare: baseFare,
    price_per_km: pricePerKm,
    eta_minutes,
  };
}

function enrichMemoryBooking(b: BookingRecord): EnrichedBooking {
  const passenger = memoryStore.users.find((u) => u.user_id === b.user_id);
  const driver = b.driver_id
    ? memoryStore.drivers.find((d) => d.driver_id === b.driver_id)
    : null;
  const driverUser = driver ? memoryStore.users.find((u) => u.user_id === driver.user_id) : null;
  const vehicle = driver
    ? memoryStore.vehicles.find((v) => v.driver_id === driver.driver_id)
    : null;

  return {
    ...b,
    passenger_name: passenger?.full_name || 'Mahasiswa UBB',
    passenger_phone: passenger?.phone_number || '-',
    driver_name: driverUser?.full_name || null,
    driver_phone: driverUser?.phone_number || null,
    vehicle_type: vehicle?.vehicle_type || null,
    vehicle_brand: vehicle?.vehicle_brand || null,
    license_plate: vehicle?.license_plate || null,
  };
}

const BOOKING_SELECT_SQL = `SELECT
  b.booking_id,
  b.user_id,
  b.driver_id,
  ST_Latitude(b.pickup_location) AS pickup_lat_val,
  ST_Longitude(b.pickup_location) AS pickup_lng_val,
  ST_Latitude(b.destination_location) AS dest_lat_val,
  ST_Longitude(b.destination_location) AS dest_lng_val,
  b.pickup_address,
  b.destination_address,
  b.distance,
  b.total_amount,
  b.status,
  b.created_at,
  pu.full_name AS passenger_name,
  pu.phone_number AS passenger_phone,
  du.full_name AS driver_name,
  du.phone_number AS driver_phone,
  v.vehicle_type,
  v.vehicle_brand,
  v.license_plate
FROM bookings b
INNER JOIN users pu ON b.user_id = pu.user_id
LEFT JOIN drivers d ON b.driver_id = d.driver_id
LEFT JOIN users du ON d.user_id = du.user_id
LEFT JOIN vehicles v ON v.vehicle_id = (
  SELECT v2.vehicle_id
  FROM vehicles v2
  WHERE v2.driver_id = d.driver_id
  ORDER BY v2.vehicle_id ASC
  LIMIT 1
)`;

export async function createBooking(data: {
  userId: number;
  driverId: number | null;
  pickupLat: number;
  pickupLng: number;
  destinationLat: number;
  destinationLng: number;
  pickupAddress: string;
  destinationAddress: string;
  distance: number;
  totalAmount: number;
}): Promise<EnrichedBooking> {
  if (isSimulationMode()) {
    const newId = memoryStore.bookings.reduce((max, b) => Math.max(max, b.booking_id), 0) + 1;
    const record: BookingRecord = {
      booking_id: newId,
      user_id: data.userId,
      driver_id: data.driverId,
      pickup_location: { lat: data.pickupLat, lng: data.pickupLng },
      destination_location: { lat: data.destinationLat, lng: data.destinationLng },
      pickup_address: data.pickupAddress,
      destination_address: data.destinationAddress,
      distance: data.distance,
      total_amount: data.totalAmount,
      status: 'PENDING',
      created_at: new Date().toISOString(),
    };
    memoryStore.bookings.unshift(record);
    return enrichMemoryBooking(record);
  }

  const pool = getPool();
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO bookings (
      user_id, driver_id,
      pickup_location, destination_location,
      pickup_address, destination_address,
      distance, total_amount, status
    ) VALUES (
      ?, ?,
      ${SQL_POINT_SRID_4326},
      ${SQL_POINT_SRID_4326},
      ?, ?, ?, ?, 'PENDING'
    )`,
    [
      data.userId,
      data.driverId,
      data.pickupLng,
      data.pickupLat,
      data.destinationLng,
      data.destinationLat,
      data.pickupAddress,
      data.destinationAddress,
      data.distance,
      data.totalAmount,
    ]
  );

  const created = await findBookingById(result.insertId);
  if (!created) throw new Error('Gagal membuat pesanan');
  return created;
}

export async function findBookingById(bookingId: number): Promise<EnrichedBooking | null> {
  if (isSimulationMode()) {
    const found = memoryStore.bookings.find((b) => b.booking_id === bookingId);
    return found ? enrichMemoryBooking(found) : null;
  }

  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${BOOKING_SELECT_SQL}
    WHERE b.booking_id = ?
    LIMIT 1`,
    [bookingId]
  );
  return rows[0] ? mapBookingRow(rows[0]) : null;
}

export async function listBookingsForUser(userId: number): Promise<EnrichedBooking[]> {
  if (isSimulationMode()) {
    const driver = memoryStore.drivers.find((d) => d.user_id === userId);
    return memoryStore.bookings
      .filter((b) => b.user_id === userId || (driver && b.driver_id === driver.driver_id))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map(enrichMemoryBooking);
  }

  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${BOOKING_SELECT_SQL}
    WHERE b.user_id = ? OR d.user_id = ?
    ORDER BY b.created_at DESC
    LIMIT 50`,
    [userId, userId]
  );
  return rows.map(mapBookingRow);
}

export async function listIncomingBookingsForDriver(driverId: number): Promise<EnrichedBooking[]> {
  if (isSimulationMode()) {
    return memoryStore.bookings
      .filter((b) => {
        if (b.driver_id === driverId && ['PENDING', 'ACCEPTED'].includes(b.status)) {
          return true;
        }
        if (b.driver_id === null && b.status === 'PENDING') {
          return true;
        }
        return false;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map(enrichMemoryBooking);
  }

  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${BOOKING_SELECT_SQL}
    WHERE (b.driver_id = ? AND b.status IN ('PENDING', 'ACCEPTED'))
       OR (b.driver_id IS NULL AND b.status = 'PENDING')
    ORDER BY b.created_at DESC
    LIMIT 30`,
    [driverId]
  );
  return rows.map(mapBookingRow);
}

export async function updateBookingStatus(params: {
  bookingId: number;
  status: BookingStatus;
  assignDriverId?: number | null;
}): Promise<EnrichedBooking | null> {
  if (isSimulationMode()) {
    const booking = memoryStore.bookings.find((b) => b.booking_id === params.bookingId);
    if (!booking) return null;
    if (params.assignDriverId !== undefined) {
      booking.driver_id = params.assignDriverId;
    }
    booking.status = params.status;

    if (booking.driver_id) {
      const driver = memoryStore.drivers.find((d) => d.driver_id === booking.driver_id);
      if (driver) {
        if (params.status === 'ACCEPTED') {
          driver.availability_status = 'BUSY';
        } else if (params.status === 'COMPLETED' || params.status === 'CANCELLED') {
          driver.availability_status = 'AVAILABLE';
        }
      }
    }
    return enrichMemoryBooking(booking);
  }

  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (params.assignDriverId !== undefined) {
      await conn.execute('UPDATE bookings SET status = ?, driver_id = ? WHERE booking_id = ?', [
        params.status,
        params.assignDriverId,
        params.bookingId,
      ]);
    } else {
      await conn.execute('UPDATE bookings SET status = ? WHERE booking_id = ?', [
        params.status,
        params.bookingId,
      ]);
    }

    const [bookingRows] = await conn.execute<RowDataPacket[]>(
      'SELECT driver_id FROM bookings WHERE booking_id = ? LIMIT 1',
      [params.bookingId]
    );
    const driverId = bookingRows[0]?.driver_id ? Number(bookingRows[0].driver_id) : null;

    if (driverId) {
      if (params.status === 'ACCEPTED') {
        await conn.execute("UPDATE drivers SET availability_status = 'BUSY' WHERE driver_id = ?", [
          driverId,
        ]);
      } else if (params.status === 'COMPLETED' || params.status === 'CANCELLED') {
        await conn.execute(
          "UPDATE drivers SET availability_status = 'AVAILABLE' WHERE driver_id = ?",
          [driverId]
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return findBookingById(params.bookingId);
}

export async function getAdminOverview(): Promise<{
  users: Omit<UserRecord, 'password'>[];
  drivers: {
    driver: DriverRecord;
    user: Pick<UserRecord, 'user_id' | 'full_name' | 'phone_number' | 'email'>;
    vehicles: VehicleRecord[];
  }[];
  bookings: EnrichedBooking[];
  fare_settings: FareSettingRecord[];
}> {
  if (isSimulationMode()) {
    return {
      users: memoryStore.users.map(({ password: _pw, ...rest }) => rest),
      drivers: memoryStore.drivers.map((d) => {
        const u = memoryStore.users.find((usr) => usr.user_id === d.user_id);
        return {
          driver: { ...d },
          user: {
            user_id: u?.user_id ?? d.user_id,
            full_name: u?.full_name ?? 'Pengendara',
            phone_number: u?.phone_number ?? '-',
            email: u?.email ?? '-',
          },
          vehicles: memoryStore.vehicles.filter((v) => v.driver_id === d.driver_id),
        };
      }),
      bookings: [...memoryStore.bookings]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .map(enrichMemoryBooking),
      fare_settings: memoryStore.fare_settings.map((f) => ({ ...f })),
    };
  }

  const pool = getPool();
  const [userRows] = await pool.execute<RowDataPacket[]>(
    'SELECT user_id, full_name, phone_number, email, role, created_at FROM users ORDER BY user_id ASC'
  );
  const [driverRows] = await pool.execute<RowDataPacket[]>(
    `SELECT
      d.driver_id,
      d.user_id,
      ST_Latitude(d.current_location) AS loc_lat,
      ST_Longitude(d.current_location) AS loc_lng,
      d.availability_status,
      d.created_at,
      u.full_name,
      u.phone_number,
      u.email
    FROM drivers d
    INNER JOIN users u ON d.user_id = u.user_id
    ORDER BY d.driver_id ASC`
  );
  const [vehicleRows] = await pool.execute<RowDataPacket[]>(
    'SELECT vehicle_id, driver_id, vehicle_type, license_plate, vehicle_brand FROM vehicles ORDER BY vehicle_id ASC'
  );
  const [bookingRows] = await pool.execute<RowDataPacket[]>(
    `${BOOKING_SELECT_SQL}
    ORDER BY b.created_at DESC
    LIMIT 100`
  );
  const [fareRows] = await pool.execute<RowDataPacket[]>(
    'SELECT setting_id, base_fare, price_per_km, updated_at FROM fare_settings ORDER BY setting_id ASC'
  );

  const vehicles = vehicleRows.map(mapVehicleRow);
  const drivers = driverRows.map((row) => {
    const driver = mapDriverRow(row);
    return {
      driver,
      user: {
        user_id: Number(row.user_id),
        full_name: String(row.full_name),
        phone_number: String(row.phone_number),
        email: String(row.email),
      },
      vehicles: vehicles.filter((v) => v.driver_id === driver.driver_id),
    };
  });

  return {
    users: userRows.map((row) => ({
      user_id: Number(row.user_id),
      full_name: String(row.full_name),
      phone_number: String(row.phone_number),
      email: String(row.email),
      role: normalizeUserRole(row.role),
      created_at: String(row.created_at),
    })),
    drivers,
    bookings: bookingRows.map(mapBookingRow),
    fare_settings: fareRows.map(mapFareSettingRow),
  };
}

export async function updateFareSetting(
  settingId: number,
  patch: { base_fare: number; price_per_km: number }
): Promise<FareSettingRecord[]> {
  if (isSimulationMode()) {
    const target =
      memoryStore.fare_settings.find((f) => f.setting_id === settingId) ||
      memoryStore.fare_settings[0];
    if (target) {
      target.base_fare = patch.base_fare;
      target.price_per_km = patch.price_per_km;
      target.updated_at = new Date().toISOString();
    }
    return memoryStore.fare_settings.map((f) => ({ ...f }));
  }

  const pool = getPool();
  await pool.execute(
    'UPDATE fare_settings SET base_fare = ?, price_per_km = ? WHERE setting_id = ?',
    [patch.base_fare, patch.price_per_km, settingId]
  );
  return getFareSettings();
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  mode: 'mysql' | 'simulation';
  database_name: string;
  required_tables: string[];
  missing_tables: string[];
  error?: string;
}> {
  const requiredTables = ['users', 'drivers', 'vehicles', 'bookings', 'fare_settings'];
  const cfg = getDatabaseConfigStatus();

  if (isSimulationMode()) {
    return {
      configured: cfg.valid,
      connected: false,
      mode: 'simulation',
      database_name: cfg.databaseName,
      required_tables: requiredTables,
      missing_tables: [],
      error: 'Mode simulasi aktif secara eksplisit (USE_SIMULATION_MODE=true).',
    };
  }

  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT table_name AS tbl FROM information_schema.tables WHERE table_schema = ?',
      [cfg.databaseName]
    );
    const existing = new Set(rows.map((r) => String(r.tbl).toLowerCase()));
    const missing = requiredTables.filter((t) => !existing.has(t));
    if (missing.length > 0) {
      return {
        configured: true,
        connected: true,
        mode: 'mysql',
        database_name: cfg.databaseName,
        required_tables: requiredTables,
        missing_tables: missing,
        error: `Database ${cfg.databaseName} terhubung, tetapi tabel berikut belum ditemukan: ${missing.join(', ')}.`,
      };
    }

    return {
      configured: true,
      connected: true,
      mode: 'mysql',
      database_name: cfg.databaseName,
      required_tables: requiredTables,
      missing_tables: [],
    };
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return {
      configured: cfg.valid,
      connected: false,
      mode: 'mysql',
      database_name: cfg.databaseName,
      required_tables: requiredTables,
      missing_tables: requiredTables,
      error:
        mapped?.message ||
        (err instanceof Error ? err.message : 'Koneksi ke server MySQL gagal.'),
    };
  }
}
