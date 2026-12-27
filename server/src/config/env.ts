import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';

function getSecret(name: string, fallbackSeed: string): string {
  const val = process.env[name];
  if (val && val.trim().length >= 16) return val.trim();
  if (isProd) {
    throw new Error(`Missing or weak required secret env var: ${name} (min 16 chars)`);
  }
  return crypto.createHash('sha256').update(fallbackSeed).digest('hex');
}

function toBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value.toLowerCase() === 'true' || value === '1';
}

function toNum(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const env = {
  nodeEnv,
  isProd,
  port: toNum(process.env.PORT, 5000),
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  mongoUri: (process.env.MONGODB_URI ?? '').trim(),
  useInMemoryDb: toBool(process.env.USE_IN_MEMORY_DB, !process.env.MONGODB_URI),

  seedDemoData: toBool(process.env.SEED_DEMO_DATA, !isProd),
  demoAdminEmail: process.env.DEMO_ADMIN_EMAIL ?? 'admin@sahayak.ai',
  demoAdminPassword: process.env.DEMO_ADMIN_PASSWORD ?? 'Sahayak@123',
  demoAgentEmail: process.env.DEMO_AGENT_EMAIL ?? 'agent@sahayak.ai',
  demoAgentPassword: process.env.DEMO_AGENT_PASSWORD ?? 'Sahayak@123',

  jwtAccessSecret: getSecret('JWT_ACCESS_SECRET', 'sahayak-dev-access-secret-key'),
  jwtRefreshSecret: getSecret('JWT_REFRESH_SECRET', 'sahayak-dev-refresh-secret-key'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',

  llmProvider: (process.env.LLM_PROVIDER ?? 'gemini').toLowerCase() as 'gemini' | 'openai' | 'local',

  geminiApiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL ?? 'text-embedding-004',

  openaiApiKey: (process.env.OPENAI_API_KEY ?? '').trim(),
  openaiBaseUrl: (process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''),
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small',

  ragSimilarityThreshold: toNum(process.env.RAG_SIMILARITY_THRESHOLD, 0.32),
  ragTopK: toNum(process.env.RAG_TOP_K, 5),
  ragChunkSize: toNum(process.env.RAG_CHUNK_SIZE, 750),
  ragChunkOverlap: toNum(process.env.RAG_CHUNK_OVERLAP, 120),
  useAtlasVectorSearch: toBool(process.env.USE_ATLAS_VECTOR_SEARCH, false),
  atlasVectorIndexName: process.env.ATLAS_VECTOR_INDEX_NAME ?? 'sahayak_chunks_vector_index',

  uploadDir: path.resolve(__dirname, '../../', process.env.UPLOAD_DIR ?? './uploads'),
  maxFileSizeBytes: toNum(process.env.MAX_FILE_SIZE_MB, 10) * 1024 * 1024,

  passwordResetExpiresMinutes: toNum(process.env.PASSWORD_RESET_EXPIRES_MINUTES, 30),
  exposeResetTokenInDev: !isProd && toBool(process.env.EXPOSE_RESET_TOKEN_IN_DEV, true),
};

export function hasExternalLlm(): boolean {
  if (env.llmProvider === 'gemini') return Boolean(env.geminiApiKey);
  if (env.llmProvider === 'openai') return Boolean(env.openaiApiKey);
  return false;
}
