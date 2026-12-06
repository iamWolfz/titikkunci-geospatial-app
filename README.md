# 🛠️ TitikKunci — Emergency GIS Motorcycle Service

> **Proyek PjBL Geospatial Digital Database**  
> *Layanan Mekanik Darurat Motor Berbasis Geospasial & Rute Jaringan Jalan di Wilayah Pangkalpinang – Balunijuk (Kepulauan Bangka Belitung)*

---

## 📌 Deskripsi & Konteks Bisnis
**TitikKunci** adalah platform web berbasis *Geographic Information System* (GIS) untuk menangani kondisi darurat pengendara sepeda motor (ban bocor, aki/kelistrikan mati, rantai/rem bermasalah, mesin mogok, hingga jasa stut/evakuasi) di koridor Pangkalpinang hingga Kampus Universitas Bangka Belitung (UBB), Balunijuk.

Aplikasi ini menerapkan pendekatan **Guest-First** untuk pelanggan darurat agar pemanggilan montir dapat dilakukan dalam hitungan detik tanpa hambatan pembuatan akun, sekaligus menyediakan portal operasional terpisah bagi mitra bengkel/montir dan admin monitoring.

---

## 🚀 Fitur Utama & Arsitektur Spasial
1. **Interactive GIS Map (`Leaflet.js` & `OpenStreetMap`):**
   - Penentuan titik lokasi mogok secara *real-time* melalui GPS perangkat maupun geser pin manual pada peta.
   - Penguncian koordinat peta otomatis saat pesanan darurat sedang berlangsung (order aktif `PENDING`/`PROSES`).
2. **4-Zone Polygon Geofencing (MySQL 8.4 `POLYGON` `SRID 4326` & `Ray-Casting Algorithm`):**
   - Batas layanan disimpan sebagai geometri poligon **native MySQL 8.4** (`POLYGON SRID 4326`) dan dibaca kembali oleh backend untuk mendeteksi zona titik mogok secara otomatis.
   - Validasi batas jangkauan layanan aktif ke dalam **4 Zona Geofence Poligon**:
     - **Zona 1:** Kampus UBB & Balunijuk
     - **Zona 2:** Koridor Utara (Selindung – Gabek)
     - **Zona 3:** Pusat Kota Pangkalpinang
     - **Zona 4:** Semabung – Bukit Intan – Air Itam
   - Sistem otomatis menampilkan peringatan dan mengunci tombol pemesanan apabila koordinat berada di luar 4 zona layanan.
3. **OSRM Road Network Routing & Multi-Stop Calculation:**
   - Perhitungan jarak tempuh riil (`km`) dan estimasi waktu tiba (`mnt`) mengikuti jaringan jalan raya menggunakan **OSRM Routing Engine** (dengan formula **Haversine** sebagai penyaring kandidat posko awal dan *fallback* × 1,28 bila OSRM gagal).
   - Mendukung rute berantai **Multi-Stop** (`Pos Montir → Singgah Toko Sparepart Rekanan → Titik Mogok`) apabila pelanggan membutuhkan pembelian komponen pengganti, maupun rute **Direct** (`Pos Montir → Titik Mogok`) bila memakai stok posko.
   - Setiap rute final disimpan sebagai geometri **`LINESTRING` native `SRID 4326`** (`route_line`) beserta metadata `route_legs` (JSON), `total_km`, `eta_minutes`, dan `route_revision` pada tabel `pesanan_darurat`.
4. **Guest-First Customer Flow (Tanpa Login):**
   - Pelanggan darurat tidak diwajibkan login/register. Form `Nama Pelanggan` dan `Nomor WhatsApp Aktif` awalnya kosong; auto-fill hanya dari `localStorage['titikkunci_customer_identity']`.
   - Sesi order aktif **100% dibaca dari MySQL** (`pesanan_darurat`) melalui `orderAPI`; tidak ada cache `localStorage` order. Order pelanggan disaring berdasarkan nomor WhatsApp di `titikkunci_customer_identity` agar perangkat tidak menampilkan order pelanggan lain, dan polling memakai guard *in-flight* agar tidak terjadi loop sinkronisasi.
