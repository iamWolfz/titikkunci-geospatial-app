# 🛠️ TitikKunci — Emergency GIS Motorcycle Service

> **Proyek PjBL Geospatial Digital Database**  
> *Layanan Mekanik Darurat Motor Berbasis Geospasial & Rute Jaringan Jalan di Wilayah Pangkalpinang – Balunijuk (Kepulauan Bangka Belitung)*

---

## 📌 Tentang Proyek

TitikKunci adalah aplikasi web berbasis *Geographic Information System* (GIS) untuk membantu pengendara motor yang mengalami masalah di jalan, mulai dari ban bocor, aki atau kelistrikan mati, rantai/rem bermasalah, mesin mogok, sampai kebutuhan stut/evakuasi. Wilayah layanannya mencakup koridor Pangkalpinang hingga Kampus Universitas Bangka Belitung (UBB) di Balunijuk.

Pelanggan dapat memesan montir tanpa membuat akun (*guest-first*), sementara mitra montir dan admin memiliki panel operasional masing-masing. Data pesanan, pos montir, toko, dan zona layanan disimpan terpusat di MySQL.

---

## 🚀 Fitur Utama

1. **Peta interaktif (Leaflet + OpenStreetMap)**
   - Titik lokasi mogok bisa diambil dari GPS perangkat atau digeser manual pada peta.
   - Peta otomatis terkunci saat ada pesanan aktif (`PENDING`/`PROSES`) agar koordinat tidak berubah di tengah proses.

2. **Geofencing 4 zona (MySQL 8.4, `POLYGON` `SRID 4326`)**
   - Batas layanan disimpan sebagai geometri poligon native MySQL 8.4 dan dibaca langsung oleh backend.
   - Sistem mendeteksi zona titik mogok secara otomatis:
     - **Zona 1:** Kampus UBB & Balunijuk
     - **Zona 2:** Koridor Utara (Selindung – Gabek)
     - **Zona 3:** Pusat Kota Pangkalpinang
     - **Zona 4:** Semabung – Bukit Intan – Air Itam
   - Jika titik berada di luar keempat zona, sistem menampilkan peringatan dan menonaktifkan tombol pemesanan.

3. **Routing OSRM multi-stop dan direct**
   - Jarak tempuh (`km`) dan estimasi waktu tiba (`mnt`) dihitung mengikuti jaringan jalan melalui **OSRM Routing Engine**. Haversine dipakai untuk menyaring kandidat posko terdekat, dengan faktor koreksi × 1,28 bila OSRM gagal merespons.
   - Montir bisa mengambil rute **direct** (`Pos Montir → Titik Mogok`) atau **multi-stop** (`Pos Montir → Toko Sparepart Rekanan → Titik Mogok`) jika perlu membeli komponen.
   - Hasil rute disimpan sebagai `LINESTRING` native `SRID 4326` pada kolom `route_line`, lengkap dengan `route_legs` (JSON), `total_km`, `eta_minutes`, dan `route_revision`.

4. **Pemesanan tanpa akun (guest-first)**
   - Pelanggan tidak perlu login atau registrasi. Form nama dan nomor WhatsApp awalnya kosong dan hanya terisi otomatis dari identitas perangkat yang tersimpan di `localStorage['titikkunci_customer_identity']`.
   - Order aktif sepenuhnya dibaca dari tabel `pesanan_darurat` di MySQL, tanpa cache order di `localStorage`. Daftar pesanan disaring berdasarkan nomor WhatsApp pelanggan, dan polling memakai guard *in-flight* agar tidak terjadi penumpukan permintaan.

5. **Triase WhatsApp satu klik**
   - Setelah pesanan dibuat, montir dapat membuka chat WhatsApp pelanggan dengan pesan yang sudah tersusun: nama, kendala, rencana singgah toko, estimasi tarif, dan tautan lokasi.

6. **Kendali titik singgah toko**
   - Untuk order aktif, montir memilih **"Gunakan Stok Posko (Langsung ke Lokasi)"** (`store_id = NULL`) atau singgah ke satu toko rekanan.
   - Toko yang sedang tutup tidak bisa dipilih. Setiap perubahan menghitung ulang `route_line`, `route_legs`, `total_km`, `eta_minutes`, `total_cost`, dan menaikkan `route_revision`; pelanggan melihat banner transparansi pada kartu pelacakan.
   - Biaya onderdil tetap dibayar langsung ke toko sesuai nota dan tidak termasuk tarif jasa/jarak.

