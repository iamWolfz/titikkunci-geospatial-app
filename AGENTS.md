# AGENTS.md — TitikKunci GIS Guardrails

## Architecture & Stack
- **Root:** `frontend/` (React, Vite, Tailwind CSS, Leaflet.js, Lucide Icons) & `backend/` (Node.js ES Modules, Express, MySQL `SRID 4326`, OSRM Routing).
- **Theme System (Adaptive Hybrid):**
  - **Customer (`CustomerEmergency.jsx`):** *Clean Daylight* (latar terang `slate-50`, kartu putih, aksen `red-600`, `emerald-600`, `slate-900`). Dilarang memakai tema gelap di halaman pelanggan.
  - **Mechanic & Admin (`MechanicDashboard.jsx`, `AdminMonitoring.jsx`):** *Minimalist Dark* (tema gelap).

## Critical Guardrails (Do Not Break)
1. **Spatial & Routing Engine:** Pertahankan logika 4 poligon geofence (`SRID 4326`), kalkulasi rute jalan OSRM multi-stop (`Pos Montir -> Toko Sparepart -> Titik Mogok`) **dan** rute direct (`Pos Montir -> Titik Mogok`), penguncian peta saat order aktif, dan kontrak endpoint `/api` di `frontend/src/services/api.js`. Semua WKT/GeoJSON memakai urutan `(longitude, latitude)`; konversi ke `[lat, lng]` hanya saat diserahkan ke Leaflet. Backend `backend/services/routingService.js` adalah source of truth untuk hitung ulang rute + tarif (fallback Haversine × 1,28 bila OSRM gagal).
2. **Guest-First Customer Flow:** Pelanggan darurat tidak boleh diwajibkan login/register. Form `Nama Pelanggan` dan `Nomor WhatsApp Aktif` **awalnya kosong**; auto-fill hanya dari `localStorage['titikkunci_customer_identity']`. Jangan memakai identitas akun demo/`AuthContext` sebagai default. Sesi order aktif tersimpan di `localStorage['titikkunci_shared_orders_v1']` dan disinkronkan lewat `subscribeSharedSync` (termasuk polling ringan saat tab aktif).
3. **Mitra-Only Auth:** Halaman `Login.jsx` dan `Register.jsx` khusus untuk Mitra Bengkel/Montir dan Admin. Tautan "Masuk Panel Mitra" disembunyikan di dropdown profil **dan** drawer mobile bila sudah login sebagai `mechanic`/`shop`/`admin`. Endpoint mutasi mitra (contoh `PATCH /api/orders/:id/waypoint`) wajib melewati `authenticateJWT` + `requireRole('mechanic', 'admin')`.
4. **Store Status & Waypoint Control:** Toko sparepart punya `is_open` + `jam_operasional`. Montir hanya boleh memilih toko berstatus buka; toko tutup ditolak 400. Untuk order aktif (`PENDING`/`PROSES`), montir dapat memilih **"Gunakan Stok Posko (Langsung ke Lokasi)"** (`store_id = NULL`) atau satu toko rekanan (`Posko -> Toko -> Titik Mogok`). Perubahan menaikkan `route_revision`, menghitung ulang `route_line`, `route_legs`, `total_km`, `eta_minutes`, dan `total_cost`, lalu pelanggan melihat banner transparansi di kartu pelacakan. Biaya onderdil tetap dibayar sesuai nota toko dan tidak termasuk tarif jasa/jarak.
5. **Surgical Edits Only:** Ubah hanya komponen dan baris kode yang diminta pada prompt. Pertahankan layout responsif mobile-first tanpa horizontal scroll (`overflow-x-hidden`).

## Persistence Notes (Sprint 3)
- Migration: `backend/database/migrations/2026_11_25_sprint3_waypoint_and_route.sql` menambah `total_km`, `eta_minutes`, `route_legs`, `route_revision`, `waypoint_source`, `updated_at` pada `pesanan_darurat` tanpa mengubah tipe spatial `SRID 4326`.
- `frontend/src/services/api.js` memprioritaskan snapshot backend bila `route_revision`-nya lebih baru; snapshot lokal (waypoint_source `local`) hanya menang saat backend offline.
- Jika MySQL tidak tersedia, `backend/config/db.js` memakai in-memory spatial engine dan handler `UPDATE pesanan_darurat SET store_id = ? ...` harus tetap menyimpan `store_id = NULL` dengan aman.