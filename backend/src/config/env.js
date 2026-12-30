import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

function isPlaceholder(val) {
  if (!val) return true;
  const trimmed = String(val).trim();
  return (
    trimmed === '' ||
    trimmed.startsWith('YOUR_') ||
    trimmed.includes('placeholder') ||
    trimmed === 'changeme'
  );
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'question-papers',
  databaseUrl: process.env.DATABASE_URL || '',

  geminiApiKey: process.env.GEMINI_API_KEY || '',
  groqApiKey: process.env.GROQ_API_KEY || '',
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',

  aiExtractionProvider: process.env.AI_EXTRACTION_PROVIDER || 'gemini',
  aiExtractionModel: process.env.AI_EXTRACTION_MODEL || 'gemini-3.5-flash-lite',
  aiClassificationProvider: process.env.AI_CLASSIFICATION_PROVIDER || 'groq',
  aiClassificationModel: process.env.AI_CLASSIFICATION_MODEL || 'llama-3.3-70b-versatile',
  aiFallbackProvider: process.env.AI_FALLBACK_PROVIDER || 'groq',
  aiFallbackModel: process.env.AI_FALLBACK_MODEL || 'llama-3.3-70b-versatile',
  aiConfidenceThreshold: Number(process.env.AI_CONFIDENCE_THRESHOLD || 0.75),

  pythonPath: process.env.PYTHON_PATH || 'python',
  workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS || 3000),
  workerMaxAttempts: Number(process.env.WORKER_MAX_ATTEMPTS || 3),
  workerStaleLockMs: Number(process.env.WORKER_STALE_LOCK_MS || 300000),
  uploadMaxSizeMb: Number(process.env.UPLOAD_MAX_SIZE_MB || 25),
  appSecret: process.env.APP_SECRET || '',
};

export function getSetupStatus() {
  const supabaseConfigured =
    !isPlaceholder(env.supabaseUrl) &&
    !isPlaceholder(env.supabaseAnonKey) &&
    !isPlaceholder(env.supabaseServiceRoleKey);

  const databaseConfigured = !isPlaceholder(env.databaseUrl);
  const geminiConfigured = !isPlaceholder(env.geminiApiKey);
  const groqConfigured = !isPlaceholder(env.groqApiKey);
  const openrouterConfigured = !isPlaceholder(env.openrouterApiKey);

  const missing = [];
  if (isPlaceholder(env.supabaseUrl)) missing.push('SUPABASE_URL');
  if (isPlaceholder(env.supabaseAnonKey)) missing.push('SUPABASE_ANON_KEY');
  if (isPlaceholder(env.supabaseServiceRoleKey)) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!geminiConfigured && !groqConfigured && !openrouterConfigured) {
    missing.push('GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY');
  }

  return {
    configured: supabaseConfigured,
    supabaseConfigured,
    databaseConfigured,
    providers: {
      gemini: geminiConfigured,
      groq: groqConfigured,
      openrouter: openrouterConfigured,
    },
    missing,
  };
}
