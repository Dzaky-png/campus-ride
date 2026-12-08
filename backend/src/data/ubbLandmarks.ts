export type LandmarkZone = 'ubb' | 'pangkalpinang';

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

// Koordinat resmi area Universitas Bangka Belitung (UBB), Balunijuk, Kab. Bangka
export const UBB_CENTER = {
  lat: -2.0736,
  lng: 106.0772,
};

// Koordinat pusat Kota Pangkalpinang
export const PANGKALPINANG_CENTER = {
  lat: -2.1292,
  lng: 106.1132,
};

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
