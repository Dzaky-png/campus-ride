export type UserRole = 'USER' | 'DRIVER' | 'ADMIN';
export type AvailabilityStatus = 'OFFLINE' | 'AVAILABLE' | 'BUSY';
export type VehicleType = 'MOTORCYCLE' | 'CAR';
export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  USER: 'Penumpang',
  DRIVER: 'Pengendara',
  ADMIN: 'Admin',
};

export const VEHICLE_TYPE_LABEL: Record<VehicleType, string> = {
  MOTORCYCLE: 'Sepeda Motor',
  CAR: 'Mobil',
};

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: 'Menunggu',
  ACCEPTED: 'Dijemput',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface User {
  user_id: number;
  full_name: string;
  phone_number: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface DriverProfile {
  driver_id: number;
  user_id: number;
  current_location: GeoPoint | null;
  availability_status: AvailabilityStatus;
  created_at: string;
}

export interface Vehicle {
  vehicle_id: number;
  driver_id: number;
  vehicle_type: VehicleType;
  license_plate: string;
  vehicle_brand: string;
}

export interface NearbyDriver {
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

export interface FareSetting {
  setting_id: number;
  base_fare: number;
  price_per_km: number;
  updated_at: string;
}

export interface TripEstimate {
  distance: number;
  total_amount: number;
  base_fare: number;
  price_per_km: number;
  eta_minutes: number;
}

export interface Booking {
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
  passenger_name: string;
  passenger_phone: string;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_type: VehicleType | null;
  vehicle_brand: string | null;
  license_plate: string | null;
}

export type LandmarkZone = 'ubb' | 'pangkalpinang';
export type TravelDirection = 'pkp_to_ubb' | 'ubb_to_pkp';

export interface CampusLandmark {
  id: string;
  name: string;
  zone: LandmarkZone;
  category:
    | 'Gerbang & Jalan'
    | 'Fakultas & Akademik'
    | 'Fasilitas Kampus'
    | 'Hunian & Sekitar'
    | 'Pusat Kota'
    | 'Transportasi & Kesehatan';
  address: string;
  lat: number;
  lng: number;
}
