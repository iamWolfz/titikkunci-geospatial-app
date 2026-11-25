import express from 'express';
import {
  createOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  updateOrderWaypoint,
} from '../controllers/orderController.js';
import { authenticateJWT, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Order CRUD & spatial queries
router.post('/', createOrder);
router.get('/', getAllOrders);
router.get('/:id', getOrderById);
router.patch('/:id/status', updateOrderStatus);

// Kendali waypoint toko oleh Montir/Admin (rute & tarif dihitung ulang di server)
router.patch(
  '/:id/waypoint',
  authenticateJWT,
  requireRole('mechanic', 'admin'),
  updateOrderWaypoint
);

export default router;
