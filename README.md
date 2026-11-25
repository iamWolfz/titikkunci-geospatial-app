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
   - Penguncian koordinat peta otomatis saat pesanan darurat sedang berlangsung.
2. **4-Zone Polygon Geofencing (`SRID 4326` & `Ray-Casting Algorithm`):**
   - Validasi batas jangkauan layanan aktif ke dalam **4 Zona Geofence Poligon**:
     - **Zona 1:** Kampus UBB & Balunijuk
     - **Zona 2:** Koridor Utara (Selindung – Gabek)
     - **Zona 3:** Pusat Kota Pangkalpinang
     - **Zona 4:** Semabung – Bukit Intan – Air Itam
   - Sistem otomatis menampilkan peringatan dan mengunci tombol pemesanan apabila koordinat berada di luar 4 zona layanan.
3. **OSRM Road Network Routing & Multi-Stop Calculation:**
   - Perhitungan jarak tempuh riil (`km`) dan estimasi waktu tiba (`mnt`) mengikuti jaringan jalan raya menggunakan **OSRM Routing Engine** (dengan formula **Haversine** sebagai penyaring kandidat posko awal dan *fallback*).
   - Mendukung rute berantai **Multi-Stop** (`Pos Montir → Singgah Toko Sparepart Rekanan → Titik Mogok`) apabila pelanggan membutuhkan pembelian komponen pengganti.
4. **Arsitektur Peran & Antarmuka *Adaptive Hybrid*:**
   - **Pelanggan Darurat (*Guest-First* — Tema *Clean Daylight*):** Antarmuka terang berdaya baca tinggi di luar ruangan. Pelanggan cukup memasukkan Nama dan nomor WhatsApp aktif tanpa perlu login; status pesanan aktif tersimpan di `localStorage` perangkat dan terhubung langsung ke WhatsApp montir.
   - **Portal Mitra Montir & Admin (*Role-Locked* — Tema *Minimalist Dark*):** Halaman `Login` dan `Register` dikhususkan untuk pendaftaran serta akses operasional **Mechanic Dashboard** dan **Admin Monitoring**.

---

## 🗄️ Skema Data Spasial & Formula Tarif

### 1. Model Basis Data Spasial (`SRID 4326`)
Seluruh entitas geografis disimpan di MySQL menggunakan standar koordinat **WGS 84 (`SRID 4326`)**:
- **Zona Layanan (`POLYGON`):** Menyimpan batas area poligon 4 zona aktif beserta tarif dasar masing-masing zona.
- **Pos Montir (`POINT`):** Menyimpan titik koordinat pangkalan montir, nomor WhatsApp, dan status kesiagaan (`siaga` / `sibuk`).
- **Toko Sparepart Rekanan (`POINT`):** Menyimpan titik koordinat toko onderdil untuk kalkulasi rute singgah (*multi-stop*).
- **Tiket Darurat (`POINT`):** Menyimpan koordinat lokasi mogok pelanggan, jenis kendala, rincian jarak/tarif, dan status penanganan.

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
- `GET /api/zones` — Mengambil data geometri poligon 4 zona geofence (`SRID 4326`) dan tarif dasarnya.
- `GET /api/mechanics` — Mengambil daftar dan titik koordinat pos montir yang tersedia.
- `GET /api/shops` — Mengambil titik lokasi toko sparepart rekanan untuk opsi rute singgah.
- `POST /api/orders` & `GET /api/orders/:id` — Membuat pesanan darurat baru (*Guest-First*) dan memantau status tiket aktif.
- `PATCH /api/orders/:id/status` — Pembaruan progres pengerjaan oleh montir (`Menunggu Konfirmasi` → `Montir Menuju Lokasi` → `Selesai`) atau pembatalan tiket.
- `POST /api/auth/login` & `POST /api/auth/register` — Autentikasi dan registrasi khusus mitra bengkel/montir serta admin.

---

## 📂 Struktur Direktori Proyek
```text
titikkunci-app/
├── backend/
│   ├── server.js                  # Express REST API, OSRM routing, & spatial query handler
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── EmergencyMap.jsx       # Peta Leaflet, 4 poligon geofence, & rute multi-stop OSRM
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
- Buat database baru di MySQL/phpMyAdmin (misalnya `titikkunci_db`), lalu impor file skema `.sql` proyek *(simpan file `.sql` di luar folder `frontend/public` demi keamanan)*.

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