5. **Triase WhatsApp 1-Klik Montir:**
   - Setelah pesanan tercatat, aplikasi otomatis membuka WhatsApp montir terpilih dengan pesan terstruktur (nama pelanggan, kendala, singgah toko, estimasi tarif, tautan Google Maps pin lokasi mogok) — pemanggilan montir dalam satu klik.
6. **Kendali Dinamis Singgah Toko Sparepart (Waypoint Control):**
   - Untuk order aktif (`PENDING`/`PROSES`), montir dapat memilih **"Gunakan Stok Posko (Langsung ke Lokasi)"** (`store_id = NULL`) atau satu toko rekanan (`Posko → Toko → Titik Mogok`).
   - Montir hanya boleh memilih toko berstatus buka; toko tutup ditolak `400`. Perubahan menaikkan `route_revision`, menghitung ulang `route_line`, `route_legs`, `total_km`, `eta_minutes`, dan `total_cost`; pelanggan melihat **banner transparansi** di kartu pelacakan. Biaya onderdil tetap dibayar sesuai nota toko dan tidak termasuk tarif jasa/jarak.
7. **Pengelolaan Status Buka/Tutup Toko oleh Admin:**
   - Toko sparepart memiliki `is_open` + `jam_operasional`. Admin dapat mengubah status toko via `PATCH /api/stores/:id/status` (`authenticateJWT` + `requireRole('admin')`); montir otomatis tidak dapat memilih toko tutup.
8. **Model Monetisasi Berlangganan:**
   - **B2B — Mitra Prioritas Pro:** paket langganan untuk mitra bengkel/montir & toko sparepart rekanan (prioritas tampilan/dispatch). Status `partner_plan: 'pro'` / `'reguler'`.
   - **B2C — TitikKunci Pass:** langganan pelanggan yang membebaskan tarif dasar zona (hemat sesuai tarif dasar zona), diterapkan otomatis pada kalkulasi total biaya jasa & jarak.
9. **Arsitektur Peran & Antarmuka *Adaptive Hybrid (Workshop Telemetry)*:**
   - **Pelanggan Darurat (*Guest-First* — Tema *Clean Daylight / Workshop Concrete*):** Antarmuka terang (`#F4F4F0`) berdaya baca tinggi di luar ruangan, kartu putih tepi tajam, aksen `red-600`/`amber-600`/`emerald-600`/`zinc-900`. Font UI `Plus Jakarta Sans`; angka memakai `JetBrains Mono` via utility `metric`. Dilarang tema gelap di halaman pelanggan.
   - **Panel Montir (*Role-Locked per Posko* — Tema *Karbon & Aspal*):** `zinc-950` latar, `zinc-900` kartu, `zinc-800` border. Posko aktif terkunci permanen ke akun montir yang login (`user.id`); tidak ada pemilih/"simulasi pindah posko", dan antrean/riwayat hanya menampilkan pesanan dengan `mechanic_id` milik posko tersebut.
   - **Admin GIS (*Full Monitoring* — Tema *Karbon & Aspal*):** satu-satunya antarmuka yang memantau seluruh posko, toko, zona, dan pesanan lintas posko, termasuk kendali status Buka/Tutup toko.
   - Halaman `Login` dan `Register` dikhususkan untuk pendaftaran serta akses operasional **Mechanic Dashboard** dan **Admin Monitoring**; tautan "Masuk Panel Mitra" disembunyikan bila sudah login sebagai `mechanic`/`shop`/`admin`.
10. **Registrasi Mitra Interaktif (Leaflet + GPS + Nominatim):**
    - Formulir mitra montir/toko memakai peta pemilih lokasi **Leaflet**: klik/geser pin, tombol **"Gunakan Lokasi Terkini"** (GPS browser), lalu alamat terisi otomatis melalui *reverse geocoding* **Nominatim (OpenStreetMap)** dan tetap bisa diedit manual.
    - Koordinat divalidasi berada di Pulau Bangka; pin di luar 4 zona tetap disimpan dengan badge peringatan. Data mitra baru langsung masuk direktori (`mekanik`/`toko_sparepart`) dan tampil di panel Admin GIS.

