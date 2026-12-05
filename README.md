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
2. **4-Zone Polygon Geofencing (`SRID 4326` & `Ray-Casting Algorithm`):**
   - Validasi batas jangkauan layanan aktif ke dalam **4 Zona Geofence Poligon**:
     - **Zona 1:** Kampus UBB & Balunijuk
     - **Zona 2:** Koridor Utara (Selindung – Gabek)
     - **Zona 3:** Pusat Kota Pangkalpinang
     - **Zona 4:** Semabung – Bukit Intan – Air Itam
   - Sistem otomatis menampilkan peringatan dan mengunci tombol pemesanan apabila koordinat berada di luar 4 zona layanan.
3. **OSRM Road Network Routing & Multi-Stop Calculation:**
   - Perhitungan jarak tempuh riil (`km`) dan estimasi waktu tiba (`mnt`) mengikuti jaringan jalan raya menggunakan **OSRM Routing Engine** (dengan formula **Haversine** sebagai penyaring kandidat posko awal dan *fallback* × 1,28 bila OSRM gagal).
   - Mendukung rute berantai **Multi-Stop** (`Pos Montir → Singgah Toko Sparepart Rekanan → Titik Mogok`) apabila pelanggan membutuhkan pembelian komponen pengganti, maupun rute **Direct** (`Pos Montir → Titik Mogok`) bila memakai stok posko.
4. **Guest-First Customer Flow (Tanpa Login):**
   - Pelanggan darurat tidak diwajibkan login/register. Form `Nama Pelanggan` dan `Nomor WhatsApp Aktif` awalnya kosong; auto-fill hanya dari `localStorage['titikkunci_customer_identity']`.
   - Sesi order aktif tersimpan di `localStorage['titikkunci_shared_orders_v1']` dan disinkronkan lewat `subscribeSharedSync` (termasuk polling ringan saat tab aktif).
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
   - **Portal Mitra Montir & Admin (*Role-Locked* — Tema *Karbon & Aspal*):** `zinc-950` latar, `zinc-900` kartu, `zinc-800` border; font & `metric` sama. Halaman `Login` dan `Register` dikhususkan untuk pendaftaran serta akses operasional **Mechanic Dashboard** dan **Admin Monitoring**; tautan "Masuk Panel Mitra" disembunyikan bila sudah login sebagai `mechanic`/`shop`/`admin`.

---

## 🗄️ Skema Data Spasial & Formula Tarif

### 1. Model Basis Data Spasial (`SRID 4326`)
Seluruh entitas geografis disimpan di MySQL menggunakan standar koordinat **WGS 84 (`SRID 4326`)**:
- **Zona Layanan (`POLYGON`):** Menyimpan batas area poligon 4 zona aktif beserta tarif dasar masing-masing zona (`base_rate`, `rate_per_km`).
- **Pos Montir (`POINT`):** Menyimpan titik koordinat pangkalan montir, nomor WhatsApp, dan status kesiagaan (`SIAGA` / `SIBUK` / `OFFLINE`).
- **Toko Sparepart Rekanan (`POINT`):** Menyimpan titik koordinat toko onderdil, `is_open`, dan `jam_operasional` untuk kalkulasi rute singgah (*multi-stop*) dan validasi toko buka.
- **Tiket Darurat (`POINT`):** Menyimpan koordinat lokasi mogok pelanggan, jenis kendala, rincian jarak/tarif, status penanganan, serta snapshot rute (`route_line` LINESTRING, `route_legs` JSON, `total_km`, `eta_minutes`, `route_revision`, `waypoint_source`, `updated_at`).

**Kolom migrasi (Sprint 2 & 3) pada `pesanan_darurat`:** `customer_name`, `customer_phone`, `issue_type`, `notes`, `total_km`, `eta_minutes`, `route_legs`, `route_revision`, `waypoint_source`, `updated_at`.  
**Kolom migrasi pada `toko_sparepart`:** `is_open`, `jam_operasional`.  
`store_id = NULL` adalah penanda resmi "Gunakan Stok Posko (Langsung ke Lokasi)". `route_line` tetap LINESTRING SRID 4326 dengan urutan koordinat (longitude, latitude).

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
Seluruh komunikasi antara frontend dan backend melalui jalur proxy `/api` pada `backend/server.js`:
- `GET /api/health` — Health check backend.
- `GET /api/map/initial-data` — Mengambil data awal peta: zona, pos montir, dan toko sparepart rekanan.
- `POST /api/emergency/nearest-mechanics` — Mencari pos montir terdekat dari koordinat mogok.
- `POST /api/emergency/check-geofence` — Validasi koordinat terhadap 4 poligon geofence (`SRID 4326`).
- `GET /api/zones` — Mengambil data geometri poligon 4 zona geofence (`SRID 4326`) dan tarif dasarnya.
- `GET /api/mechanics` — Mengambil daftar dan titik koordinat pos montir yang tersedia.
- `GET /api/shops` — Mengambil titik lokasi toko sparepart rekanan untuk opsi rute singgah.
- `POST /api/orders` & `GET /api/orders/:id` — Membuat pesanan darurat baru (*Guest-First*) dan memantau status tiket aktif.
- `GET /api/orders` — Mengambil daftar seluruh pesanan darurat.
- `PATCH /api/orders/:id/status` — Pembaruan progres pengerjaan oleh montir (`PENDING` → `PROSES` → `SELESAI`) atau pembatalan tiket (`BATAL`).
- `PATCH /api/orders/:id/waypoint` — Kendali singgah toko oleh montir/admin (`authenticateJWT` + `requireRole('mechanic', 'admin')`); `store_id = NULL` = stok posko langsung. Server menghitung ulang `route_line`, `route_legs`, `total_km`, `eta_minutes`, `total_cost` dan menaikkan `route_revision`.
- `PATCH /api/stores/:id/status` (alias dokumentasi: `PATCH /api/geospatial/stores/:id/status`) — Ubah status Buka/Tutup toko sparepart oleh admin (`authenticateJWT` + `requireRole('admin')`).
- `PATCH /api/mechanics/:id/status` — Ubah status kesiagaan pos montir.
- `POST /api/auth/login` & `POST /api/auth/register` — Autentikasi dan registrasi khusus mitra bengkel/montir serta admin.
- `GET /api/auth/me` — Profil pengguna terautentikasi.

