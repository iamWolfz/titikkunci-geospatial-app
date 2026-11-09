import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import pool from '../config/db.js';

dotenv.config();
const JWT_SECRET = process.env.JWT_SECRET || 'titikkunci_super_secret_jwt_key_2026_pangkalpinang_balunijuk';

/**
 * Register a new customer (Pelanggan / Mahasiswa)
 * POST /api/auth/register
 */
export const registerCustomer = async (req, res) => {
  try {
    const { full_name, phone_number } = req.body;

    if (!full_name || !phone_number) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap dan nomor telepon wajib diisi.',
      });
    }

    const cleanPhone = phone_number.trim();
    const cleanName = full_name.trim();

    // Check if phone number already registered
    const [existing] = await pool.query('SELECT * FROM pelanggan WHERE phone_number = ?', [cleanPhone]);
    if (existing && existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Nomor telepon sudah terdaftar. Silakan gunakan nomor lain atau login langsung.',
      });
    }

    // Insert new customer
    const [result] = await pool.query(
      'INSERT INTO pelanggan (full_name, phone_number) VALUES (?, ?)',
      [cleanName, cleanPhone]
    );

    const newUserId = result.insertId;

    const token = jwt.sign(
      {
        id: newUserId,
        role: 'customer',
        full_name: cleanName,
        phone_number: cleanPhone,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      success: true,
      message: 'Registrasi pelanggan TitikKunci berhasil.',
      token,
      user: {
        id: newUserId,
        role: 'customer',
        full_name: cleanName,
        phone_number: cleanPhone,
      },
    });
  } catch (error) {
    console.error('Error registering customer:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan sistem saat mendaftar.',
      error: error.message,
    });
  }
};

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
  registerCustomer,
  login,
  getProfile,
};
