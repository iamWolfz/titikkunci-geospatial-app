-- Sprint 2: Status toko rekanan & snapshot identitas pelanggan guest
-- Jalankan pada database titikkunci_db (MySQL 8.x, SRID 4326 tetap dipertahankan)

ALTER TABLE `toko_sparepart`
  ADD COLUMN `is_open` TINYINT(1) NOT NULL DEFAULT 1 AFTER `address`,
  ADD COLUMN `jam_operasional` VARCHAR(40) NOT NULL DEFAULT '08:00 - 20:00 WIB' AFTER `is_open`;

ALTER TABLE `pesanan_darurat`
  ADD COLUMN `customer_name` VARCHAR(100) NOT NULL DEFAULT 'Pelanggan TitikKunci' AFTER `user_id`,
  ADD COLUMN `customer_phone` VARCHAR(20) NOT NULL DEFAULT '' AFTER `customer_name`,
  ADD COLUMN `issue_type` VARCHAR(100) NOT NULL DEFAULT 'Lainnya' AFTER `total_cost`,
  ADD COLUMN `notes` TEXT NULL AFTER `issue_type`;
