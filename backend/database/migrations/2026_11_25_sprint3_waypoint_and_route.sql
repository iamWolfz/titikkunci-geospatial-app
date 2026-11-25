-- Sprint 3: Kendali waypoint toko oleh Montir + snapshot rute & tarif terbaru
-- Jalankan sekali pada database titikkunci_db (MySQL 8.x, SRID 4326 tetap dipertahankan).

ALTER TABLE `pesanan_darurat`
  ADD COLUMN `total_km` DECIMAL(8,2) NULL DEFAULT NULL AFTER `total_cost`,
  ADD COLUMN `eta_minutes` INT NULL DEFAULT NULL AFTER `total_km`,
  ADD COLUMN `route_legs` JSON NULL AFTER `eta_minutes`,
  ADD COLUMN `route_revision` INT NOT NULL DEFAULT 0 AFTER `route_legs`,
  ADD COLUMN `waypoint_source` VARCHAR(20) NOT NULL DEFAULT 'customer' AFTER `route_revision`,
  ADD COLUMN `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`;

-- Catatan:
-- - `store_id = NULL` adalah penanda resmi "Gunakan Stok Posko (Langsung ke Lokasi)".
-- - `route_line` tetap LINESTRING SRID 4326 dengan urutan koordinat (longitude latitude).
-- - `route_legs` menyimpan bentuk rute (multi-stop / direct) untuk keperluan tampilan peta.
-- - `route_revision` naik setiap montir mengubah waypoint agar pelanggan bisa mendeteksi perubahan.
