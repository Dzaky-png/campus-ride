import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { checkDatabaseHealth } from './repositories/campusRideRepo.ts';
import adminRoutes from './routes/adminRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import bookingRoutes from './routes/bookingRoutes.ts';
import driverRoutes from './routes/driverRoutes.ts';
import landmarkRoutes from './routes/landmarkRoutes.ts';

dotenv.config();

export function createBackendApp() {
  const app = express();

  const allowedOrigins = [
    process.env.FRONTEND_URL,
    process.env.APP_URL,
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
  ].filter((origin): origin is string => Boolean(origin));

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    const database = await checkDatabaseHealth();
    const isHealthy =
      database.mode === 'simulation' ||
      (database.connected && database.missing_tables.length === 0);

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'ok' : 'error',
      service: 'campus-ride-api',
      database,
      ...(isHealthy ? {} : { error: database.error }),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/drivers', driverRoutes);
  app.use('/api/landmarks', landmarkRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', bookingRoutes);

  return app;
}