7. **Status buka/tutup toko oleh admin**
   - Toko sparepart memiliki `is_open` dan `jam_operasional`. Admin mengubah statusnya melalui `PATCH /api/stores/:id/status` dengan autentikasi JWT dan peran `admin`.

8. **Skema langganan**
   - **Mitra Prioritas Pro (B2B):** paket untuk bengkel/montir dan toko rekanan agar lebih diprioritaskan pada tampilan dan dispatch. Status disimpan sebagai `partner_plan: 'pro'` atau `'reguler'`.
   - **TitikKunci Pass (B2C):** opsi langganan pelanggan yang membebaskan tarif dasar zona pada perhitungan biaya.

9. **Tiga peran dengan tampilan berbeda**
   - **Pelanggan** memakai tema terang *Clean Daylight* (`#F4F4F0`) agar nyaman dibaca di luar ruangan. Font UI `Plus Jakarta Sans`, sedangkan angka memakai `JetBrains Mono` melalui utility `metric`.
   - **Montir** memakai tema *Karbon & Aspal* (`zinc-950`/`zinc-900`). Posko terkunci pada akun montir yang sedang login (`user.id`); tidak ada perpindahan posko, dan antrean/riwayat hanya menampilkan pesanan milik posko tersebut.
   - **Admin GIS** memakai tema yang sama dan menjadi satu-satunya panel yang dapat memantau seluruh posko, toko, zona, serta pesanan lintas posko.
   - Halaman `Login` dan `Register` khusus untuk mitra dan admin. Tautan "Masuk Panel Mitra" disembunyikan saat sesi `mechanic`, `shop`, atau `admin` sudah aktif.

10. **Registrasi mitra lewat peta**
    - Form mitra memakai peta Leaflet untuk memilih titik lokasi: klik peta, geser pin, atau tekan **"Gunakan Lokasi Terkini"** untuk membaca GPS.
    - Alamat terisi otomatis dari *reverse geocoding* **Nominatim (OpenStreetMap)** dan masih bisa diedit manual.
    - Koordinat divalidasi berada di Pulau Bangka. Titik di luar 4 zona tetap boleh disimpan, tetapi diberi badge peringatan. Data mitra baru langsung masuk direktori dan tampil di panel Admin GIS.

---

## 🗄️ Skema Data Spasial & Formula Tarif

Database final tersedia di `backend/database/titikkunci_db.sql`. File ini merupakan dump phpMyAdmin dari **MySQL 8.4.3** yang sudah berisi skema dan data awal (4 zona, 3 pos montir, dan 5 toko rekanan), sehingga bisa langsung diimpor.

### Tipe geometri dan tabel utama
Seluruh data geografis disimpan sebagai **tipe geometri native MySQL** (`POINT`, `POLYGON`, `LINESTRING`) dengan koordinat **WGS 84 (`SRID 4326`)**:

- **`zona_geofence` (`POLYGON`):** batas 4 zona layanan beserta `base_rate` dan `rate_per_km`.
- **`mekanik` (`POINT`):** titik pos montir, nomor WhatsApp, dan status kesiagaan (`SIAGA`/`SIBUK`/`OFFLINE`).
- **`toko_sparepart` (`POINT`):** lokasi toko, `is_open`, dan `jam_operasional` untuk keperluan rute singgah.
- **`pesanan_darurat` (`POINT`):** lokasi mogok, data pelanggan, kendala, status, tarif, serta snapshot rute (`route_line` bertipe `LINESTRING`, `route_legs` JSON, `total_km`, `eta_minutes`, `route_revision`, `waypoint_source`, `updated_at`).

Nilai WKT/GeoJSON selalu memakai urutan **`(longitude, latitude)`**. Konversi ke `[lat, lng]` hanya dilakukan saat data dikirim ke Leaflet. Backend membaca geometri dengan `ST_AsGeoJSON`/`ST_AsText` dan menulisnya melalui `ST_GeomFromText(..., 4326)`.

