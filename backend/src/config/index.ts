import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const BACKEND_ROOT = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });
dotenv.config({ path: path.resolve(BACKEND_ROOT, '../.env') });

export interface AppSettings {
  APP_NAME: string;
  APP_ENV: string;
  APP_DEBUG: boolean;
  PORT: number;
  API_V1_PREFIX: string;
  SECRET_KEY: string;
  ACCESS_TOKEN_EXPIRE_MINUTES: number;
  REFRESH_TOKEN_EXPIRE_DAYS: number;
  PASSWORD_RESET_EXPIRE_MINUTES: number;
  ALLOWED_ORIGINS: string;
  FRONTEND_BASE_URL: string;

  // MongoDB & MongoDB Atlas Vector Search
  MONGODB_URI: string;
  MONGODB_DB_NAME: string;
  MONGODB_VECTOR_INDEX_NAME: string;
  ALLOW_LOCAL_MONGO_FALLBACK: boolean;
  LOCAL_MONGO_STORE_PATH: string;

  // AWS S3 File Storage (with local disk fallback)
  AWS_REGION: string;
  AWS_S3_BUCKET: string;
  AWS_ACCESS_KEY_ID: string;
  AWS_SECRET_ACCESS_KEY: string;
  AWS_S3_ENDPOINT: string;
  STORAGE_DIR: string;
  MAX_UPLOAD_SIZE_MB: number;
  SIGNED_DOWNLOAD_TTL_SECONDS: number;

  // BullMQ + Redis Queue
  REDIS_URL: string;
  BULLMQ_QUEUE_NAME: string;
  ALLOW_IN_PROCESS_WORKER_FALLBACK: boolean;

  // Document Processing & OCR
  CHUNK_SIZE_CHARS: number;
  CHUNK_OVERLAP_CHARS: number;
  OCR_ENABLED: boolean;

  // AI Integration (LLM API + JavaScript Embedding SDK/API)
  LLM_PROVIDER: string;
  LLM_API_KEY: string;
  LLM_MODEL: string;
  LLM_BASE_URL: string;
  LLM_TIMEOUT_SECONDS: number;
  LLM_TIMEOUT_MS: number;
  GROQ_API_KEY: string;
  GROQ_MODEL: string;
  ALLOW_EXTRACTIVE_GROUNDED_FALLBACK: boolean;

  EMBEDDING_PROVIDER: string;
  EMBEDDING_API_KEY: string;
  EMBEDDING_MODEL: string;
  EMBEDDING_DIMENSION: number;
  RAG_TOP_K: number;
  RAG_MIN_SIMILARITY_SCORE: number;

  // Email & Security
  EMAIL_PROVIDER: string;
  AUTH_RATE_LIMIT_PER_MINUTE: number;
  API_RATE_LIMIT_PER_MINUTE: number;
  CONVERSATION_RETENTION_DAYS: number;
}

export const DEFAULT_DEV_SECRET_KEY =
  'sumind-iq-dev-only-secret-key-change-in-production-9f8e7d6c5b4a3210';

