import admin from "firebase-admin";
import { env } from "./env";
import { logger } from "./logger";

const privateKey = env.firebasePrivateKey?.replace(/\\n/g, "\n");

if (!admin.apps.length) {
  if (env.firebaseProjectId && env.firebaseClientEmail && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: env.firebaseProjectId,
        clientEmail: env.firebaseClientEmail,
        privateKey,
      }),
    });
    logger.info("Firebase Admin initialized with explicit service account env vars.");
  } else {
    admin.initializeApp();
    logger.warn("Firebase Admin initialized with default credentials. Ensure runtime identity has Firestore access.");
  }
import * as admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp();
}

export const db = admin.firestore();
export { admin };
