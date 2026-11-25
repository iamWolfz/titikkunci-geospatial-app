# AGENTS.md — TitikKunci GIS Guardrails

## Architecture & Stack
- **Root:** `frontend/` (React, Vite, Tailwind CSS, Leaflet.js, Lucide Icons) & `backend/` (Node.js ES Modules, Express, MySQL `SRID 4326`, OSRM Routing).
- **Theme System (Adaptive Hybrid):**
  - **Customer (`CustomerEmergency.jsx`):** *Clean Daylight* (latar terang `slate-50`, kartu putih, aksen `red-600`, `emerald-600`, `slate-900`). Dilarang memakai tema gelap di halaman pelanggan.
  - **Mechanic & Admin (`MechanicDashboard.jsx`, `AdminMonitoring.jsx`):** *Minimalist Dark* (tema gelap).

## Critical Guardrails (Do Not Break)
1. **Spatial & Routing Engine:** Pertahankan logika 4 poligon geofence (`SRID 4326`), kalkulasi rute jalan OSRM multi-stop (`Pos Montir -> Toko Sparepart -> Titik Mogok`), penguncian peta saat order aktif, dan kontrak endpoint `/api` di `frontend/src/services/api.js`.
2. **Guest-First Customer Flow:** Pelanggan darurat tidak boleh diwajibkan login/register. Pemesanan cukup memakai input Nama & Nomor WhatsApp aktif, dengan sesi order aktif tersimpan di `localStorage`.
3. **Mitra-Only Auth:** Halaman `Login.jsx` dan `Register.jsx` khusus untuk Mitra Bengkel/Montir dan Admin.
4. **Surgical Edits Only:** Ubah hanya komponen dan baris kode yang diminta pada prompt. Pertahankan layout responsif mobile-first tanpa horizontal scroll (`overflow-x-hidden`).