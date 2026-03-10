import { env } from "../../config/env";
import type { SqlConfig } from "./types";

export const getSqlConfig = (): SqlConfig => {
  return {
    connectionString: env.databaseUrl,
    ssl: env.databaseSsl,
  };
};

export const hasSqlConfig = (): boolean => {
  return getSqlConfig().connectionString.length > 0;
};
