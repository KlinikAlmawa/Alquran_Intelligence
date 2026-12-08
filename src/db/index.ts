import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const TRANSIENT_PG_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'ENOTFOUND',
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now (Cloud SQL waking / starting)
  '08000', // connection_exception
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08003', // connection_does_not_exist
  '08006', // connection_failure
]);

function isValidPostgresUrl(raw?: string): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!/^postgres(ql)?:\/\/.+/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && parsed.hostname !== 'base');
  } catch {
    return false;
  }
}

function parseValidPort(raw?: string): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const n = Number.parseInt(trimmed, 10);
  return n >= 1 && n <= 65535 ? n : undefined;
}

function buildPoolConfig(): PoolConfig {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const host = process.env.SQL_HOST?.trim() || process.env.PGHOST?.trim();
  const port = parseValidPort(process.env.SQL_PORT) ?? parseValidPort(process.env.PGPORT);
  const user =
    process.env.SQL_USER?.trim() ||
    process.env.SQL_ADMIN_USER?.trim() ||
    process.env.PGUSER?.trim();
  const password =
    process.env.SQL_PASSWORD ??
    process.env.SQL_ADMIN_PASSWORD ??
    process.env.PGPASSWORD;
  const database =
    process.env.SQL_DB_NAME?.trim() || process.env.PGDATABASE?.trim();

  const hasCloudSqlParams = Boolean(
    host &&
      host !== 'SQL_HOST' &&
      user &&
      user !== 'SQL_USER' &&
      database &&
      database !== 'SQL_DB_NAME'
  );

  const hasValidDbUrl = isValidPostgresUrl(databaseUrl);

  const useSsl =
    !host?.startsWith('/') &&
    (process.env.DB_SSL === 'true' ||
      process.env.PGSSLMODE === 'require' ||
      (hasValidDbUrl && /sslmode=require/i.test(databaseUrl!)));

  const baseConfig: PoolConfig = {
    max: 10,
    connectionTimeoutMillis: 30000,
    idleTimeoutMillis: 30000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  };

  // Prefer explicit Cloud SQL parameters when configured (avoids malformed placeholder DATABASE_URL)
  if (hasCloudSqlParams) {
    const isSocket = host!.startsWith('/');
    return {
      ...baseConfig,
      host,
      ...(isSocket ? {} : { port: port ?? 5432 }),
      user,
      password,
      database,
    };
  }

  if (hasValidDbUrl) {
    return {
      ...baseConfig,
      connectionString: databaseUrl,
    };
  }

  console.warn(
    '[DB] Konfigurasi koneksi PostgreSQL belum lengkap (SQL_HOST/SQL_USER/SQL_DB_NAME atau DATABASE_URL valid belum disetel).'
  );

  return {
    ...baseConfig,
    host,
    ...(port ? { port } : {}),
    user,
    password,
    database,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    const config = buildPoolConfig();
    global._postgresPool = new Pool(config);

    global._postgresPool.on('error', (err) => {
      console.error('[DB] Unexpected error on idle PostgreSQL pool client:', err.message);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });

export function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { code?: string; message?: string; cause?: unknown };
  const code = errObj.code || '';
  const msg = errObj.message || '';

  if (TRANSIENT_PG_CODES.has(code)) return true;
  if (
    /Connection terminated unexpectedly|timeout exceeded when trying to connect|Client has encountered a connection error|ECONNRESET|ETIMEDOUT|ECONNREFUSED|terminating connection/i.test(
      msg
    )
  ) {
    return true;
  }
  if (errObj.cause) return isTransientDbError(errObj.cause);
  return false;
}

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  label = 'db-query',
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const transient = isTransientDbError(error);
      const errCode = (error as { code?: string })?.code || 'UNKNOWN';
      const errMsg = (error as { message?: string })?.message || String(error);
      console.error(
        `[DB] ${label} failed (attempt ${attempt}/${maxAttempts}, code=${errCode}): ${errMsg}`
      );
      if (!transient || attempt === maxAttempts) {
        throw error;
      }
      const delayMs = attempt === 1 ? 450 : 1200;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  latencyMs: number;
  surahCount: number;
  verseCount: number;
  juzCount: number;
  errorCode?: string;
  errorMessage?: string;
}> {
  const startedAt = Date.now();
  try {
    await withDbRetry(() => pool.query('SELECT 1'), 'health-ping', 2);
    const countsResult = await pool.query<{
      surah_count: number;
      verse_count: number;
      juz_count: number;
    }>(`
      SELECT
        (SELECT count(*)::int FROM surahs) AS surah_count,
        (SELECT count(*)::int FROM verses) AS verse_count,
        (SELECT count(DISTINCT juz_number)::int FROM verses) AS juz_count
    `);
    const row = countsResult.rows[0];
    return {
      connected: true,
      latencyMs: Date.now() - startedAt,
      surahCount: row?.surah_count ?? 0,
      verseCount: row?.verse_count ?? 0,
      juzCount: row?.juz_count ?? 0,
    };
  } catch (error) {
    const errObj = error as { code?: string; message?: string };
    return {
      connected: false,
      latencyMs: Date.now() - startedAt,
      surahCount: 0,
      verseCount: 0,
      juzCount: 0,
      errorCode: errObj?.code || 'DB_CONNECTION_ERROR',
      errorMessage: errObj?.message || 'Tidak dapat terhubung ke server PostgreSQL.',
    };
  }
}