---

## 🗄️ Skema Data Spasial & Formula Tarif

> **Database final:** `backend/database/titikkunci_db.sql` — dump phpMyAdmin dari **MySQL 8.4.3** yang sudah memuat skema + seed final (termasuk kolom Sprint 2–4) untuk tabel `mekanik`, `pelanggan`, `pesanan_darurat`, `toko_sparepart`, dan `zona_geofence`.

### 1. Model Basis Data Spasial (`SRID 4326`)
Seluruh entitas geografis disimpan di MySQL sebagai **tipe geometri native** (`POINT`, `POLYGON`, `LINESTRING`) dengan standar koordinat **WGS 84 (`SRID 4326`)** — bukan kolom teks WKT:
- **Zona Layanan (`POLYGON`):** Menyimpan batas area poligon 4 zona aktif beserta tarif dasar masing-masing zona (`base_rate`, `rate_per_km`).
- **Pos Montir (`POINT`):** Menyimpan titik koordinat pangkalan montir, nomor WhatsApp, dan status kesiagaan (`SIAGA` / `SIBUK` / `OFFLINE`).
- **Toko Sparepart Rekanan (`POINT`):** Menyimpan titik koordinat toko onderdil, `is_open`, dan `jam_operasional` untuk kalkulasi rute singgah (*multi-stop*) dan validasi toko buka.
- **Tiket Darurat (`POINT`):** Menyimpan koordinat lokasi mogok pelanggan, jenis kendala, rincian jarak/tarif, status penanganan, serta snapshot rute (`route_line` **`LINESTRING`**, `route_legs` JSON, `total_km`, `eta_minutes`, `route_revision`, `waypoint_source`, `updated_at`).

Nilai WKT/GeoJSON selalu memakai urutan **`(longitude, latitude)`**; konversi ke `[lat, lng]` hanya dilakukan saat data diserahkan ke Leaflet. Backend membaca geometri native via `ST_AsGeoJSON`/`ST_AsText` dan menulisnya dengan `ST_GeomFromText(..., 4326)`.

**Kolom migrasi (Sprint 2–4) pada `pesanan_darurat`:** `customer_name`, `customer_phone`, `issue_type`, `notes`, `total_km`, `eta_minutes`, `route_legs`, `route_revision`, `waypoint_source`, `updated_at`, `zone_name`, `pass_active`, `pass_savings`, `base_rate_applied`, `traffic_label`, `is_road_snapped`.  
**Kolom migrasi pada `toko_sparepart`:** `is_open`, `jam_operasional`.  
`store_id = NULL` adalah penanda resmi "Gunakan Stok Posko (Langsung ke Lokasi)". `route_line` tetap LINESTRING SRID 4326 dengan urutan koordinat (longitude, latitude).

**Migrasi inkremental (hanya bila memakai database lama):**
1. `backend/database/migrations/2026_11_25_store_status_and_guest_order.sql` — Sprint 2: status toko & identitas pelanggan guest.
2. `backend/database/migrations/2026_11_25_sprint3_waypoint_and_route.sql` — Sprint 3: waypoint, snapshot rute, dan revisi rute.
3. `backend/database/migrations/2026_12_06_order_pass_and_route_metadata.sql` — Sprint 4: metadata TitikKunci Pass & rute.

> Backend `backend/config/db.js` juga memeriksa dan menambahkan kolom yang hilang secara otomatis saat startup, sehingga database lama tetap kompatibel tanpa mengubah tipe spatial `SRID 4326`.

