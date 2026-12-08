import { CampusLandmark, TravelDirection } from '../types/campusRide';
import heroImage from '../assets/images/ubb_campus_hero.jpg';

export const UBB_CENTER = {
  lat: -2.0736,
  lng: 106.0772,
};

export const PANGKALPINANG_CENTER = {
  lat: -2.1292,
  lng: 106.1132,
};

export const HERO_IMAGE_PATH = heroImage;

const DRIVER_AVATARS: Record<number, string> = {
  1: '/src/assets/images/driver_avatar_1_1796724969077.jpg',
  2: '/src/assets/images/driver_avatar_2_1796724968275.jpg',
  3: '/src/assets/images/driver_avatar_3_1796724971155.jpg',
};

export function getDriverAvatar(driverId: number): string | null {
  return DRIVER_AVATARS[driverId] || null;
}

export const UBB_LANDMARKS: CampusLandmark[] = [
  {
    id: 'gerbang-utama',
    name: 'Gerbang Utama UBB Balunijuk',
    zone: 'ubb',
    category: 'Gerbang & Jalan',
    address: 'Jl. Kampus Terpadu UBB, Balunijuk, Kec. Merawang, Kab. Bangka',
    lat: -2.0714,
    lng: 106.0793,
  },
  {
    id: 'rektorat',
    name: 'Gedung Rektorat UBB',
    zone: 'ubb',
    category: 'Fasilitas Kampus',
    address: 'Kompleks Pusat Administrasi Kampus Terpadu UBB, Balunijuk',
    lat: -2.0731,
    lng: 106.0776,
  },
  {
    id: 'fakultas-teknik',
    name: 'Fakultas Teknik (FT) UBB',
    zone: 'ubb',
    category: 'Fakultas & Akademik',
    address: 'Gedung Babel IV & Zona Teknik, Kampus Terpadu UBB Balunijuk',
    lat: -2.0748,
    lng: 106.0762,
  },
  {
    id: 'fe-fisip',
    name: 'Fakultas Ekonomi & FISIP UBB',
    zone: 'ubb',
    category: 'Fakultas & Akademik',
    address: 'Gedung Babel I & II, Kampus Terpadu UBB Balunijuk',
    lat: -2.0738,
    lng: 106.0785,
  },
  {
    id: 'fppb',
    name: 'Fakultas Pertanian, Perikanan & Biologi (FPPB)',
    zone: 'ubb',
    category: 'Fakultas & Akademik',
    address: 'Zona Riset & FPPB, Kampus Terpadu UBB Balunijuk',
    lat: -2.0758,
    lng: 106.0751,
  },
  {
    id: 'perpustakaan',
    name: 'UPT Perpustakaan & Lab Terpadu UBB',
    zone: 'ubb',
    category: 'Fasilitas Kampus',
    address: 'Pusat Studi Mahasiswa, Kampus Terpadu UBB Balunijuk',
    lat: -2.0741,
    lng: 106.0771,
  },
  {
    id: 'masjid-kantin',
    name: 'Masjid Al-Muhajirin & Kantin Mahasiswa',
    zone: 'ubb',
    category: 'Fasilitas Kampus',
    address: 'Area Pusat Kegiatan Mahasiswa UBB, Balunijuk',
    lat: -2.0724,
    lng: 106.0767,
  },
  {
    id: 'rusunawa',
    name: 'Asrama Mahasiswa & Rusunawa UBB',
    zone: 'ubb',
    category: 'Hunian & Sekitar',
    address: 'Kompleks Hunian Mahasiswa UBB, Balunijuk',
    lat: -2.0764,
    lng: 106.0796,
  },
  {
    id: 'simpang-balunijuk',
    name: 'Simpang Empat Balunijuk (Area Kost)',
    zone: 'ubb',
    category: 'Hunian & Sekitar',
    address: 'Jl. Raya Balunijuk, Kec. Merawang, Kab. Bangka',
    lat: -2.0692,
    lng: 106.0824,
  },
  {
    id: 'pasar-balunijuk',
    name: 'Halte & Pusat Kuliner Desa Balunijuk',
    zone: 'ubb',
    category: 'Gerbang & Jalan',
    address: 'Jl. Merawang - Balunijuk, Kab. Bangka',
    lat: -2.0674,
    lng: 106.0846,
  },
];

