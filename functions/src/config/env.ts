import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

const candidateEnvPaths = [
  path.resolve(__dirname, "../../.env.local"),
  path.resolve(__dirname, "../../.env"),
  path.resolve(process.cwd(), ".env.local"),
  path.resolve(process.cwd(), ".env"),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

const parseNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseBoolean = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) {
    return fallback;
  }

  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parseNumber(process.env.PORT, 8080),
  databaseUrl: process.env.DATABASE_URL ?? "",
  databaseSsl: parseBoolean(process.env.DATABASE_SSL, false),
  frontendAppUrl: process.env.FRONTEND_APP_URL ?? "http://localhost:9002",
  facebookAppId:  process.env.FACEBOOK_APP_ID ?? "",
  facebookAppSecret:  process.env.FACEBOOK_APP_SECRET ?? "",
  facebookRedirectUri:
    process.env.FACEBOOK_REDIRECT_URI ?? "http://localhost:8080/api/auth/facebook/callback",
  instagramRedirectUri:
    process.env.INSTAGRAM_REDIRECT_URI ?? "http://localhost:8080/api/auth/instagram/callback",
  credentialsEncryptionKeyId:
    process.env.CREDENTIALS_ENCRYPTION_KEY_ID ?? "local-dev-key",
};

export type EnvironmentConfig = typeof env;
