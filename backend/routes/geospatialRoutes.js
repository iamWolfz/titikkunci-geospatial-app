import express from 'express';
import {
  getInitialMapData,
  getNearestMechanics,
  checkGeofence,
  updateMechanicStatus,
} from '../controllers/geospatialController.js';

const router = express.Router();

// GIS & Map Endpoints
router.get('/map/initial-data', getInitialMapData);
router.post('/emergency/nearest-mechanics', getNearestMechanics);
router.post('/emergency/check-geofence', checkGeofence);

// Mechanic status toggle
router.patch('/mechanics/:id/status', updateMechanicStatus);

export default router;
