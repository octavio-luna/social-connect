export interface DatabaseHealth {
  ok: boolean;
  latencyMs: number;
  message?: string;
}

export interface SqlConfig {
  connectionString: string;
  ssl: boolean;
}
