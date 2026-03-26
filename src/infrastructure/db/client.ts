import { Pool } from "pg";

import { env } from "@/src/lib/env";

let pool: Pool | null = null;

export function getDbPool(): Pool {
  if (!env.databaseUrl) {
    throw new Error("DATABASE_URL is required for postgres storage mode.");
  }

  if (!pool) {
    pool = new Pool({
      connectionString: env.databaseUrl,
    });
  }

  return pool;
}
