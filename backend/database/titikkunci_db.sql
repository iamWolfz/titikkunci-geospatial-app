-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 06, 2026 at 03:03 AM
-- Server version: 8.4.3
-- PHP Version: 8.3.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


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

INSERT INTO `mekanik` (`mechanic_id`, `full_name`, `phone_number`, `status_active`, `current_location`, `created_at`) VALUES
(1, 'Budi Santoso (Pos Pangkalpinang)', '081368123456', 'SIAGA', 0xe610000001010000007c7e18213c875a4070d234289a0701c0, '2026-12-05 09:08:21'),
(2, 'Agus Prasetyo (Pos Selindung Baru)', '082179882211', 'SIAGA', 0xe610000001010000008104c58f31875a40b7d100de02c900c0, '2026-12-05 09:08:21'),
(3, 'Hendra Wijaya (Pos Merawang/UBB)', '085381229900', 'SIBUK', 0xe61000000101000000fb3a70ce88865a40295c8fc2f5a800c0, '2026-12-05 09:08:21');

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
(1, 'Rizky Pratama', '081271829301', '2026-10-27 18:44:54'),
(2, 'Nabila Putri', '085267123489', '2026-10-27 18:44:54'),
(3, 'Fajar Ramadhan', '081928374650', '2026-10-27 18:44:54');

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
  `route_line` linestring SRID 4326 DEFAULT NULL,
  `total_cost` decimal(10,2) NOT NULL DEFAULT '0.00',
  `total_km` decimal(8,2) DEFAULT NULL,
  `eta_minutes` int DEFAULT NULL,
  `route_legs` json DEFAULT NULL,
  `route_revision` int NOT NULL DEFAULT '0',
  `waypoint_source` varchar(20) NOT NULL DEFAULT 'customer',
  `issue_type` varchar(100) NOT NULL DEFAULT 'Lainnya',
  `notes` text,
  `order_status` enum('PENDING','PROSES','SELESAI','BATAL') NOT NULL DEFAULT 'PENDING',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `zone_name` varchar(100) DEFAULT NULL,
  `pass_active` tinyint(1) NOT NULL DEFAULT '0',
  `pass_savings` decimal(10,2) NOT NULL DEFAULT '0.00',
  `base_rate_applied` decimal(10,2) DEFAULT NULL,
  `traffic_label` varchar(50) DEFAULT NULL,
  `is_road_snapped` tinyint(1) NOT NULL DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `pesanan_darurat`
--

