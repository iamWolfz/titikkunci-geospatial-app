import express from 'express';
import {
  getInitialMapData,
  getNearestMechanics,
  checkGeofence,
  updateMechanicStatus,
  updateStoreStatus,
} from '../controllers/geospatialController.js';
import { authenticateJWT, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// GIS & Map Endpoints
router.get('/map/initial-data', getInitialMapData);
// Alias kompatibilitas untuk klien lama.
router.get('/initial-data', getInitialMapData);
router.post('/emergency/nearest-mechanics', getNearestMechanics);
router.post('/emergency/check-geofence', checkGeofence);

// Mechanic status toggle (wajib JWT asli + peran mitra/admin)
router.patch(
  '/mechanics/:id/status',
  authenticateJWT,
  requireRole('mechanic', 'admin'),
  updateMechanicStatus
);

// Store status toggle (Admin GIS only)
router.patch(
  '/stores/:id/status',
  authenticateJWT,
  requireRole('admin'),
  updateStoreStatus
);

export default router;