---

## 📂 Struktur Direktori Proyek
```text
titikkunci-app/
├── backend/
│   ├── server.js                  # Express REST API, OSRM routing, & spatial query handler
│   ├── routes/                    # authRoutes, geospatialRoutes, orderRoutes
│   ├── controllers/               # auth, geospatial, order controllers
│   ├── database/
│   │   └── migrations/            # Migrasi SQL Sprint 2 & 3 (status toko, waypoint & rute)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/
│   │   │   │   └── EmergencyMap.jsx   # Peta Leaflet, 4 poligon geofence, & rute multi-stop OSRM
│   │   │   ├── BrandLogo.jsx          # Logo vektor SVG custom identitas Workshop Telemetry
│   │   │   ├── Layout.jsx             # Wrapper tema Adaptive Hybrid (Daylight vs. Dark)
│   │   │   └── Navbar.jsx             # Navigasi publik pelanggan & tautan portal mitra
│   │   ├── pages/
│   │   │   ├── CustomerEmergency.jsx  # Alur pemesanan darurat Guest-First (Pelanggan)
│   │   │   ├── MechanicDashboard.jsx  # Panel operasional & tiket masuk (Montir)
│   │   │   ├── AdminMonitoring.jsx    # Monitoring spasial posko, toko, & zona (Admin)
│   │   │   ├── Login.jsx              # Portal masuk khusus Mitra Montir & Admin
│   │   │   └── Register.jsx           # Formulir pendaftaran Mitra Bengkel/Montir
│   │   └── services/
│   │       └── api.js                 # Klien HTTP terpusat ke endpoint /api
│   └── vite.config.ts
├── AGENTS.md                      # Aturan teknis & guardrails untuk AI coding agent
└── README.md                      # Dokumentasi proyek & arsitektur sistem
```

---

## 💻 Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, Leaflet.js, Lucide Icons
- **Backend:** Node.js (ES Modules), Express.js
- **Database & Spatial Engine:** MySQL (Laragon, standar koordinat `SRID 4326`, tipe data `POINT` & `POLYGON` / WKT), OSRM Routing API, Ray-Casting Geofencing, Haversine Fallback

---

## 🛠️ Cara Menjalankan Proyek di Lokal

### 1. Prasyarat & Database
- **Node.js** (v18 atau lebih baru)
- **Laragon** (pastikan layanan **MySQL** aktif)
- Buat database baru di MySQL/phpMyAdmin (misalnya `titikkunci_db`).
- Impor skema dasar dari `frontend/public/assets/aistudio/titikkunci_database_882da2ac.sql` (tabel `mekanik`, `pelanggan`, `pesanan_darurat`, `toko_sparepart`, `zona_geofence` dengan `SRID 4326`).
- Jalankan migrasi Sprint 2 & 3 secara berurutan dari folder `backend/database/migrations/`:
  1. `2026_11_25_store_status_and_guest_order.sql` — menambah kolom `is_open`, `jam_operasional` pada `toko_sparepart` serta `customer_name`, `customer_phone`, `issue_type`, `notes` pada `pesanan_darurat`.
  2. `2026_11_25_sprint3_waypoint_and_route.sql` — menambah kolom `total_km`, `eta_minutes`, `route_legs`, `route_revision`, `waypoint_source`, `updated_at` pada `pesanan_darurat`.
  
  Contoh impor via CLI:
  ```bash
  mysql -u root -p titikkunci_db < frontend/public/assets/aistudio/titikkunci_database_882da2ac.sql
  mysql -u root -p titikkunci_db < backend/database/migrations/2026_11_25_store_status_and_guest_order.sql
  mysql -u root -p titikkunci_db < backend/database/migrations/2026_11_25_sprint3_waypoint_and_route.sql
  ```
  *(Simpan file `.sql` di luar folder `frontend/public` demi keamanan pada deployment produksi.)*

### 2. Setup Backend
```bash
cd backend
npm install
# Sesuaikan konfigurasi koneksi MySQL di file .env jika diperlukan
node server.js
```
*(Server API backend berjalan di `http://localhost:3000`)*

### 3. Setup Frontend
```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
```
*(Aplikasi web frontend berjalan di `http://localhost:5173`)*

---
© 2026 TitikKunci GIS Team - All Rights Reserved.