import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import pool from '../config/db.js';
import { formatWktPoint } from '../utils/spatial.js';

dotenv.config();
const JWT_SECRET = process.env.JWT_SECRET || 'titikkunci_super_secret_jwt_key_2026_pangkalpinang_balunijuk';

/**
 * Register a new partner (Mitra Montir/Bengkel atau Mitra Toko Sparepart)
 * POST /api/auth/register
 */
export const registerPartner = async (req, res) => {
  try {
    const {
      full_name,
      phone_number,
      partner_type,
      role: requestedRole,
      partner_plan,
      package: packagePlan,
      location = {},
      latitude,
      longitude,
      lat: latTop,
      lng: lngTop,
      address: addressTop,
    } = req.body || {};

    if (!full_name || !phone_number) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap dan nomor WhatsApp wajib diisi.',
      });
    }

    const cleanPhone = String(phone_number).replace(/\D/g, '');
    if (!/^(08\d{8,11}|628\d{8,11})$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Nomor WhatsApp harus diawali 08... / 628... dan minimal 10 digit.',
      });
    }

    const cleanName = String(full_name).trim();
    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap mitra tidak boleh kosong.',
      });
    }

    const resolvedType = String(partner_type || requestedRole || 'mechanic').toLowerCase();
    const isShop = resolvedType === 'shop' || resolvedType === 'toko' || resolvedType === 'store';
    const role = isShop ? 'shop' : 'mechanic';

    // Paket B2B (reguler/pro) diterima agar registrasi tidak ditolak; backend demo
    // belum menyimpan kolom paket, sementara frontend menyimpan statusnya secara lokal.
    const resolvedPlanRaw = String(partner_plan || packagePlan || 'reguler').toLowerCase();
    const partnerPlanResolved = resolvedPlanRaw === 'pro' ? 'pro' : 'reguler';

    // Default: pusat Pangkalpinang (fallback aman bila koordinat kosong/tidak valid)
    const defaultLat = -2.1316;
    const defaultLng = 106.1169;
    const rawLat = location?.lat ?? location?.latitude ?? latitude ?? latTop;
    const rawLng = location?.lng ?? location?.longitude ?? longitude ?? lngTop;
    const lat = rawLat === '' || rawLat === null || rawLat === undefined ? NaN : Number(rawLat);
    const lng = rawLng === '' || rawLng === null || rawLng === undefined ? NaN : Number(rawLng);
    const finalLat = Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : defaultLat;
    const finalLng = Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : defaultLng;
    // WKT SRID 4326 memakai urutan (longitude latitude)
    const pointWkt = formatWktPoint({ lng: finalLng, lat: finalLat });
    const address =
      String(location?.address ?? addressTop ?? '').trim() || 'Pangkalpinang, Bangka Belitung';

    if (!isShop) {
      const [existing] = await pool.query(
        'SELECT mechanic_id FROM mekanik WHERE phone_number = ? LIMIT 1',
        [cleanPhone]
      );
      if (existing && existing.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Nomor WhatsApp sudah terdaftar sebagai mitra montir.',
        });
      }

      const [result] = await pool.query(
        `INSERT INTO mekanik (full_name, phone_number, status_active, current_location)
         VALUES (?, ?, 'SIAGA', ST_GeomFromText(?, 4326))`,
        [cleanName, cleanPhone, pointWkt]
      );
      const tokenUser = {
        id: result.insertId,
        role,
        full_name: cleanName,
        phone_number: cleanPhone,
        status_active: 'SIAGA',
        partner_plan: partnerPlanResolved,
        address,
        lat: finalLat,
        lng: finalLng,
      };
      const token = jwt.sign(tokenUser, JWT_SECRET, { expiresIn: '7d' });
      return res.status(201).json({
        success: true,
        message: 'Registrasi mitra montir berhasil.',
        token,
        user: tokenUser,
        mitra: tokenUser,
      });
    }

    const [existingShop] = await pool.query(
      'SELECT store_id FROM toko_sparepart WHERE store_name = ? AND address = ? LIMIT 1',
      [cleanName, address]
    );
    if (existingShop && existingShop.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Data toko dengan nama dan alamat ini sudah terdaftar.',
      });
    }

    const [result] = await pool.query(
      `INSERT INTO toko_sparepart (store_name, address, location, is_open, jam_operasional)
       VALUES (?, ?, ST_GeomFromText(?, 4326), 1, ?)`,
      [cleanName, address, pointWkt, '08:00 - 20:00 WIB']
    );
    const tokenUser = {
      id: result.insertId,
      role,
      full_name: cleanName,
      phone_number: cleanPhone,
      address,
      partner_plan: partnerPlanResolved,
      lat: finalLat,
      lng: finalLng,
    };
    const token = jwt.sign(tokenUser, JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({
      success: true,
      message: 'Registrasi mitra toko sparepart berhasil.',
      token,
      user: tokenUser,
      mitra: tokenUser,
    });
  } catch (error) {
    console.error('Error registering partner:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan sistem saat mendaftar mitra.',
      error: error.message,
    });
  }
};