### 2. Formula Kalkulasi Tarif Transparan
```text
Total Estimasi = Tarif Dasar Zona + (Jarak Rute OSRM × Rp 3.000/km) + Biaya Jasa Kendala
```
- **Tarif Dasar Zona:** Mengikuti zona tempat pin mogok berada (contoh: Zona 1 UBB & Balunijuk = `Rp 10.000`).
- **Tarif Jarak Rute OSRM:** Dihitung berdasarkan jarak jaringan jalan aktual (`Rp 3.000/km`), termasuk tambahan jarak apabila memilih singgah ke toko sparepart.
- **Biaya Jasa Kendala:**
  - Ban Bocor / Kempes: `+Rp 25.000`
  - Kelistrikan / Aki Mati: `+Rp 30.000`
  - Rantai / Rem Rusak: `+Rp 30.000`
  - Mesin Mogok / Busi: `+Rp 40.000`
  - Mogok Parah (Jasa Stut): `+Rp 50.000`
- **Biaya Fisik Sparepart:** Dibayarkan terpisah secara langsung sesuai nota resmi dari toko onderdil rekanan.

---

## 🔌 Kontrak API Utama (`/api`)
Seluruh komunikasi frontend–backend memakai base path `/api` (proxy Vite di `frontend/vite.config.ts` → `backend/server.js`):
- `GET /api/health` — Health check backend.
- `GET /api/map/initial-data` (alias `GET /api/initial-data`) — Mengambil data awal peta: 4 zona geofence, pos montir, dan toko sparepart rekanan.
- `POST /api/emergency/nearest-mechanics` — Mencari pos montir terdekat dari koordinat mogok.
- `POST /api/emergency/check-geofence` — Validasi koordinat terhadap 4 poligon geofence (`SRID 4326`).
- `POST /api/orders` & `GET /api/orders/:id` — Membuat pesanan darurat baru (*Guest-First*) dan memantau status tiket aktif.
- `GET /api/orders` — Mengambil daftar seluruh pesanan darurat (Panel Montir memfiltrasi hanya poskonya sendiri; Admin GIS melihat seluruh posko).
- `PATCH /api/orders/:id/status` — Pembaruan progres pengerjaan oleh montir (`PENDING` → `PROSES` → `SELESAI`) atau pembatalan tiket (`BATAL`).
- `PATCH /api/orders/:id/waypoint` — Kendali singgah toko oleh montir/admin (`authenticateJWT` + `requireRole('mechanic', 'admin')`); `store_id = NULL` = stok posko langsung. Server menghitung ulang `route_line`, `route_legs`, `total_km`, `eta_minutes`, `total_cost` dan menaikkan `route_revision`.
- `PATCH /api/stores/:id/status` (alias dokumentasi: `PATCH /api/geospatial/stores/:id/status`) — Ubah status Buka/Tutup toko sparepart oleh admin (`authenticateJWT` + `requireRole('admin')`).
- `PATCH /api/mechanics/:id/status` — Ubah status kesiagaan pos montir (`authenticateJWT` + `requireRole('mechanic', 'admin')`).
- `POST /api/auth/login` & `POST /api/auth/register` — Autentikasi dan registrasi khusus mitra bengkel/montir serta admin.
- `GET /api/auth/me` — Profil pengguna terautentikasi.

> Endpoint mutasi mitra/admin memerlukan header `Authorization: Bearer <JWT>`. Token diterbitkan saat login nomor terdaftar dan disimpan frontend di `localStorage['titikkunci_token']`.

---