export const settings: AppSettings = {
  APP_NAME: process.env.APP_NAME || 'SUMIND-IQ',
  APP_ENV: process.env.APP_ENV || process.env.NODE_ENV || 'development',
  APP_DEBUG: process.env.APP_DEBUG === 'true',
  PORT: Number(process.env.PORT || 8000),
  API_V1_PREFIX: process.env.API_V1_PREFIX || '/api/v1',
  SECRET_KEY: process.env.SECRET_KEY || DEFAULT_DEV_SECRET_KEY,
  ACCESS_TOKEN_EXPIRE_MINUTES: Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 60),
  REFRESH_TOKEN_EXPIRE_DAYS: Number(process.env.REFRESH_TOKEN_EXPIRE_DAYS || 7),
  PASSWORD_RESET_EXPIRE_MINUTES: Number(process.env.PASSWORD_RESET_EXPIRE_MINUTES || 30),
  ALLOWED_ORIGINS:
    process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://localhost:3000',
  FRONTEND_BASE_URL: process.env.FRONTEND_BASE_URL || 'http://localhost:5173',

  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  MONGODB_DB_NAME: process.env.MONGODB_DB_NAME || 'sumindiq_db',
  MONGODB_VECTOR_INDEX_NAME: process.env.MONGODB_VECTOR_INDEX_NAME || 'chunk_vector_index',
  ALLOW_LOCAL_MONGO_FALLBACK: process.env.ALLOW_LOCAL_MONGO_FALLBACK !== 'false',
  LOCAL_MONGO_STORE_PATH:
    process.env.LOCAL_MONGO_STORE_PATH || path.join(BACKEND_ROOT, 'data', 'mongodb_store.json'),

  AWS_REGION: process.env.AWS_REGION || 'ap-south-1',
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || 'sumind-iq-documents',
  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
  AWS_S3_ENDPOINT: process.env.AWS_S3_ENDPOINT || '',
  STORAGE_DIR: process.env.STORAGE_DIR || path.join(BACKEND_ROOT, 'storage', 'documents'),
  MAX_UPLOAD_SIZE_MB: Number(process.env.MAX_UPLOAD_SIZE_MB || 25),
  SIGNED_DOWNLOAD_TTL_SECONDS: Number(process.env.SIGNED_DOWNLOAD_TTL_SECONDS || 300),

  REDIS_URL: process.env.REDIS_URL || 'redis://127.0.0.1:6379/0',
  BULLMQ_QUEUE_NAME: process.env.BULLMQ_QUEUE_NAME || 'sumindiq-ingestion-queue',
  ALLOW_IN_PROCESS_WORKER_FALLBACK: process.env.ALLOW_IN_PROCESS_WORKER_FALLBACK !== 'false',

  CHUNK_SIZE_CHARS: Number(process.env.CHUNK_SIZE_CHARS || 1000),
  CHUNK_OVERLAP_CHARS: Number(process.env.CHUNK_OVERLAP_CHARS || 200),
  OCR_ENABLED: process.env.OCR_ENABLED !== 'false',

  LLM_PROVIDER: process.env.LLM_PROVIDER || 'gemini',
  LLM_API_KEY: process.env.LLM_API_KEY || process.env.GEMINI_API_KEY || '',
  LLM_MODEL: process.env.LLM_MODEL || 'gemini-2.5-flash',
  LLM_BASE_URL:
    process.env.LLM_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta',
  LLM_TIMEOUT_SECONDS: Number(process.env.LLM_TIMEOUT_SECONDS || 45),
  LLM_TIMEOUT_MS: Number(process.env.LLM_TIMEOUT_MS || 5000),
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
  GROQ_MODEL: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
  ALLOW_EXTRACTIVE_GROUNDED_FALLBACK:
    process.env.ALLOW_EXTRACTIVE_GROUNDED_FALLBACK !== 'false',

  EMBEDDING_PROVIDER: process.env.EMBEDDING_PROVIDER || 'js_semantic_sdk',
  EMBEDDING_API_KEY: process.env.EMBEDDING_API_KEY || process.env.GEMINI_API_KEY || '',
  EMBEDDING_MODEL: process.env.EMBEDDING_MODEL || 'text-embedding-004',
  EMBEDDING_DIMENSION: Number(process.env.EMBEDDING_DIMENSION || 384),
  RAG_TOP_K: Number(process.env.RAG_TOP_K || 6),
  RAG_MIN_SIMILARITY_SCORE: Number(process.env.RAG_MIN_SIMILARITY_SCORE || 0.15),

  EMAIL_PROVIDER: process.env.EMAIL_PROVIDER || 'console_dev',
  AUTH_RATE_LIMIT_PER_MINUTE: Number(process.env.AUTH_RATE_LIMIT_PER_MINUTE || 35),
  API_RATE_LIMIT_PER_MINUTE: Number(process.env.API_RATE_LIMIT_PER_MINUTE || 240),
  CONVERSATION_RETENTION_DAYS: Number(process.env.CONVERSATION_RETENTION_DAYS || 365),
};