INSERT INTO `pesanan_darurat` (`order_id`, `user_id`, `customer_name`, `customer_phone`, `mechanic_id`, `store_id`, `incident_location`, `route_line`, `total_cost`, `total_km`, `eta_minutes`, `route_legs`, `route_revision`, `waypoint_source`, `issue_type`, `notes`, `order_status`, `created_at`, `updated_at`, `zone_name`, `pass_active`, `pass_savings`, `base_rate_applied`, `traffic_label`, `is_road_snapped`) VALUES
(1, 1, 'Rizky Pratama', '081271829301', 2, 1, 0xe61000000101000000744694f606875a405f29cb10c7ba00c0, 0xe61000000102000000030000008104c58f31875a40b7d100de02c900c057ec2fbb27875a4034a2b437f8c200c0744694f606875a405f29cb10c7ba00c0, 18500.00, NULL, NULL, NULL, 0, 'customer', 'Ban Bocor', 'Ban belakang bocor di dekat kampus', 'SELESAI', '2026-10-27 18:46:25', '2026-12-05 09:13:35', NULL, 0, 0.00, NULL, NULL, 0),
(2, 2, 'Fajar Ramadhan', '081928374650', 1, NULL, 0xe61000000101000000c976be9f1a875a40ec51b81e85eb00c0, 0xe61000000102000000020000007c7e18213c875a4070d234289a0701c0c976be9f1a875a40ec51b81e85eb00c0, 15000.00, NULL, NULL, NULL, 0, 'customer', 'Kelistrikan/Aki', 'Aki tekor', 'SELESAI', '2026-10-27 18:46:25', '2026-12-05 09:26:48', NULL, 0, 0.00, NULL, NULL, 0);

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
(1, 'Toko Sparepart Motor Selindung', 'Jl. Raya Sungailiat - Pangkalpinang, Selindung Baru', 1, '08:00 - 20:00 WIB', 0xe6100000010100000057ec2fbb27875a4034a2b437f8c200c0),
(2, 'Bengkel & Sparepart Central Motor', 'Jl. Ahmad Yani, Pangkalpinang', 1, '08:00 - 20:00 WIB', 0xe610000001010000006de7fba9f1865a4060e5d022dbf900c0),
(3, 'Toko Aki & Busi Balunijuk', 'Jl. Raya Balunijuk, Kec. Merawang', 1, '08:00 - 20:00 WIB', 0xe61000000101000000ee7c3f355e865a40e71da7e848ae00c0),
(4, 'Cahaya Jaya Motor Semabung', 'Jl. Depati Hamzah No.3A, Semabung Baru', 1, '08:00 - 20:00 WIB', 0xe61000000101000000d578e92631885a40cff753e3a51b01c0),
(5, 'Toko Sparepart Dapa', 'Jl.H.Hasan Basri Sulaiman', 1, '08:00 - 20:00 WIB', 0xe61000000101000000c382fb010f875a4046d26ef431ff00c0);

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
(1, 'Zona 1 - Kampus UBB & Balunijuk', 10000.00, 3000.00, 0xe61000000103000000010000000a0000008c12f4177a855a40c4b46feeaf9e00c0168a743fa7855a4089d349b6ba7c00c0e71a66683c855a40f7729f1c056800c09180d1e5cd845a400264e8d8416500c08d7a884677835a40addc0bcc0a4500c0c58ec6a17e835a40cd0358e4d76f00c03ae7a7380e825a405473b9c1508700c0a30227dbc0815a40de5a26c3f19c00c0e2e7bf07af825a40670b08ad87af00c08c12f4177a855a40c4b46feeaf9e00c0, '2026-10-27 18:46:25'),
(2, 'Zona 2 - Koridor Utara (Selindung - Gabek)', 13000.00, 3200.00, 0xe61000000103000000010000000c000000593673486a885a40bb473657cd7300c0359bc761308a5a406b6116da39ad00c09e5e29cb108b5a403108ac1c5ae400c0a4703d0ad7875a403108ac1c5ae400c003ce52b29c825a403108ac1c5ae400c09e5c5320b3825a40844a5cc7b8a200c0f7e461a1d6835a4053060e68e98a00c0a9a5b915c2845a40c7dadfd91e9d00c0b3cef8beb8855a40906b43c5389f00c038dbdc989e865a404777103b53a800c06da818e76f885a4022c2bf081a7300c0593673486a885a40bb473657cd7300c0, '2026-10-27 18:46:25'),
(3, 'Zona 3 - Pusat Kota (Tamansari - Rangkui - Gerunggang)', 15000.00, 3500.00, 0xe61000000103000000010000000700000003ce52b29c825a403108ac1c5ae400c0a4703d0ad7875a403108ac1c5ae400c0a4703d0ad7875a40aeb6627fd93d01c0be67244223865a4066fa25e2ad3301c00c0742b280855a40b519a721aa1001c003ce52b29c825a40e50b5a48c0e800c003ce52b29c825a403108ac1c5ae400c0, '2026-10-27 18:46:25'),
(4, 'Zona 4 - Koridor Timur & Selatan (Semabung - Bukit Intan - Air Itam)', 17000.00, 3800.00, 0xe610000001030000000100000007000000a4703d0ad7875a403108ac1c5ae400c09e5e29cb108b5a403108ac1c5ae400c06c088ecbb88b5a40c13a8e1f2a0d01c0821abe85758b5a405ad93ee42d3701c04badf71bed895a4060764f1e164a01c0a4703d0ad7875a40aeb6627fd93d01c0a4703d0ad7875a403108ac1c5ae400c0, '2026-10-27 18:46:25');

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
  MODIFY `mechanic_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `pelanggan`
--
ALTER TABLE `pelanggan`
  MODIFY `user_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `pesanan_darurat`
--
ALTER TABLE `pesanan_darurat`
  MODIFY `order_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `toko_sparepart`
--
ALTER TABLE `toko_sparepart`
  MODIFY `store_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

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