## 📂 Struktur Direktori Proyek
```text
titikkunci-app/
├── backend/
│   ├── server.js                  # Express REST API, OSRM routing, & spatial query handler
│   ├── routes/                    # authRoutes, geospatialRoutes, orderRoutes
│   ├── controllers/               # auth, geospatial, order controllers
│   ├── services/
│   │   └── routingService.js      # Source of truth kalkulasi rute OSRM + tarif
│   ├── config/
│   │   └── db.js                  # Koneksi MySQL, auto-migrasi kolom, fallback in-memory
│   ├── database/
│   │   ├── titikkunci_db.sql      # Dump final MySQL 8.4.3 (skema + seed SRID 4326)
│   │   └── migrations/            # Migrasi Sprint 2, 3, & 4
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   ├── EmergencyMap.jsx      # Peta Leaflet, 4 poligon geofence, & rute multi-stop OSRM
│   │   │   │   └── LocationPickerMap.jsx # Pemilih titik mitra interaktif (Leaflet)
│   │   │   ├── BrandLogo.jsx             # Logo vektor SVG custom identitas Workshop Telemetry
│   │   │   ├── Layout.jsx                # Wrapper tema Adaptive Hybrid (Daylight vs. Dark)
│   │   │   └── Navbar.jsx                # Navigasi publik pelanggan & tautan portal mitra
│   │   ├── context/
│   │   │   ├── AuthContext.jsx           # Sesi JWT mitra/admin (guest-first untuk pelanggan)
│   │   │   └── PartnerDirectoryContext.jsx # Direktori posko, toko, & zona dari backend
│   │   ├── pages/
│   │   │   ├── CustomerEmergency.jsx  # Alur pemesanan darurat Guest-First (Pelanggan)
│   │   │   ├── MechanicDashboard.jsx  # Panel operasional terkunci per posko (Montir)
│   │   │   ├── AdminMonitoring.jsx    # Monitoring seluruh posko, toko, & zona (Admin GIS)
│   │   │   ├── Login.jsx              # Portal masuk khusus Mitra Montir & Admin
│   │   │   └── Register.jsx           # Pendaftaran mitra + peta/GPS/Nominatim
│   │   └── services/
│   │       └── api.js                 # Klien HTTP terpusat ke endpoint /api
│   └── vite.config.ts                 # Proxy dev /api → http://localhost:3000
├── .gitignore                      # node_modules/, .env, dist/, & log tidak ikut commit
├── AGENTS.md                       # Aturan teknis & guardrails untuk AI coding agent
└── README.md                       # Dokumentasi proyek & arsitektur sistem
```

---

## 💻 Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, Leaflet.js, Lucide Icons
- **Backend:** Node.js (ES Modules), Express.js, JWT (`jsonwebtoken`)
- **Database & Spatial Engine:** MySQL 8.4 (Laragon) dengan tipe geometri native `POINT`, `POLYGON`, `LINESTRING` pada `SRID 4326`
- **Layanan Geospasial:** OSRM Routing API, Nominatim Reverse Geocoding (OpenStreetMap), Ray-Casting Geofencing, Haversine Fallback
- **Autentikasi:** Nomor WhatsApp terdaftar + token JWT (mitra/admin); pelanggan *guest-first* tanpa akun

---

## 🔐 Akun Pengujian & Arsitektur Autentikasi

### 1. Akun Admin GIS & Montir Aktif
Gunakan nomor berikut pada halaman **Login** (`?page=login`) agar dosen penguji dapat langsung masuk:

| Peran | Nama / Posko | Nomor WhatsApp | Cara Masuk |
|---|---|---|---|
| **Admin GIS** | Administrator TitikKunci (Disposisi GIS) | `081100001111` | Pilih tab **Admin GIS** → masukkan nomor |
| **Montir** | Budi Santoso (Pos Pangkalpinang) | `081368123456` | Pilih tab **Montir** → masukkan nomor |
| **Montir** | Agus Prasetyo (Pos Selindung Baru) | `082179882211` | Pilih tab **Montir** → masukkan nomor |
| **Montir** | Hendra Wijaya (Pos Merawang/UBB) | `085381229900` | Pilih tab **Montir** → masukkan nomor |

**Catatan akurasi data:**
- Tiga akun montir di atas berasal dari tabel `mekanik` pada dump final `backend/database/titikkunci_db.sql`; status seed-nya `SIAGA`, `SIAGA`, dan `SIBUK` (status dapat berubah saat pengujian).
- Akun **Admin GIS** adalah akun operator bawaan pada `backend/controllers/authController.js` (bukan baris tabel database), sehingga selalu dapat dipakai tanpa registrasi.
- Login demo memakai nomor WhatsApp saja (tanpa password). Nomor montir harus sama persis dengan yang tersimpan di database.