### Kolom tambahan dan migrasi
Selain skema dasar, `pesanan_darurat` memiliki kolom `customer_name`, `customer_phone`, `issue_type`, `notes`, `total_km`, `eta_minutes`, `route_legs`, `route_revision`, `waypoint_source`, `updated_at`, `zone_name`, `pass_active`, `pass_savings`, `base_rate_applied`, `traffic_label`, dan `is_road_snapped`. Tabel `toko_sparepart` memiliki `is_open` dan `jam_operasional`.

`store_id = NULL` menandakan montir memakai stok posko dan langsung menuju lokasi. `route_line` tetap berupa `LINESTRING` `SRID 4326` dengan urutan koordinat (longitude, latitude).

Untuk database yang dibuat dari versi lama, migrasi dapat dijalankan berurutan:

1. `backend/database/migrations/2026_11_25_store_status_and_guest_order.sql` — menambahkan status toko dan identitas pelanggan tamu.
2. `backend/database/migrations/2026_11_25_sprint3_waypoint_and_route.sql` — menambahkan data waypoint, snapshot rute, dan revisi rute.
3. `backend/database/migrations/2026_12_06_order_pass_and_route_metadata.sql` — menambahkan metadata TitikKunci Pass dan rute.

Backend juga memeriksa kolom yang belum ada saat startup (`backend/config/db.js`) dan menambahkannya otomatis, sehingga database lama tetap bisa dipakai tanpa mengubah tipe spatial `SRID 4326`.

### Formula tarif
```text
Total Estimasi = Tarif Dasar Zona + (Jarak Rute OSRM × Rp 3.000/km) + Biaya Jasa Kendala
```

- **Tarif dasar zona** mengikuti zona tempat titik mogok berada (contoh: Zona 1 UBB & Balunijuk = `Rp 10.000`).
- **Tarif jarak** dihitung dari jarak jaringan jalan OSRM (`Rp 3.000/km`), termasuk tambahan jarak jika montir singgah ke toko.
- **Biaya jasa kendala:**
  - Ban bocor/kempes: `+Rp 25.000`
  - Kelistrikan/aki mati: `+Rp 30.000`
  - Rantai/rem rusak: `+Rp 30.000`
  - Mesin mogok/busi: `+Rp 40.000`
  - Mogok parah (jasa stut): `+Rp 50.000`
- **Biaya sparepart** dibayar terpisah sesuai nota resmi dari toko rekanan.

---

## 🔌 Kontrak API Utama (`/api`)

Frontend mengakses backend melalui base path `/api`, yang diteruskan oleh proxy Vite (`frontend/vite.config.ts`) ke `backend/server.js`.

- `GET /api/health` — cek status backend.
- `GET /api/map/initial-data` (alias `GET /api/initial-data`) — data awal peta: zona, pos montir, dan toko.
- `POST /api/emergency/nearest-mechanics` — mencari pos montir terdekat dari titik mogok.
- `POST /api/emergency/check-geofence` — memeriksa koordinat terhadap 4 poligon geofence (`SRID 4326`).
- `POST /api/orders` dan `GET /api/orders/:id` — membuat pesanan darurat baru dan memantau status tiket.
- `GET /api/orders` — daftar seluruh pesanan. Panel montir menyaring hanya poskonya sendiri, sedangkan Admin GIS melihat semua posko.
- `PATCH /api/orders/:id/status` — memperbarui progres pesanan (`PENDING` → `PROSES` → `SELESAI`) atau membatalkannya (`BATAL`).
- `PATCH /api/orders/:id/waypoint` — mengubah titik singgah toko oleh montir/admin (`authenticateJWT` + `requireRole('mechanic', 'admin')`). `store_id = NULL` berarti memakai stok posko. Server menghitung ulang `route_line`, `route_legs`, `total_km`, `eta_minutes`, `total_cost`, dan menaikkan `route_revision`.
- `PATCH /api/stores/:id/status` (alias `PATCH /api/geospatial/stores/:id/status`) — mengubah status buka/tutup toko oleh admin (`authenticateJWT` + `requireRole('admin')`).
- `PATCH /api/mechanics/:id/status` — mengubah status kesiagaan pos montir (`authenticateJWT` + `requireRole('mechanic', 'admin')`).
- `POST /api/auth/login` dan `POST /api/auth/register` — login dan registrasi mitra/admin.
- `GET /api/auth/me` — profil pengguna yang sedang login.