export const PANGKALPINANG_LANDMARKS: CampusLandmark[] = [
  {
    id: 'pkp-alun-alun',
    name: 'Alun-Alun Taman Merdeka Pangkalpinang',
    zone: 'pangkalpinang',
    category: 'Pusat Kota',
    address: 'Jl. Jend. Sudirman, Taman Sari, Pangkalpinang',
    lat: -2.1292,
    lng: 106.1132,
  },
  {
    id: 'pkp-btc',
    name: 'Bangka Trade Center (BTC) & Pasar Pagi',
    zone: 'pangkalpinang',
    category: 'Pusat Kota',
    address: 'Jl. Jend. Sudirman, Batin Tikal, Pangkalpinang',
    lat: -2.1317,
    lng: 106.1157,
  },
  {
    id: 'pkp-transmart',
    name: 'Transmart & Koridor Sudirman Pangkalpinang',
    zone: 'pangkalpinang',
    category: 'Pusat Kota',
    address: 'Jl. Jend. Sudirman, Gabek / Taman Sari, Pangkalpinang',
    lat: -2.1228,
    lng: 106.1112,
  },
  {
    id: 'pkp-selindung',
    name: 'Selindung & RSUD Depati Hamzah',
    zone: 'pangkalpinang',
    category: 'Transportasi & Kesehatan',
    address: 'Jl. Soekarno-Hatta / Selindung, Gabek, Pangkalpinang',
    lat: -2.1066,
    lng: 106.1038,
  },
  {
    id: 'pkp-gabek',
    name: 'Simpang Gabek (Arah Balunijuk)',
    zone: 'pangkalpinang',
    category: 'Gerbang & Jalan',
    address: 'Kec. Gabek, Kota Pangkalpinang',
    lat: -2.1135,
    lng: 106.0982,
  },
  {
    id: 'pkp-kampung-bintang',
    name: 'Kampung Bintang / Taman Sari Pangkalpinang',
    zone: 'pangkalpinang',
    category: 'Hunian & Sekitar',
    address: 'Jl. Kampung Bintang, Rangkui, Pangkalpinang',
    lat: -2.1342,
    lng: 106.1086,
  },
  {
    id: 'pkp-girimaya',
    name: 'Terminal Girimaya Pangkalpinang',
    zone: 'pangkalpinang',
    category: 'Transportasi & Kesehatan',
    address: 'Jl. Raya Girimaya, Bukit Intan, Pangkalpinang',
    lat: -2.1382,
    lng: 106.1244,
  },
  {
    id: 'pkp-bandara',
    name: 'Bandara Depati Amir Pangkalpinang',
    zone: 'pangkalpinang',
    category: 'Transportasi & Kesehatan',
    address: 'Jl. Bandara Depati Amir, Pangkalan Baru, Pangkalpinang',
    lat: -2.1622,
    lng: 106.1392,
  },
];

export const ALL_LANDMARKS: CampusLandmark[] = [
  ...UBB_LANDMARKS,
  ...PANGKALPINANG_LANDMARKS,
];

export const DIRECTION_INFO: Record<
  TravelDirection,
  { label: string; shortLabel: string; originZone: string; destinationZone: string }
> = {
  pkp_to_ubb: {
    label: 'Pangkalpinang → Universitas Bangka Belitung (UBB)',
    shortLabel: 'Pangkalpinang → UBB',
    originZone: 'Wilayah Pangkalpinang',
    destinationZone: 'Sekitar Kampus UBB Balunijuk',
  },
  ubb_to_pkp: {
    label: 'Universitas Bangka Belitung (UBB) → Pangkalpinang',
    shortLabel: 'UBB → Pangkalpinang',
    originZone: 'Sekitar Kampus UBB Balunijuk',
    destinationZone: 'Wilayah Pangkalpinang',
  },
};

export function inferTravelDirection(
  pickupLat: number,
  dropoffLat: number
): TravelDirection {
  // Pangkalpinang berada di selatan (~ -2.10 hingga -2.16) dibandingkan UBB (~ -2.07)
  return pickupLat < dropoffLat ? 'pkp_to_ubb' : 'ubb_to_pkp';
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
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