// Alias kompatibilitas untuk endpoint lama
export const registerCustomer = registerPartner;

/**
 * Login user (Customer, Mechanic, or Admin)
 * POST /api/auth/login
 */
export const login = async (req, res) => {
  try {
    const { phone_number, role = 'customer' } = req.body;

    if (!phone_number) {
      return res.status(400).json({
        success: false,
        message: 'Nomor telepon wajib diisi untuk login.',
      });
    }

    const cleanPhone = phone_number.trim();

    // 1. Admin login check
    if (role === 'admin' || cleanPhone === '081100001111') {
      const adminUser = {
        id: 999,
        role: 'admin',
        full_name: 'Administrator TitikKunci (Disposisi GIS)',
        phone_number: '081100001111',
      };
      const token = jwt.sign(adminUser, JWT_SECRET, { expiresIn: '7d' });
      return res.json({
        success: true,
        message: 'Login Admin Dispatch berhasil.',
        token,
        user: adminUser,
      });
    }

    // 2. Mechanic login check
    if (role === 'mechanic') {
      const [mechanics] = await pool.query(
        'SELECT mechanic_id, full_name, phone_number, status_active FROM mekanik WHERE phone_number = ?',
        [cleanPhone]
      );

      if (!mechanics || mechanics.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Data mekanik dengan nomor telepon tersebut tidak ditemukan dalam sistem.',
        });
      }

      const mechanic = mechanics[0];
      const tokenUser = {
        id: mechanic.mechanic_id,
        role: 'mechanic',
        full_name: mechanic.full_name,
        phone_number: mechanic.phone_number,
        status_active: mechanic.status_active,
      };

      const token = jwt.sign(tokenUser, JWT_SECRET, { expiresIn: '7d' });
      return res.json({
        success: true,
        message: `Selamat datang kembali, Montir ${mechanic.full_name}!`,
        token,
        user: tokenUser,
      });
    }

    // 3. Customer login check
    const [customers] = await pool.query(
      'SELECT user_id, full_name, phone_number FROM pelanggan WHERE phone_number = ?',
      [cleanPhone]
    );

    if (!customers || customers.length === 0) {
      // Auto-register convenience for seamless demo experience if requested or user not found
      return res.status(404).json({
        success: false,
        message: 'Nomor belum terdaftar. Silakan lakukan pendaftaran akun pelanggan terlebih dahulu.',
      });
    }

    const customer = customers[0];
    const tokenUser = {
      id: customer.user_id,
      role: 'customer',
      full_name: customer.full_name,
      phone_number: customer.phone_number,
    };

    const token = jwt.sign(tokenUser, JWT_SECRET, { expiresIn: '7d' });
    return res.json({
      success: true,
      message: `Login berhasil. Halo ${customer.full_name}!`,
      token,
      user: tokenUser,
    });
  } catch (error) {
    console.error('Error logging in:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan sistem saat otentikasi login.',
      error: error.message,
    });
  }
};

/**
 * Get current authenticated user profile
 * GET /api/auth/me
 */
export const getProfile = async (req, res) => {
  try {
    return res.json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data profil pengguna.',
      error: error.message,
    });
  }
};

export default {
  registerPartner,
  registerCustomer,
  login,
  getProfile,
};
