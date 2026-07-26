import "server-only";
import { QdrantClient } from "@qdrant/js-client-rest";
import { getQdrantEnv } from "@/lib/config/env";

let client: QdrantClient | undefined;

export function getQdrantClient(): QdrantClient {
  if (client) return client;
  const env = getQdrantEnv();
  client = new QdrantClient({ url: env.QDRANT_URL, apiKey: env.QDRANT_API_KEY, timeout: 15_000 });
  return client;
}
