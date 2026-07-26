import "server-only";
import { z } from "zod";
import { AppError } from "@/lib/errors/app-error";

const nonPlaceholder = z.string().min(1).refine(
  (value) => !value.includes("replace_me") && !value.startsWith("your-"),
  "A real configuration value is required",
);

const firebaseAdminEnvSchema = z.object({
  FIREBASE_ADMIN_PROJECT_ID: nonPlaceholder,
  FIREBASE_ADMIN_CLIENT_EMAIL: z.email(),
  FIREBASE_ADMIN_PRIVATE_KEY: nonPlaceholder,
  FIREBASE_STORAGE_BUCKET: nonPlaceholder,
});

const qdrantEnvSchema = z.object({
  QDRANT_URL: z.url(),
  QDRANT_API_KEY: nonPlaceholder,
  QDRANT_COLLECTION_NAME: z.string().min(1).default("document_chunks"),
});

const openRouterEnvSchema = z.object({
  OPENROUTER_API_KEY: nonPlaceholder,
  OPENROUTER_MODEL: z.string().min(1),
  OPENROUTER_BASE_URL: z.url().default("https://openrouter.ai/api/v1"),
});

const embeddingEnvSchema = z.object({
  EMBEDDING_API_KEY: nonPlaceholder,
  EMBEDDING_MODEL: z.string().min(1),
  EMBEDDING_BASE_URL: z.url(),
  EMBEDDING_DIMENSION: z.coerce.number().int().positive(),
  EMBEDDING_MAX_INPUT_CHARS: z.coerce.number().int().positive().default(16000),
});

const ragEnvSchema = z.object({
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().default(20),
  CHUNK_SIZE_TOKENS: z.coerce.number().int().positive().default(1000),
  CHUNK_OVERLAP_TOKENS: z.coerce.number().int().nonnegative().default(150),
  RETRIEVAL_TOP_K: z.coerce.number().int().min(1).max(20).default(6),
  RETRIEVAL_MIN_SCORE: z.coerce.number().min(0).max(1).default(0.7),
  EMBEDDING_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(32),
  CHAT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(20),
  UPLOAD_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  PROCESS_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
}).refine((env) => env.CHUNK_OVERLAP_TOKENS < env.CHUNK_SIZE_TOKENS, {
  message: "CHUNK_OVERLAP_TOKENS must be smaller than CHUNK_SIZE_TOKENS",
  path: ["CHUNK_OVERLAP_TOKENS"],
});

type SchemaCache = Map<z.ZodType, unknown>;
const cache: SchemaCache = new Map();

function parseEnv<T>(schema: z.ZodType<T>, service: string): T {
  const cached = cache.get(schema) as T | undefined;
  if (cached) return cached;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new AppError({
      code: "SERVER_CONFIG_INVALID",
      userMessage: "The server is missing required configuration.",
      statusCode: 503,
      cause: result.error,
      metadata: { service, invalidFieldCount: result.error.issues.length },
    });
  }
  cache.set(schema, result.data);
  return result.data;
}

export const getFirebaseAdminEnv = () => parseEnv(firebaseAdminEnvSchema, "firebase_admin");
export const getQdrantEnv = () => parseEnv(qdrantEnvSchema, "qdrant");
export const getOpenRouterEnv = () => parseEnv(openRouterEnvSchema, "openrouter");
export const getEmbeddingEnv = () => parseEnv(embeddingEnvSchema, "embedding");
export const getRagEnv = () => parseEnv(ragEnvSchema, "rag");