export function getCorsOrigins(): string[] {
  return settings.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export interface RuntimeSystemConfig {
  max_upload_size_mb: number;
  chunk_size_chars: number;
  chunk_overlap_chars: number;
  rag_top_k: number;
  rag_min_similarity_score: number;
  ocr_enabled: boolean;
  conversation_retention_days: number;
  allow_extractive_grounded_fallback: boolean;
  auth_rate_limit_per_minute: number;
  api_rate_limit_per_minute: number;
}

const runtimeOverrides: Partial<RuntimeSystemConfig> = {};

export function getRuntimeConfig(): RuntimeSystemConfig {
  return {
    max_upload_size_mb: settings.MAX_UPLOAD_SIZE_MB,
    chunk_size_chars: settings.CHUNK_SIZE_CHARS,
    chunk_overlap_chars: settings.CHUNK_OVERLAP_CHARS,
    rag_top_k: settings.RAG_TOP_K,
    rag_min_similarity_score: settings.RAG_MIN_SIMILARITY_SCORE,
    ocr_enabled: settings.OCR_ENABLED,
    conversation_retention_days: settings.CONVERSATION_RETENTION_DAYS,
    allow_extractive_grounded_fallback: settings.ALLOW_EXTRACTIVE_GROUNDED_FALLBACK,
    auth_rate_limit_per_minute: settings.AUTH_RATE_LIMIT_PER_MINUTE,
    api_rate_limit_per_minute: settings.API_RATE_LIMIT_PER_MINUTE,
    ...runtimeOverrides,
  };
}

export function assertProductionSecurityConfig(env = settings.APP_ENV, secretKey = settings.SECRET_KEY): void {
  if (env === 'production') {
    if (!secretKey || secretKey === DEFAULT_DEV_SECRET_KEY || secretKey.length < 24) {
      throw new Error(
        'FATAL: Refusing to boot in production with the default or weak SECRET_KEY. Set a strong SECRET_KEY (24+ chars) in environment variables.'
      );
    }
  }
}

export function updateRuntimeConfig(
  updates: Partial<RuntimeSystemConfig>
): RuntimeSystemConfig {
  const clampInt = (val: unknown, min: number, max: number): number | undefined => {
    const n = Number(val);
    if (!Number.isFinite(n)) return undefined;
    return Math.max(min, Math.min(max, Math.round(n)));
  };
  const clampFloat = (val: unknown, min: number, max: number): number | undefined => {
    const n = Number(val);
    if (!Number.isFinite(n)) return undefined;
    return Number(Math.max(min, Math.min(max, n)).toFixed(4));
  };

  if (updates.max_upload_size_mb !== undefined) {
    const v = clampInt(updates.max_upload_size_mb, 1, 100);
    if (v !== undefined) runtimeOverrides.max_upload_size_mb = v;
  }
  if (updates.chunk_size_chars !== undefined) {
    const v = clampInt(updates.chunk_size_chars, 200, 8000);
    if (v !== undefined) runtimeOverrides.chunk_size_chars = v;
  }
  if (updates.chunk_overlap_chars !== undefined) {
    const v = clampInt(updates.chunk_overlap_chars, 0, 2000);
    if (v !== undefined) runtimeOverrides.chunk_overlap_chars = v;
  }
  if (updates.rag_top_k !== undefined) {
    const v = clampInt(updates.rag_top_k, 1, 25);
    if (v !== undefined) runtimeOverrides.rag_top_k = v;
  }
  if (updates.rag_min_similarity_score !== undefined) {
    const v = clampFloat(updates.rag_min_similarity_score, 0, 1);
    if (v !== undefined) runtimeOverrides.rag_min_similarity_score = v;
  }
  if (typeof updates.ocr_enabled === 'boolean') {
    runtimeOverrides.ocr_enabled = updates.ocr_enabled;
  }
  if (updates.conversation_retention_days !== undefined) {
    const v = clampInt(updates.conversation_retention_days, 1, 3650);
    if (v !== undefined) runtimeOverrides.conversation_retention_days = v;
  }
  if (typeof updates.allow_extractive_grounded_fallback === 'boolean') {
    runtimeOverrides.allow_extractive_grounded_fallback =
      updates.allow_extractive_grounded_fallback;
  }
  if (updates.auth_rate_limit_per_minute !== undefined) {
    const v = clampInt(updates.auth_rate_limit_per_minute, 5, 500);
    if (v !== undefined) runtimeOverrides.auth_rate_limit_per_minute = v;
  }
  if (updates.api_rate_limit_per_minute !== undefined) {
    const v = clampInt(updates.api_rate_limit_per_minute, 20, 5000);
    if (v !== undefined) runtimeOverrides.api_rate_limit_per_minute = v;
  }

  return getRuntimeConfig();
}
