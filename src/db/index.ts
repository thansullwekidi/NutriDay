import path from "path";
import fs from "fs";
import { drizzle as drizzlePg, NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";
import { INIT_SCHEMA_SQL } from "./sql-init";

export type AppDb = NodePgDatabase<typeof schema>;

type GlobalDbState = {
  db?: AppDb;
  pglite?: PGlite;
  pool?: Pool;
  initialized?: Promise<void>;
};

const globalForDb = globalThis as unknown as { __nutridayDb?: GlobalDbState };
if (!globalForDb.__nutridayDb) {
  globalForDb.__nutridayDb = {};
}

function getDatabaseUrl(): string {
  return process.env.DATABASE_URL || "pglite://./data/nutriday-pg";
}

function isRemotePostgres(url: string): boolean {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

function needsSsl(url: string): boolean {
  if (url.includes("sslmode=disable")) return false;
  if (url.includes("localhost") || url.includes("127.0.0.1")) return false;
  return true;
}

export function getDb(): AppDb {
  const state = globalForDb.__nutridayDb!;
  if (state.db) return state.db;

  const url = getDatabaseUrl();
  if (isRemotePostgres(url)) {
    const pool = new Pool({
      connectionString: url,
      max: process.env.VERCEL ? 5 : 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      ...(needsSsl(url) ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    state.pool = pool;
    state.db = drizzlePg(pool, { schema });
    return state.db;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL PostgreSQL (Supabase) wajib diisi pada Environment Variables Vercel."
    );
  }

  // Embedded PostgreSQL via PGlite for zero-config local development
  const rawPath = url.replace(/^pglite:\/\//, "");
  if (rawPath === "memory" || rawPath === ":memory:") {
    const client = new PGlite();
    state.pglite = client;
    state.db = drizzlePglite(client, { schema }) as unknown as AppDb;
    return state.db;
  }

  const resolvedDir = path.resolve(process.cwd(), rawPath);
  fs.mkdirSync(path.dirname(resolvedDir), { recursive: true });
  const client = new PGlite(resolvedDir);
  state.pglite = client;
  state.db = drizzlePglite(client, { schema }) as unknown as AppDb;
  return state.db;
}

export async function ensureDbReady(): Promise<AppDb> {
  const db = getDb();
  const state = globalForDb.__nutridayDb!;

  if (!state.initialized) {
    state.initialized = (async () => {
      if (state.pglite) {
        await state.pglite.waitReady;
        await state.pglite.exec(INIT_SCHEMA_SQL);
      } else if (state.pool && !process.env.VERCEL) {
        await state.pool.query(INIT_SCHEMA_SQL);
      }
    })();
  }

  await state.initialized;
  return db;
}

export async function closeDb(): Promise<void> {
  const state = globalForDb.__nutridayDb;
  if (!state) return;
  if (state.pglite) {
    await state.pglite.close();
  }
  if (state.pool) {
    await state.pool.end();
  }
  state.db = undefined;
  state.pglite = undefined;
  state.pool = undefined;
  state.initialized = undefined;
}
