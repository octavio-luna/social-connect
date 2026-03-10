import { Pool, type QueryResult, type QueryResultRow } from "pg";
import type { DatabaseHealth } from "./types";
import { getSqlConfig, hasSqlConfig } from "./config";

let pool: Pool | null = null;

export const getPool = (): Pool => {
  if (!pool) {
    const config = getSqlConfig();

    pool = new Pool({
      connectionString: config.connectionString,
      ssl: config.ssl ? { rejectUnauthorized: false } : false,
    });
  }

  return pool;
};

export const runSql = async <T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<QueryResult<T>> => {
  return getPool().query<T>(text, values);
};

export const checkSqlConnection = async (): Promise<DatabaseHealth> => {
  if (!hasSqlConfig()) {
    return {
      ok: false,
      latencyMs: 0,
      message: "DATABASE_URL is not configured",
    };
  }

  const startedAt = Date.now();

  try {
    await runSql("select 1");
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      message: error instanceof Error ? error.message : "Database connection failed",
    };
  }
};

export const closePool = async (): Promise<void> => {
  if (!pool) {
    return;
  }

  await pool.end();
  pool = null;
};
