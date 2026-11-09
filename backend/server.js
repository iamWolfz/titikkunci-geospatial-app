import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/authRoutes.js';
import geospatialRoutes from './routes/geospatialRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import { testConnection } from './config/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || '5000', 10);

// Middleware Utama
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rute API Backend
app.use('/api/auth', authRoutes);
app.use('/api', geospatialRoutes);
app.use('/api/orders', orderRoutes);


app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'TitikKunci Emergency GIS Backend',
    timestamp: new Date().toISOString(),
  });
});

export async function startServer() {
  await testConnection();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 TitikKunci GIS Server running at http://localhost:${PORT}`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer();
}

export default app;