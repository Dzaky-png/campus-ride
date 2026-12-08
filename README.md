# Campus Ride — Platform Tumpangan Mahasiswa (Pangkalpinang ↔ UBB Balunijuk)

Aplikasi web pemesanan tumpangan khusus mahasiswa Universitas Bangka Belitung (UBB), Balunijuk, Kabupaten Bangka dengan arsitektur **frontend** dan **backend** yang terpisah secara eksplisit.

## Struktur Folder Proyek

```text
campus-ride/
├── frontend/                  # Aplikasi Frontend (React + Vite + Tailwind + Leaflet)
│   ├── src/
│   │   ├── assets/images/     # Aset visual halaman utama & avatar pengendara
│   │   ├── components/        # Navbar & peta interaktif Leaflet + OSRM
│   │   ├── context/           # State autentikasi React
│   │   ├── data/              # Titik lokasi Pangkalpinang & Kampus UBB Balunijuk
│   │   ├── pages/             # Beranda, Pesan, Penumpang, Pengendara, Riwayat, Admin
│   │   ├── services/          # Klien Axios REST API, OSRM routing, & pencarian alamat
│   │   └── types/             # Tipe TypeScript sesuai 5 tabel MySQL
│   ├── public/                # Aset statis publik (favicon.svg)
│   ├── package.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── .env.example
├── backend/                   # Layanan Backend API (Node.js + Express + mysql2)
│   ├── src/
│   │   ├── config/            # Koneksi MySQL (mysql2/promise) & pemetaan error database
│   │   ├── data/              # Titik referensi UBB Balunijuk & Pangkalpinang
│   │   ├── middleware/        # Autentikasi JWT & otorisasi peran
│   │   ├── repositories/      # Query terparameterisasi & ST_Distance_Sphere()
│   │   ├── routes/            # Rute /api/auth, /api/drivers, /api/bookings, /api/admin, /api/health
│   │   ├── app.ts
│   │   └── server.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
└── README.md
```

---

## Prasyarat Lokal

1. **Laragon** dengan layanan **MySQL** aktif di port `3306` dan database `campus_ride` berisi lima tabel resmi (`users`, `drivers`, `vehicles`, `bookings`, `fare_settings`).
2. **Node.js** versi 18 atau lebih baru.
3. **VS Code** dengan dua terminal terpisah (satu untuk `backend/`, satu untuk `frontend/`).

---

## 1. Instalasi Dependency

Instal dependency masing-masing folder secara independen:

```bash
# Terminal 1 — Instal dependency Backend
cd backend
npm install

# Terminal 2 — Instal dependency Frontend
cd frontend
npm install
```

---

## 2. Konfigurasi Environment Variable (`.env`)

### A. Konfigurasi Backend (`backend/.env`)

Salin `backend/.env.example` menjadi `backend/.env`:

```bash
cd backend
copy .env.example .env
```
*(Di macOS/Linux/Git Bash gunakan `cp .env.example .env`)*

Pastikan isi `backend/.env` sesuai dengan MySQL Laragon Anda:

```env
PORT=5000
FRONTEND_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=campus_ride

USE_SIMULATION_MODE=false
```

### B. Konfigurasi Frontend (`frontend/.env`)

Salin `frontend/.env.example` menjadi `frontend/.env`:

```bash
cd frontend
copy .env.example .env
```

Isi `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

> **Catatan Penting Mengenai Koneksi Database:**
> - Dengan `USE_SIMULATION_MODE=false`, backend **selalu** menghubungkan ke MySQL `campus_ride` melalui `mysql2` dan tidak menggantikan database dengan penyimpanan memori secara diam-diam saat koneksi gagal. Jika MySQL Laragon mati atau database belum tersedia, backend merespons dengan status `503` dan pesan error yang jelas.
> - Mode simulasi hanya aktif bila `USE_SIMULATION_MODE=true` diatur secara eksplisit pada `backend/.env`.

---

## 3. Memastikan Database `campus_ride` di Laragon Siap

1. Buka **Laragon** dan jalankan **MySQL** (disarankan MySQL 8.x yang mendukung `POINT SRID 4326` dan `ST_Distance_Sphere`).
2. Pastikan database `campus_ride` sudah tersedia beserta tepat 5 tabel resmi berikut tanpa menambah atau mengubah struktur:
   - `users`: `user_id`, `full_name`, `phone_number`, `email`, `password`, `role` (`USER`, `DRIVER`, `ADMIN`), `created_at`
   - `drivers`: `driver_id`, `user_id`, `current_location` (`POINT SRID 4326`), `availability_status` (`AVAILABLE`, `BUSY`, `OFFLINE`), `created_at`
   - `vehicles`: `vehicle_id`, `driver_id`, `vehicle_type` (`MOTORCYCLE`, `CAR`), `license_plate`, `vehicle_brand`
   - `bookings`: `booking_id`, `user_id`, `driver_id`, `pickup_location` (`POINT SRID 4326`), `destination_location` (`POINT SRID 4326`), `pickup_address`, `destination_address`, `distance`, `total_amount`, `status` (`PENDING`, `ACCEPTED`, `COMPLETED`, `CANCELLED`), `created_at`
   - `fare_settings`: `setting_id`, `base_fare`, `price_per_km`, `updated_at`

> **Catatan Teknis Penting:**
> - Backend tidak menjalankan `CREATE TABLE` maupun `ALTER TABLE`.
> - Seluruh koordinat geospasial `POINT SRID 4326` disimpan secara konsisten dengan **longitude sebagai X dan latitude sebagai Y** menggunakan `ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')'), 4326, 'axis-order=long-lat')`, serta dibaca menggunakan `ST_Latitude()`, `ST_Longitude()`, dan `ST_Distance_Sphere()`.
> - Registrasi pengendara (`POST /api/drivers/register-full` dan `POST /api/auth/register` untuk role `DRIVER`) berjalan dalam satu **transaksi MySQL** (`users` + `drivers` + `vehicles`) sehingga ketiga tabel berhasil disimpan secara atomik atau melakukan *rollback* otomatis jika salah satu gagal.

---

## 4. Menjalankan Backend & Frontend Secara Terpisah

### Terminal 1 — Jalankan Backend (Port `5000`)

```bash
cd backend
npm run dev
```

Periksa status server dan koneksi MySQL melalui endpoint:
```text
GET http://localhost:5000/api/health
```
Jika koneksi ke `campus_ride` berhasil dan kelima tabel tersedia, endpoint mengembalikan status `200 OK` dengan `"mode": "mysql"` dan `"connected": true`.

### Terminal 2 — Jalankan Frontend (Port `5173`)

```bash
cd frontend
npm run dev
```

Buka browser dan akses aplikasi di:
```text
http://localhost:5173
```

---

## 5. Build Produksi Frontend

Untuk membuild frontend secara independen ke dalam `frontend/dist/`:

```bash
cd frontend
npm run build
```
