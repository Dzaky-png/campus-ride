# Campus Ride

Platform pemesanan tumpangan mahasiswa berbasis lokasi untuk perjalanan **Pangkalpinang ↔ Universitas Bangka Belitung (UBB), Balunijuk**. Campus Ride mempertemukan mahasiswa yang membutuhkan tumpangan dengan mahasiswa yang bersedia menjadi pengendara, dengan estimasi jarak dan biaya perjalanan.

## Prasyarat

- Node.js 18 atau lebih baru dan npm.
- MySQL 8.0.16 atau lebih baru (mendukung `POINT` dengan SRID 4326 dan fungsi `ST_Distance_Sphere()`).
- Laragon atau server MySQL lokal.
- VS Code atau editor kode lainnya.
- Koneksi internet untuk memuat peta OpenStreetMap dan memperoleh rute melalui OSRM.

## Menyiapkan database

Campus Ride menggunakan database MySQL bernama `campus_ride` yang terdiri dari lima tabel utama:

- `users`: akun penumpang, pengendara, dan admin.
- `drivers`: profil pengendara, lokasi terkini, dan status ketersediaan.
- `vehicles`: informasi kendaraan yang didaftarkan pengendara.
- `bookings`: lokasi penjemputan, tujuan, jarak, tarif, dan status pemesanan.
- `fare_settings`: tarif dasar dan tarif per kilometer.

Pastikan database `campus_ride` beserta kelima tabel tersebut sudah dibuat sesuai skema proyek. Source code backend tidak menjalankan `CREATE TABLE` atau `ALTER TABLE` secara otomatis. Jangan mengimpor ulang skema ke database yang sudah berisi data operasional.

Jika Anda sudah memiliki file SQL skema database, impor file tersebut ke MySQL melalui phpMyAdmin atau MySQL client sebelum menjalankan backend. Pastikan tipe lokasi menggunakan `POINT` dengan SRID 4326 dan nilai enum sesuai skema aplikasi.

## Menjalankan backend

Buka terminal pertama di folder `backend`:

```powershell
cd C:\laragon\www\campus-ride\backend
Copy-Item .env.example .env
npm install
```

Isi konfigurasi pada `backend\.env`:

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

Sesuaikan `DB_USER` dan `DB_PASSWORD` dengan konfigurasi MySQL Laragon Anda. Jika menggunakan MySQL Laragon dengan akun `root` tanpa password, biarkan `DB_PASSWORD` kosong.

Jalankan API:

```powershell
npm run dev
```

API tersedia di `http://localhost:5000`.

Periksa status backend dan koneksi database melalui:

```text
http://localhost:5000/api/health
```

Jika MySQL terhubung dan kelima tabel tersedia, endpoint akan mengembalikan status berhasil, mode `mysql`, dan informasi koneksi database. Jika koneksi gagal, periksa konfigurasi `.env`, status MySQL Laragon, dan keberadaan database.

### Mode simulasi

Backend menyediakan mode simulasi untuk demonstrasi tanpa koneksi MySQL. Mode ini hanya aktif jika `USE_SIMULATION_MODE=true` diatur secara eksplisit pada `backend/.env`.

Untuk menggunakan database MySQL sebenarnya, atur:

```env
USE_SIMULATION_MODE=false
```

Mode simulasi tidak menggunakan data persisten MySQL dan data sementara dapat hilang ketika proses backend dimulai ulang. Jangan gunakan mode simulasi sebagai bukti bahwa database MySQL sudah terhubung.

## Menjalankan frontend

Buka terminal kedua di folder `frontend`:

```powershell
cd C:\laragon\www\campus-ride\frontend
Copy-Item .env.example .env
npm install
```

Pastikan `frontend\.env` berisi alamat API backend:

```env
VITE_API_URL=http://localhost:5000/api
```

Jalankan frontend:

