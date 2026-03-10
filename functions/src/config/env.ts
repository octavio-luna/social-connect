import dotenv from "dotenv";

if (process.env.NODE_ENV !== "production") {
  dotenv.config();
}

export type Platform = "facebook" | "instagram" | "whatsapp";

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 8080),
import * as dotenv from "dotenv";
import { logger } from "firebase-functions";

dotenv.config();

export type Platform = "facebook" | "instagram" | "whatsapp";

const requiredEnvVars = ["META_ACCESS_TOKEN", "META_PHONE_NUMBER_ID", "META_PAGE_ID"] as const;

requiredEnvVars.forEach((envVar) => {
  if (!process.env[envVar]) {
    logger.warn(`${envVar} is not set. Use placeholder values for local development only.`);
  }
});

export const env = {
  metaAccessToken: process.env.META_ACCESS_TOKEN ?? "META_ACCESS_TOKEN_PLACEHOLDER",
  metaPhoneNumberId: process.env.META_PHONE_NUMBER_ID ?? "META_PHONE_NUMBER_ID_PLACEHOLDER",
  metaPageId: process.env.META_PAGE_ID ?? "META_PAGE_ID_PLACEHOLDER",
  webhookVerifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN ?? "META_WEBHOOK_VERIFY_TOKEN_PLACEHOLDER",
  metaAppSecret: process.env.META_APP_SECRET,
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY,
} as const;
