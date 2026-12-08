import axios from 'axios';
import {
  AvailabilityStatus,
  Booking,
  BookingStatus,
  CampusLandmark,
  DriverProfile,
  FareSetting,
  GeoPoint,
  NearbyDriver,
  TripEstimate,
  User,
  UserRole,
  Vehicle,
  VehicleType,
} from '../types/campusRide';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let currentToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  currentToken = token;
}

apiClient.interceptors.request.use((config) => {
  if (currentToken) {
    config.headers.Authorization = `Bearer ${currentToken}`;
  }
  return config;
});

export function extractApiError(err: unknown, fallbackMessage: string): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = err.response?.data?.error;
    if (typeof serverMsg === 'string' && serverMsg.trim().length > 0) {
      return serverMsg;
    }
    if (!err.response) {
      return 'Server backend tidak dapat dihubungi. Pastikan backend Express sedang berjalan.';
    }
  }
  return fallbackMessage;
}

export interface AuthResponse {
  token: string;
  user: User;
  driver: DriverProfile | null;
  vehicles: Vehicle[];
}

export async function apiLogin(email: string, password: string): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', { email, password });
  return data;
}

export async function apiRegister(payload: {
  full_name: string;
  phone_number: string;
  email: string;
  password: string;
  role: UserRole;
  current_location?: GeoPoint;
  vehicle_type?: VehicleType;
  license_plate?: string;
  vehicle_brand?: string;
}): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
  return data;
}

export async function apiGetMe(): Promise<Omit<AuthResponse, 'token'>> {
  const { data } = await apiClient.get<Omit<AuthResponse, 'token'>>('/auth/me');
  return data;
}

export async function apiGetLandmarks(): Promise<{
  campus: string;
  center: { lat: number; lng: number };
  landmarks: CampusLandmark[];
}> {
  const { data } = await apiClient.get('/landmarks');
  return data;
}

export async function apiGetFares(): Promise<FareSetting[]> {
  const { data } = await apiClient.get<{ fares: FareSetting[] }>('/fares');
  return data.fares;
}

export async function apiEstimateTrip(payload: {
  pickup_location: GeoPoint;
  destination_location: GeoPoint;
  vehicle_type?: VehicleType;
  route_distance_km?: number;
}): Promise<TripEstimate> {
  const { data } = await apiClient.post<TripEstimate>('/bookings/estimate', payload);
  return data;
}

export async function apiFindNearbyDrivers(params: {
  lat: number;
  lng: number;
  vehicle_type?: VehicleType | 'ALL';
  radius?: number;
}): Promise<{ count: number; drivers: NearbyDriver[] }> {
  const query: Record<string, string | number> = {
    lat: params.lat,
    lng: params.lng,
    radius: params.radius ?? 20000,
  };
  if (params.vehicle_type && params.vehicle_type !== 'ALL') {
    query.vehicle_type = params.vehicle_type;
  }
  const { data } = await apiClient.get<{ count: number; drivers: NearbyDriver[] }>(
    '/drivers/nearby',
    { params: query }
  );
  return data;
}

export async function apiCreateBooking(payload: {
  driver_id?: number | null;
  vehicle_type?: VehicleType;
  pickup_address: string;
  destination_address: string;
  pickup_location: GeoPoint;
  destination_location: GeoPoint;
  route_distance_km?: number;
}): Promise<Booking> {
  const { data } = await apiClient.post<{ booking: Booking }>('/bookings', payload);
  return data.booking;
}

export async function apiGetBookings(): Promise<Booking[]> {
  const { data } = await apiClient.get<{ bookings: Booking[] }>('/bookings');
  return data.bookings;
}

export async function apiUpdateBookingStatus(
  bookingId: number,
  status: BookingStatus
): Promise<Booking> {
  const { data } = await apiClient.patch<{ booking: Booking }>(
    `/bookings/${bookingId}/status`,
    { status }
  );
  return data.booking;
}

export async function apiRegisterDriverFull(payload: {
  full_name: string;
  phone_number: string;
  email: string;
  password: string;
  current_location: GeoPoint;
  vehicle_type: VehicleType;
  license_plate: string;
  vehicle_brand: string;
}): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/drivers/register-full', payload);
  return data;
}

export async function apiRegisterDriver(payload: {
  current_location: GeoPoint;
  vehicle_type?: VehicleType;
  license_plate?: string;
  vehicle_brand?: string;
}): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/drivers/register', payload);
  return data;
}

export async function apiRegisterVehicle(payload: {
  vehicle_type: VehicleType;
  license_plate: string;
  vehicle_brand: string;
}): Promise<{ vehicle: Vehicle; vehicles: Vehicle[] }> {
  const { data } = await apiClient.post<{ vehicle: Vehicle; vehicles: Vehicle[] }>(
    '/drivers/vehicles',
    payload
  );
  return data;
}

export async function apiUpdateDriverLocation(
  current_location: GeoPoint
): Promise<DriverProfile> {
  const { data } = await apiClient.patch<{ driver: DriverProfile }>('/drivers/location', {
    current_location,
  });
  return data.driver;
}

export async function apiUpdateDriverStatus(
  availability_status: AvailabilityStatus
): Promise<DriverProfile> {
  const { data } = await apiClient.patch<{ driver: DriverProfile }>('/drivers/status', {
    availability_status,
  });
  return data.driver;
}

export async function apiGetIncomingDriverBookings(): Promise<Booking[]> {
  const { data } = await apiClient.get<{ bookings: Booking[] }>(
    '/drivers/bookings/incoming'
  );
  return data.bookings;
}

export interface AdminDriverOverviewRow {
  driver: DriverProfile;
  user: Pick<User, 'user_id' | 'full_name' | 'phone_number' | 'email'>;
  vehicles: Vehicle[];
}

export interface AdminOverviewResponse {
  users: User[];
  drivers: AdminDriverOverviewRow[];
  bookings: Booking[];
  fare_settings: FareSetting[];
}

export async function apiGetAdminOverview(): Promise<AdminOverviewResponse> {
  const { data } = await apiClient.get<AdminOverviewResponse>('/admin/overview');
  return data;
}

export async function apiAdminUpdateDriverStatus(
  driverId: number,
  availability_status: AvailabilityStatus
): Promise<DriverProfile> {
  const { data } = await apiClient.patch<{ driver: DriverProfile }>(
    `/admin/drivers/${driverId}/status`,
    { availability_status }
  );
  return data.driver;
}

export async function apiAdminUpdateFare(
  settingId: number,
  patch: { base_fare: number; price_per_km: number }
): Promise<FareSetting[]> {
  const { data } = await apiClient.patch<{ fares: FareSetting[] }>(
    `/admin/fares/${settingId}`,
    patch
  );
  return data.fares;
}

export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login',
    register: '/auth/register',
    me: '/auth/me',
  },
  drivers: {
    nearby: '/drivers/nearby',
    me: '/drivers/me',
    registerFull: '/drivers/register-full',
    register: '/drivers/register',
    vehicles: '/drivers/vehicles',
    location: '/drivers/location',
    status: '/drivers/status',
    incomingBookings: '/drivers/bookings/incoming',
  },
  bookings: {
    fares: '/fares',
    estimate: '/bookings/estimate',
    create: '/bookings',
    list: '/bookings',
    detail: (id: number) => `/bookings/${id}`,
    updateStatus: (id: number) => `/bookings/${id}/status`,
  },
  admin: {
    overview: '/admin/overview',
    updateDriverStatus: (driverId: number) => `/admin/drivers/${driverId}/status`,
    updateFare: (settingId: number) => `/admin/fares/${settingId}`,
  },
} as const;