```powershell
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya:

```text
http://localhost:5173
```

Frontend dan backend dijalankan melalui dua terminal terpisah. Konfigurasi Vite meneruskan request `/api` ke backend lokal.

## Fitur

- **Pengunjung:** melihat halaman beranda, informasi Campus Ride, dan peta wilayah operasional.
- **Akun pengguna:** registrasi dan login dengan pilihan peran penumpang (`USER`) atau pengendara (`DRIVER`).
- **Registrasi pengendara:** pengendara melengkapi profil dan mendaftarkan informasi kendaraan sebelum menggunakan fitur pengendara.
- **Pemesanan dua arah:** mendukung perjalanan Pangkalpinang menuju UBB maupun UBB menuju Pangkalpinang.
- **Pemilihan lokasi:** pengguna dapat menentukan titik penjemputan dan tujuan melalui peta serta pilihan landmark yang tersedia.
- **Peta dan rute:** menampilkan peta menggunakan Leaflet dan OpenStreetMap, dengan layanan OSRM untuk memperoleh rute jalan.
- **Pencarian pengendara:** backend mencari pengendara berstatus `AVAILABLE` berdasarkan jarak dari titik penjemputan menggunakan `ST_Distance_Sphere()`.
- **Estimasi biaya:** tarif dihitung menggunakan tarif dasar (`base_fare`) dan tarif per kilometer (`price_per_km`), berdasarkan jarak perjalanan yang digunakan aplikasi.
- **Dashboard penumpang:** melihat informasi pemesanan dan riwayat perjalanan.
- **Dashboard pengendara:** memperbarui lokasi dan status ketersediaan, serta melihat dan merespons permintaan perjalanan.
- **Dashboard admin:** melihat ringkasan dan mengelola informasi operasional yang disediakan aplikasi.
- **Status pemesanan:** `PENDING`, `ACCEPTED`, `COMPLETED`, dan `CANCELLED`.

## Peta dan cakupan wilayah

Wilayah utama Campus Ride mencakup Pangkalpinang dan kawasan Universitas Bangka Belitung (UBB), Balunijuk, Kabupaten Bangka. Perjalanan dapat dibuat dalam kedua arah. Titik penjemputan dan tujuan dipilih oleh pengguna; landmark yang tersedia berfungsi sebagai pilihan lokasi awal dan dapat disesuaikan dengan implementasi pada aplikasi.

Peta menggunakan tile OpenStreetMap melalui Leaflet, sedangkan rute jalan diperoleh melalui OSRM. Keduanya memerlukan koneksi internet. Ketersediaan, kondisi jalan, estimasi jarak, serta alamat hasil pencarian perlu diverifikasi saat digunakan.

## Catatan keamanan dan operasional

- Jangan mengunggah file `.env` ke GitHub.
- Jangan menaruh kredensial database atau `JWT_SECRET` di frontend.
- Gunakan password admin dan akun pengguna yang kuat.
- Pastikan `FRONTEND_URL` pada backend sesuai dengan origin frontend yang diizinkan.
- Untuk penggunaan publik, backend dan MySQL harus ditempatkan pada server yang dapat diakses melalui internet; MySQL lokal Laragon tidak otomatis dapat diakses oleh website yang sudah di-hosting.
- Mode simulasi hanya untuk demonstrasi dan bukan pengganti integrasi database.

## Pemeriksaan dan build

Pemeriksaan TypeScript backend:

```powershell
cd backend
npm run lint
```

Pemeriksaan TypeScript frontend:

```powershell
cd frontend
npm run lint
```

Build frontend untuk produksi:

```powershell
cd frontend
npm run build
```

Hasil build frontend tersedia di `frontend/dist/`.

## Menjalankan proyek secara ringkas

**Terminal 1 — Backend**

```powershell
cd C:\laragon\www\campus-ride\backend
npm install
npm run dev
```

**Terminal 2 — Frontend**

```powershell
cd C:\laragon\www\campus-ride\frontend
npm install
npm run dev
```

Kemudian buka `http://localhost:5173` pada browser.
