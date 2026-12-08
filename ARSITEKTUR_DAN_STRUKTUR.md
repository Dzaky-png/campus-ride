# Arsitektur & Struktur Proyek Campus Ride

**Wilayah Operasional:** Pangkalpinang ↔ Universitas Bangka Belitung (UBB), Balunijuk, Kabupaten Bangka

## 1. Struktur Folder Terpisah

```text
campus-ride/
├── frontend/                         # Layanan Frontend Independen (React + Vite + Tailwind + Router + Axios + Leaflet)
│   ├── package.json                  # Dependensi & skrip khusus frontend
│   ├── tsconfig.json
│   ├── vite.config.ts                # Konfigurasi Vite (port 5173 & proxy /api -> port 5000)
│   ├── index.html
│   ├── .env.example                  # VITE_API_URL=http://localhost:5000/api
│   ├── public/                       # Aset statis publik
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                   # Konfigurasi React Router
│       ├── index.css                 # Tailwind CSS + Leaflet CSS + Tipografi
│       ├── assets/images/            # Aset gambar lokal
│       ├── types/campusRide.ts       # Tipe TypeScript sesuai 5 tabel database
│       ├── data/ubbLandmarks.ts      # Data titik Pangkalpinang & UBB Balunijuk
│       ├── services/                 # Klien Axios (api.ts), OSRM (osrm.ts), & geocoding (geocoding.ts)
│       ├── context/AuthContext.tsx   # State autentikasi di memori React
│       ├── components/               # Navbar & CampusMap (Leaflet + OpenStreetMap + OSRM)
│       └── pages/                    # Home, Auth, DriverRegister, PassengerDashboard, DriverPortal, BookRide, History, AdminDashboard
│
├── backend/                          # Layanan Backend Independen (Node.js + Express + MySQL)
│   ├── package.json                  # Dependensi & skrip khusus backend
│   ├── tsconfig.json
│   ├── .env.example                  # Konfigurasi DB_HOST, DB_USER, DB_PASSWORD, DB_NAME=campus_ride
│   └── src/
│       ├── app.ts                    # Konfigurasi Express, CORS, /api/health, dan rute /api
│       ├── server.ts                 # Entrypoint standalone backend (PORT=5000)
│       ├── config/database.ts        # Pool koneksi mysql2/promise ke campus_ride & pemetaan error
│       ├── data/ubbLandmarks.ts      # Koordinat referensi UBB & Pangkalpinang
│       ├── middleware/auth.ts        # Verifikasi JWT Bearer, bcryptjs, & otorisasi admin
│       ├── repositories/campusRideRepo.ts # Query terparameterisasi pada 5 tabel & ST_Distance_Sphere()
│       └── routes/                   # authRoutes, driverRoutes, bookingRoutes, adminRoutes, landmarkRoutes
│
└── README.md
```

## 2. Keterkaitan Lima Tabel MySQL (`campus_ride`)

Aplikasi hanya menggunakan lima tabel yang telah ditetapkan tanpa menambah (`CREATE TABLE`) atau mengubah (`ALTER TABLE`) struktur tabel:

1. `users`: `user_id`, `full_name`, `phone_number`, `email`, `password`, `role` (`USER`, `DRIVER`, `ADMIN`), `created_at`.
2. `drivers`: `driver_id`, `user_id`, `current_location` (`POINT SRID 4326`, X=longitude, Y=latitude), `availability_status` (`AVAILABLE`, `BUSY`, `OFFLINE`), `created_at`.
3. `vehicles`: `vehicle_id`, `driver_id`, `vehicle_type` (`MOTORCYCLE`, `CAR`), `license_plate`, `vehicle_brand`.
4. `bookings`: `booking_id`, `user_id`, `driver_id`, `pickup_location` (`POINT SRID 4326`), `destination_location` (`POINT SRID 4326`), `pickup_address`, `destination_address`, `distance`, `total_amount`, `status` (`PENDING`, `ACCEPTED`, `COMPLETED`, `CANCELLED`), `created_at`.
5. `fare_settings`: `setting_id`, `base_fare`, `price_per_km`, `updated_at`.

Seluruh penyimpanan koordinat `POINT SRID 4326` menggunakan `ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')'), 4326, 'axis-order=long-lat')` dengan longitude sebagai X dan latitude sebagai Y, dan registrasi pengendara (`users` + `drivers` + `vehicles`) dijalankan dalam satu transaksi MySQL (`beginTransaction` / `commit` / `rollback`).

