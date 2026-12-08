import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import 'express-async-errors';

import env from './config/env.js';
import { globalLimiter } from './middleware/rateLimitMiddleware.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import logger from './utils/logger.js';

// Routes
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import jobRoutes from './routes/jobs.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import applicationRoutes from './routes/applications.routes.js';
import agentRoutes from './routes/agent.routes.js';
import notificationRoutes from './routes/notifications.routes.js';
import permissionRoutes from './routes/permissions.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import billingRoutes from './routes/billing.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// ── Security & Core Middleware ─────────────────────────────────────────────
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || env.allowedOrigins.includes(origin)) return cb(null, true);
    if (env.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return cb(null, true);
    }
    return cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));

app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(mongoSanitize());
app.use(globalLimiter);

if (env.nodeEnv !== 'test') {
  app.use(morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
    skip: (req) => req.path === '/health',
  }));
}

// ── Static file serving (local storage for uploads) ───────────────────────
const UPLOAD_ROOT = path.resolve(
  process.env.UPLOAD_DIR || path.join(__dirname, '../uploads')
);
if (!fs.existsSync(UPLOAD_ROOT)) fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
app.use('/uploads', express.static(UPLOAD_ROOT));

// ── Health check ───────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  if (env.nodeEnv === 'production' && fs.existsSync(path.join(__dirname, '../frontend/dist/index.html'))) {
    return res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
  }

  res.json({
    service: 'mauka-career-copilot-api',
    status: 'running',
    health: '/health',
  });
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'mauka-career-copilot-api',
    version: process.env.npm_package_version || '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// ── API Routes ─────────────────────────────────────────────────────────────
const API = `/api/${process.env.API_VERSION || 'v1'}`;

app.use(`${API}/auth`, authRoutes);
app.use(`${API}/profile`, profileRoutes);
app.use(`${API}/jobs`, jobRoutes);
app.use(`${API}/resumes`, resumeRoutes);
app.use(`${API}/applications`, applicationRoutes);
app.use(`${API}/agent`, agentRoutes);
app.use(`${API}/notifications`, notificationRoutes);
app.use(`${API}/permissions`, permissionRoutes);
app.use(`${API}/analytics`, analyticsRoutes);
app.use(`${API}/billing`, billingRoutes);
app.get(`${API}/health`, (_req, res) => {
  res.json({
    status: 'ok',
    service: 'mauka-career-copilot-api',
    timestamp: new Date().toISOString(),
  });
});

// ── Serve built React frontend in single-service production mode ───────────
const FRONTEND_DIST = path.resolve(__dirname, '../frontend/dist');
if (env.nodeEnv === 'production' && fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
}

// ── 404 + Error handler ────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

export { app };
export default app;