Endpoint mutasi mitra/admin memerlukan header `Authorization: Bearer <JWT>`. Token diterbitkan saat login nomor terdaftar dan disimpan frontend di `localStorage['titikkunci_token']`.

---

## 📂 Struktur Direktori Proyek

```text
titikkunci-app/
├── backend/
│   ├── server.js                  # Express REST API, routing OSRM, & query spasial
│   ├── routes/                    # authRoutes, geospatialRoutes, orderRoutes
│   ├── controllers/               # auth, geospatial, order controllers
│   ├── services/
│   │   └── routingService.js      # Kalkulasi rute OSRM + tarif
│   ├── config/
│   │   └── db.js                  # Koneksi MySQL, auto-migrasi kolom, fallback in-memory
│   ├── database/
│   │   ├── titikkunci_db.sql      # Dump final MySQL 8.4.3 (skema + data awal SRID 4326)
│   │   └── migrations/            # Migrasi skema tambahan
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   ├── EmergencyMap.jsx      # Peta Leaflet, 4 poligon geofence, & rute OSRM
│   │   │   │   └── LocationPickerMap.jsx # Pemilih titik mitra interaktif
│   │   │   ├── BrandLogo.jsx             # Logo vektor SVG
│   │   │   ├── Layout.jsx                # Wrapper tema terang/gelap
│   │   │   └── Navbar.jsx                # Navigasi publik & tautan portal mitra
│   │   ├── context/
│   │   │   ├── AuthContext.jsx           # Sesi JWT mitra/admin
│   │   │   └── PartnerDirectoryContext.jsx # Direktori posko, toko, & zona
│   │   ├── pages/
│   │   │   ├── CustomerEmergency.jsx  # Alur pemesanan darurat pelanggan
│   │   │   ├── MechanicDashboard.jsx  # Panel montir terkunci per posko
│   │   │   ├── AdminMonitoring.jsx    # Monitoring seluruh posko, toko, & zona
│   │   │   ├── Login.jsx              # Login mitra montir & admin
│   │   │   └── Register.jsx           # Registrasi mitra + peta/GPS/Nominatim
│   │   └── services/
│   │       └── api.js                 # Klien HTTP terpusat ke endpoint /api
│   └── vite.config.ts                 # Proxy dev /api → http://localhost:3000
├── .gitignore                      # node_modules/, .env, dist/, & log tidak ikut commit
└── README.md                       # Dokumentasi proyek & arsitektur sistem
```

---

## 💻 Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Leaflet.js, Lucide Icons
- **Backend:** Node.js (ES Modules), Express.js, JWT (`jsonwebtoken`)
- **Database & Spatial Engine:** MySQL 8.4 (Laragon) dengan tipe native `POINT`, `POLYGON`, `LINESTRING` pada `SRID 4326`
- **Layanan Geospasial:** OSRM Routing API, Nominatim Reverse Geocoding (OpenStreetMap), Ray-Casting Geofencing, Haversine Fallback
- **Autentikasi:** nomor WhatsApp terdaftar + token JWT untuk mitra/admin, sedangkan pelanggan memakai alur *guest-first*

---

## 🔐 Akun Pengujian & Autentikasi

### Akun Admin GIS dan Montir

Gunakan nomor berikut pada halaman **Login** (`?page=login`) untuk mencoba aplikasi:

| Peran | Nama / Posko | Nomor WhatsApp | Cara Masuk |
|---|---|---|---|
| Admin GIS | Administrator TitikKunci (Disposisi GIS) | `081100001111` | Pilih tab **Admin GIS**, lalu masukkan nomor |
| Montir | Budi Santoso (Pos Pangkalpinang) | `081368123456` | Pilih tab **Montir**, lalu masukkan nomor |
| Montir | Agus Prasetyo (Pos Selindung Baru) | `082179882211` | Pilih tab **Montir**, lalu masukkan nomor |
| Montir | Hendra Wijaya (Pos Merawang/UBB) | `085381229900` | Pilih tab **Montir**, lalu masukkan nomor |

Catatan:

- Tiga akun montir berasal dari tabel `mekanik` pada `backend/database/titikkunci_db.sql`. Status awalnya `SIAGA`, `SIAGA`, dan `SIBUK`, tetapi bisa berubah selama pengujian.
- Akun Admin GIS adalah akun operator bawaan di `backend/controllers/authController.js` (bukan baris tabel database), jadi selalu bisa dipakai tanpa registrasi.
- Login demo hanya memakai nomor WhatsApp tanpa password. Nomor montir harus sama persis dengan data di database.

### Alur autentikasi

- **Pelanggan (guest-first):** tidak perlu akun. Nama dan nomor WhatsApp diisi saat memesan, lalu identitas perangkat disimpan di `localStorage['titikkunci_customer_identity']`. Order aktif dibaca dari MySQL dan disaring berdasarkan nomor tersebut.
- **Mitra dan admin (JWT):** login memakai nomor WhatsApp terdaftar. Backend memvalidasi nomor montir pada tabel `mekanik` atau akun operator admin, lalu menerbitkan token JWT (`JWT_SECRET`, berlaku 7 hari). Token disimpan di `localStorage['titikkunci_token']` dan dikirim sebagai `Authorization: Bearer <token>` pada endpoint mutasi.
- **Hak akses:** pelanggan memakai halaman darurat publik; montir terkunci pada poskonya sendiri; Admin GIS memantau seluruh posko, toko, zona, dan pesanan.
- Route guard di `frontend/src/App.tsx` mengalihkan pengguna ke halaman Login jika peran sesi tidak sesuai.

---

## 🛠️ Cara Menjalankan Proyek di Lokal

### 1. Prasyarat

- Node.js v18 atau lebih baru
- Laragon dengan layanan MySQL 8.4 aktif (mendukung geometri native `SRID 4326`)
- Browser modern dengan izin lokasi/GPS untuk fitur peta

### 2. Impor Database Final

1. Buat database baru bernama `titikkunci_db` dengan charset `utf8mb4` melalui phpMyAdmin atau Laragon.

2. Impor dump final `backend/database/titikkunci_db.sql`. File ini sudah berisi seluruh skema, 4 zona geofence, 3 pos montir, 5 toko rekanan, dan seluruh kolom yang dipakai aplikasi.

   Melalui phpMyAdmin: pilih database → tab **Import** → pilih `backend/database/titikkunci_db.sql` → **Go**.

   Melalui CLI:

   ```bash
   mysql -u root -p titikkunci_db < backend/database/titikkunci_db.sql
   ```

3. Jika memakai database lama, jalankan migrasi berikut secara berurutan:

   ```bash
   mysql -u root -p titikkunci_db < backend/database/migrations/2026_11_25_store_status_and_guest_order.sql
   mysql -u root -p titikkunci_db < backend/database/migrations/2026_11_25_sprint3_waypoint_and_route.sql
   mysql -u root -p titikkunci_db < backend/database/migrations/2026_12_06_order_pass_and_route_metadata.sql
   ```

4. Backend juga menambahkan kolom yang hilang secara otomatis saat startup, jadi database lama tetap bisa digunakan tanpa mengubah tipe spatial `SRID 4326`.

### 3. Konfigurasi `.env` Backend

Buat file `backend/.env` (tidak ikut ter-commit karena sudah ada di `.gitignore`):

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=titikkunci_db
JWT_SECRET=ganti_dengan_secret_anda
JWT_EXPIRES_IN=7d
APP_URL=http://localhost:3000
```

> `PORT=3000` harus sama dengan target proxy Vite di `frontend/vite.config.ts` agar endpoint `/api` diteruskan dengan benar.

### 4. Jalankan Backend

```bash
cd backend
npm install
npm run start
```

Server API berjalan di `http://localhost:3000`. Cek `http://localhost:3000/api/health` untuk memastikan backend aktif.

### 5. Jalankan Frontend

```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
```

Aplikasi web berjalan di `http://localhost:5173`.

### 6. Akses Aplikasi

- **Pelanggan:** buka `http://localhost:5173`; form darurat langsung tampil.
- **Mitra/Admin:** buka `http://localhost:5173/?page=login`, pilih tab **Montir** atau **Admin GIS**, lalu masukkan nomor dari tabel akun pengujian.
- **Build produksi (opsional):** `cd frontend && npm run build`.

---

© 2026 TitikKunci GIS Team - All Rights Reserved.
