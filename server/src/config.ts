import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const clientPort = Number(process.env.CLIENT_PORT || 5173);
const apiPort = Number(process.env.PORT || 4000);

export const config = {
  port: apiPort,
  clientPort,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || `http://localhost:${clientPort}`,
  jwtSecret: process.env.JWT_SECRET || 'designforge-dev-secret-change-in-production',
  storageMode: (process.env.STORAGE_MODE || 'auto') as 'auto' | 'postgres' | 'file',
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || '',
  aiProvider: process.env.AI_PROVIDER || 'fallback',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  judge0ApiUrl: process.env.JUDGE0_API_URL || '',
  judge0ApiKey: process.env.JUDGE0_API_KEY || '',
  dataDir: path.resolve(__dirname, '../data'),
};
