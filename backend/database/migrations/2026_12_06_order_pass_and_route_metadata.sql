-- Sprint 4: Snapshot metadata Pass & rute pada pesanan_darurat.
-- Jalankan pada database titikkunci_db (MySQL 8.x). Tipe spatial SRID 4326
-- dan urutan WKT (longitude latitude) tidak berubah.
--
-- Catatan: server juga memeriksa dan menambahkan kolom yang hilang secara
-- otomatis saat startup (lihat backend/config/db.js), termasuk kolom Sprint 3.
-- File ini disediakan untuk migrasi manual/CI.

ALTER TABLE `pesanan_darurat`
  ADD COLUMN `zone_name` VARCHAR(100) NULL DEFAULT NULL,
  ADD COLUMN `pass_active` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN `pass_savings` DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN `base_rate_applied` DECIMAL(10,2) NULL DEFAULT NULL,
  ADD COLUMN `traffic_label` VARCHAR(50) NULL DEFAULT NULL,
  ADD COLUMN `is_road_snapped` TINYINT(1) NOT NULL DEFAULT 0;
