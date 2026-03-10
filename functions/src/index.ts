// Deprecated entrypoint intentionally left blank.
// Use src/server.ts for the App Hosting-compatible Express server.
import { onRequest } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import "./config/env";
import "./config/firebase";
import app from "./app";

logger.info("Initializing messaging backend functions.");

export const api = onRequest(
  {
    region: "us-central1",
    memory: "256MiB",
    timeoutSeconds: 60,
  },
  app,
);
