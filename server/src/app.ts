import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import apiRoutes from './routes/api.js';
import interviewRoomRoutes from './routes/interviewRoom.js';
import { config } from './config.js';
import { store } from './services/store.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (
          !origin ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          origin === config.clientUrl
        ) {
          cb(null, true);
        } else {
          cb(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'DesignForge API',
      storageBackend: store.storageBackend,
      aiProvider: config.openaiApiKey ? 'openai' : config.geminiApiKey ? 'gemini' : 'rule-based-fallback',
      codeRunner: config.judge0ApiUrl ? 'external-judge0' : 'safe-static-sandbox',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/interview-room', interviewRoomRoutes);
  app.use('/api', apiRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[DesignForge Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