### 2. Arsitektur Autentikasi (*Guest-First* + JWT)
- **Pelanggan (Guest-First):** Tidak wajib membuat akun. Pelanggan cukup mengisi nama dan nomor WhatsApp; identitas perangkat disimpan di `localStorage['titikkunci_customer_identity']`, dan order aktif dibaca dari MySQL lalu disaring berdasarkan nomor tersebut. Pendekatan ini memangkas waktu pemesanan pada kondisi darurat.
- **Mitra & Admin (JWT):** Login memakai nomor WhatsApp terdaftar. Backend memvalidasi nomor (`mekanik` untuk montir, akun operator untuk admin), lalu menerbitkan token **JWT** (`JWT_SECRET`, berlaku 7 hari). Frontend menyimpan token di `localStorage['titikkunci_token']` dan mengirimnya sebagai `Authorization: Bearer <token>` pada endpoint mutasi.
- **Pembagian hak akses 3 peran:**
  1. **Pelanggan:** halaman darurat publik, tanpa login.
  2. **Montir:** `MechanicDashboard` terkunci ke `user.id` montir yang login — tidak ada perpindahan posko, dan antrean/riwayat hanya `mechanic_id` miliknya.
  3. **Admin GIS:** `AdminMonitoring` memantau seluruh posko, toko, zona, dan pesanan, termasuk mengubah status Buka/Tutup toko.
- Route guard di `frontend/src/App.tsx` menolak akses halaman `mechanic`/`admin` bila peran sesi tidak sesuai dan mengalihkan ke halaman Login.

---

## 🛠️ Cara Menjalankan Proyek di Lokal

### 1. Prasyarat
- **Node.js** v18 atau lebih baru
- **Laragon** dengan layanan **MySQL 8.4** aktif (mendukung geometri native `SRID 4326`)
- Browser modern (Chrome/Edge/Firefox) dengan izin lokasi/GPS untuk fitur peta

### 2. Impor Database Final
1. Buat database baru bernama `titikkunci_db` (utf8mb4) melalui phpMyAdmin/Laragon.
2. Impor **dump final** `backend/database/titikkunci_db.sql`. File ini sudah memuat seluruh skema, seed 4 zona geofence, 3 pos montir, 5 toko rekanan, dan kolom Sprint 2–4.

   Via phpMyAdmin: pilih database → tab **Import** → pilih `backend/database/titikkunci_db.sql` → **Go**.

   Via CLI:
   ```bash
   mysql -u root -p titikkunci_db < backend/database/titikkunci_db.sql
   ```
3. *(Opsional — hanya bila memakai database lama)* jalankan migrasi inkremental secara berurutan:
   ```bash
   mysql -u root -p titikkunci_db < backend/database/migrations/2026_11_25_store_status_and_guest_order.sql
   mysql -u root -p titikkunci_db < backend/database/migrations/2026_11_25_sprint3_waypoint_and_route.sql
   mysql -u root -p titikkunci_db < backend/database/migrations/2026_12_06_order_pass_and_route_metadata.sql
   ```
4. Backend juga memeriksa dan menambahkan kolom yang hilang otomatis saat startup, jadi database lama tetap dapat dipakai tanpa mengubah tipe spatial `SRID 4326`.

### 3. Konfigurasi `.env` Backend
Buat file `backend/.env` (tidak ikut ter-commit karena sudah tercantum di `.gitignore`):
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
> `PORT=3000` harus sama dengan target proxy Vite (`frontend/vite.config.ts`) agar endpoint `/api` diteruskan dengan benar.

### 4. Jalankan Backend
```bash
cd backend
npm install
npm run start
```
*(Server API backend berjalan di `http://localhost:3000`; cek `http://localhost:3000/api/health`)*

### 5. Jalankan Frontend
```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
```
*(Aplikasi web frontend berjalan di `http://localhost:5173`)*

### 6. Akses Aplikasi
- **Pelanggan:** buka `http://localhost:5173` — form darurat langsung tampil (guest-first).
- **Mitra/Admin:** buka `http://localhost:5173/?page=login`, pilih tab **Montir** atau **Admin GIS**, lalu masukkan nomor pada tabel akun pengujian di atas.
- **Build produksi (opsional):** `cd frontend && npm run build`.

---
© 2026 TitikKunci GIS Team - All Rights Reserved.