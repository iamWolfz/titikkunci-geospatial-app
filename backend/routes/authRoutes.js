import express from 'express';
import { registerCustomer, login, getProfile } from '../controllers/authController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes
router.post('/register', registerCustomer);
router.post('/login', login);

// Protected route
router.get('/me', authenticateJWT, getProfile);

export default router;
