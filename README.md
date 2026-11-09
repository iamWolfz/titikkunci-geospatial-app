# 🛠️ TitikKunci - Emergency GIS Motorcycle Service

> **Proyek PjBL Geospatial Digital Database**  
> *Layanan Mekanik Darurat Motor Berbasis Geospasial di Rute Pangkalpinang – Balunijuk (Kampus UBB)*

---

## 📌 Deskripsi Proyek
**TitikKunci** adalah aplikasi web berbasis *Geographic Information System* (GIS) yang dirancang untuk memberikan penanganan darurat bagi pengendara sepeda motor yang mengalami kendala teknis (mogok, ban bocor, kelistrikan mati) di sepanjang rute utama **Pangkalpinang – Balunijuk**.

Aplikasi ini mengintegrasikan pemrosesan data spasial murni (WKT, Algoritma Ray-Casting untuk Geofencing, dan perhitungan jarak Haversine) untuk menentukan penanganan montir terdekat secara transparan.

---

## 🚀 Fitur Utama & Logika GIS
1. **Interactive GIS Map (Leaflet.js & OpenStreetMap):** Penentuan lokasi kerusakan darurat secara real-time melalui pin geospasial.
2. **Geofencing Polygon (Ray-Casting Algorithm):** Deteksi zona batas jangkauan layanan darurat di area Pangkalpinang & kampus UBB.
3. **Haversine Distance & Dynamic Tariff:** Perhitungan jarak presisi antara lokasi pelanggan dengan pos montir terdekat beserta estimasi biaya.
4. **Multi-Role Interface:**
   - **Customer:** Permintaan montir darurat & pemantauan lokasi.
   - **Mechanic Dashboard:** Respon cepat dispatch dan penanganan tiket.
   - **Admin Monitoring:** Pemantauan spasial menyeluruh seluruh titik pos montir dan toko sparepart rekanan.

---

## 💻 Tech Stack
- **Frontend:** React, Vite, Leaflet.js, Lucide Icons, Tailwind CSS
- **Backend:** Node.js (ES Modules), Express.js, MySQL (Laragon)
- **Engine Spasial:** Pure JavaScript Spatial Utilities (WKT Parser, Ray-Casting, Haversine Formula)

---

## 🛠️ Cara Menjalankan Proyek di Lokal

### 1. Prasyarat
- Node.js (v18+)
- Laragon (MySQL Service Aktif)

### 2. Setup Backend
- cd backend
- npm install
- node server.js
*(Server API backend berjalan di http://localhost:3000)*

### 3. Setup Frontend
- cd frontend
- npm install --legacy-peer-deps
- npm run dev
*(Aplikasi web frontend berjalan di http://localhost:5173)*

---
© 2026 TitikKunci GIS Team - All Rights Reserved.