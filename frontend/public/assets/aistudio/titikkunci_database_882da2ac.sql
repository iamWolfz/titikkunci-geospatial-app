-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Oct 28, 2026 at 02:04 AM
-- Server version: 8.4.3
-- PHP Version: 8.3.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+07:00";

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `titikkunci_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `mekanik`
--

CREATE TABLE `mekanik` (
  `mechanic_id` int NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `phone_number` varchar(15) NOT NULL,
  `status_active` enum('SIAGA','SIBUK','OFFLINE') NOT NULL DEFAULT 'SIAGA',
  `current_location` point NOT NULL SRID 4326,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `mekanik`
--

INSERT INTO `mekanik` (`mechanic_id`, `full_name`, `phone_number`, `status_active`, `current_location`) VALUES
(1, 'Budi Santoso (Pos Pangkalpinang)', '081368123456', 'SIAGA', ST_GeomFromText('POINT(-2.128712 106.113045)', 4326)),
(2, 'Agus Prasetyo (Pos Selindung Baru)', '082179882211', 'SIAGA', ST_GeomFromText('POINT(-2.098150 106.112400)', 4326)),
(3, 'Hendra Wijaya (Pos Merawang/UBB)', '085381229900', 'SIBUK', ST_GeomFromText('POINT(-2.082500 106.102100)', 4326));

-- --------------------------------------------------------

--
-- Table structure for table `pelanggan`
--

CREATE TABLE `pelanggan` (
  `user_id` int NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `phone_number` varchar(15) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `pelanggan`
--

INSERT INTO `pelanggan` (`user_id`, `full_name`, `phone_number`, `created_at`) VALUES
(1, 'Rizky Pratama', '081271829301', '2026-10-28 01:44:54'),
(2, 'Nabila Putri', '085267123489', '2026-10-28 01:44:54'),
(3, 'Fajar Ramadhan', '081928374650', '2026-10-28 01:44:54');

-- --------------------------------------------------------

--
-- Table structure for table `pesanan_darurat`
--

CREATE TABLE `pesanan_darurat` (
  `order_id` int NOT NULL,
  `user_id` int NOT NULL,
  `customer_name` varchar(100) NOT NULL DEFAULT 'Pelanggan TitikKunci',
  `customer_phone` varchar(20) NOT NULL DEFAULT '',
  `mechanic_id` int NOT NULL,
  `store_id` int DEFAULT NULL,
  `incident_location` point NOT NULL SRID 4326,
  `route_line` linestring DEFAULT NULL SRID 4326,
  `total_cost` decimal(10,2) NOT NULL DEFAULT '0.00',
  `issue_type` varchar(100) NOT NULL DEFAULT 'Lainnya',
  `notes` text NULL,
  `order_status` enum('PENDING','PROSES','SELESAI','BATAL') NOT NULL DEFAULT 'PENDING',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `pesanan_darurat`
--

INSERT INTO `pesanan_darurat` (`order_id`, `user_id`, `customer_name`, `customer_phone`, `mechanic_id`, `store_id`, `incident_location`, `route_line`, `total_cost`, `issue_type`, `notes`, `order_status`, `created_at`) VALUES
(1, 1, 'Rizky Pratama', '081271829301', 2, 1, ST_GeomFromText('POINT(-2.091200 106.109800)', 4326), ST_GeomFromText('LINESTRING(-2.098150 106.112400, -2.095200 106.111800, -2.091200 106.109800)', 4326), 18500.00, 'Ban Bocor', 'Ban belakang bocor di dekat kampus', 'SELESAI', '2026-10-28 01:46:25'),
(2, 2, 'Fajar Ramadhan', '081928374650', 1, NULL, ST_GeomFromText('POINT(-2.115000 106.111000)', 4326), ST_GeomFromText('LINESTRING(-2.128712 106.113045, -2.115000 106.111000)', 4326), 15000.00, 'Kelistrikan/Aki', 'Aki tekor', 'PROSES', '2026-10-28 01:46:25');

-- --------------------------------------------------------

--
-- Table structure for table `toko_sparepart`
--

CREATE TABLE `toko_sparepart` (
  `store_id` int NOT NULL,
  `store_name` varchar(100) NOT NULL,
  `address` text NOT NULL,
  `is_open` tinyint(1) NOT NULL DEFAULT '1',
  `jam_operasional` varchar(40) NOT NULL DEFAULT '08:00 - 20:00 WIB',
  `location` point NOT NULL SRID 4326
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `toko_sparepart`
--

INSERT INTO `toko_sparepart` (`store_id`, `store_name`, `address`, `is_open`, `jam_operasional`, `location`) VALUES
(1, 'Toko Sparepart Motor Selindung', 'Jl. Raya Sungailiat - Pangkalpinang, Selindung Baru', 1, '08:00 - 20:00 WIB', ST_GeomFromText('POINT(-2.095200 106.111800)', 4326)),
(2, 'Bengkel & Sparepart Central Motor', 'Jl. Ahmad Yani, Pangkalpinang', 1, '08:00 - 20:00 WIB', ST_GeomFromText('POINT(-2.122000 106.108500)', 4326)),
(3, 'Toko Aki & Busi Balunijuk', 'Jl. Raya Balunijuk, Kec. Merawang', 1, '08:00 - 20:00 WIB', ST_GeomFromText('POINT(-2.085100 106.099500)', 4326)),
(4, 'Cahaya Jaya Motor Semabung', 'Jl. Depati Hamzah No.3A, Semabung Baru', 1, '08:00 - 20:00 WIB', ST_GeomFromText('POINT(-2.138500 106.128000)', 4326));

-- --------------------------------------------------------

--
-- Table structure for table `zona_geofence`
--

CREATE TABLE `zona_geofence` (
  `zone_id` int NOT NULL,
  `zone_name` varchar(100) NOT NULL,
  `base_rate` decimal(10,2) NOT NULL DEFAULT '10000.00',
  `rate_per_km` decimal(10,2) NOT NULL DEFAULT '3000.00',
  `boundary` polygon NOT NULL SRID 4326,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `zona_geofence`
--

INSERT INTO `zona_geofence` (`zone_id`, `zone_name`, `base_rate`, `rate_per_km`, `boundary`, `created_at`) VALUES
(1, 'Zona 1 - Kampus UBB & Balunijuk', 10000.00, 3000.00, ST_GeomFromText('POLYGON((106.085577 -2.077484, 106.088333 -2.060903, 106.081812 -2.050791, 106.075067 -2.049442, 106.054155 -2.033712, 106.054604 -2.054611, 106.032118 -2.066072, 106.027396 -2.076633, 106.041933 -2.085708, 106.085577 -2.077484))', 4326), '2026-10-28 01:46:25'),
(2, 'Zona 2 - Koridor Utara (Selindung - Gabek)', 13000.00, 3200.00, ST_GeomFromText('POLYGON((106.131487 -2.056544, 106.159203 -2.084583, 106.172900 -2.111500, 106.122500 -2.111500, 106.040814 -2.111500, 106.042183 -2.079454, 106.059975 -2.067828, 106.074346 -2.076719, 106.089401 -2.077745, 106.103430 -2.082190, 106.131830 -2.056202, 106.131487 -2.056544))', 4326), '2026-10-28 01:46:25'),
(3, 'Zona 3 - Pusat Kota (Tamansari - Rangkui - Gerunggang)', 15000.00, 3500.00, ST_GeomFromText('POLYGON((106.040814 -2.111500, 106.122500 -2.111500, 106.122500 -2.155200, 106.095902 -2.150234, 106.085980 -2.133137, 106.040814 -2.113648, 106.040814 -2.111500))', 4326), '2026-10-28 01:46:25'),
(4, 'Zona 4 - Koridor Timur & Selatan (Semabung - Bukit Intan - Air Itam)', 17000.00, 3800.00, ST_GeomFromText('POLYGON((106.122500 -2.111500, 106.172900 -2.111500, 106.183154 -2.131428, 106.179048 -2.151943, 106.155097 -2.161175, 106.122500 -2.155200, 106.122500 -2.111500))', 4326), '2026-10-28 01:46:25');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `mekanik`
--
ALTER TABLE `mekanik`
  ADD PRIMARY KEY (`mechanic_id`),
  ADD UNIQUE KEY `phone_number` (`phone_number`),
  ADD SPATIAL KEY `current_location` (`current_location`);

--
-- Indexes for table `pelanggan`
--
ALTER TABLE `pelanggan`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `phone_number` (`phone_number`);

--
-- Indexes for table `pesanan_darurat`
--
ALTER TABLE `pesanan_darurat`
  ADD PRIMARY KEY (`order_id`),
  ADD SPATIAL KEY `incident_location` (`incident_location`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `mechanic_id` (`mechanic_id`),
  ADD KEY `store_id` (`store_id`);

--
-- Indexes for table `toko_sparepart`
--
ALTER TABLE `toko_sparepart`
  ADD PRIMARY KEY (`store_id`),
  ADD SPATIAL KEY `location` (`location`);

--
-- Indexes for table `zona_geofence`
--
ALTER TABLE `zona_geofence`
  ADD PRIMARY KEY (`zone_id`),
  ADD SPATIAL KEY `boundary` (`boundary`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `mekanik`
--
ALTER TABLE `mekanik`
  MODIFY `mechanic_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `pelanggan`
--
ALTER TABLE `pelanggan`
  MODIFY `user_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `pesanan_darurat`
--
ALTER TABLE `pesanan_darurat`
  MODIFY `order_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `toko_sparepart`
--
ALTER TABLE `toko_sparepart`
  MODIFY `store_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `zona_geofence`
--
ALTER TABLE `zona_geofence`
  MODIFY `zone_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `pesanan_darurat`
--
ALTER TABLE `pesanan_darurat`
  ADD CONSTRAINT `pesanan_darurat_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `pelanggan` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `pesanan_darurat_ibfk_2` FOREIGN KEY (`mechanic_id`) REFERENCES `mekanik` (`mechanic_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `pesanan_darurat_ibfk_3` FOREIGN KEY (`store_id`) REFERENCES `toko_sparepart` (`store_id`) ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;