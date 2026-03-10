import { admin, db } from "../config/firebase";
import { Platform } from "../config/env";
import { logger } from "../config/logger";
import { PersistedMessage, SendMessageRequest } from "../types/messaging";

const COLLECTION_NAME = "messages";

export class FirestoreService {
  async saveOutgoingMessage(payload: SendMessageRequest, status: "sent" | "failed", metaMessageId?: string): Promise<void> {
    const doc: PersistedMessage = {
import { logger } from "firebase-functions";
import { admin, db } from "../config/firebase";
import type { Platform } from "../config/env";
import type { MessageRecord, SendMessageRequest } from "../types/messaging";

const MESSAGES_COLLECTION = "messages";

export class FirestoreService {
  async saveOutgoingMessage(payload: SendMessageRequest, status: "sent" | "failed", metaMessageId?: string): Promise<void> {
    const doc: MessageRecord = {
      ...payload,
      status,
      direction: "outgoing",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      ...(metaMessageId ? { metaMessageId } : {}),
    };

    await db.collection(COLLECTION_NAME).add(doc);
    logger.info("Outgoing message persisted", { platform: payload.platform, recipientId: payload.recipientId, status });
    await db.collection(MESSAGES_COLLECTION).add(doc);
    logger.info("Stored outgoing message", { platform: payload.platform, recipientId: payload.recipientId, status });
  }

  async saveIncomingMessage(payload: {
    platform: Platform;
    recipientId: string;
    message: string;
    rawEvent: unknown;
  }): Promise<void> {
    const doc: PersistedMessage = {
    const doc: MessageRecord = {
      platform: payload.platform,
      recipientId: payload.recipientId,
      message: payload.message,
      status: "received",
      direction: "incoming",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      rawEvent: payload.rawEvent,
    };

    await db.collection(COLLECTION_NAME).add(doc);
    logger.info("Incoming message persisted", { platform: payload.platform, recipientId: payload.recipientId });
    await db.collection(MESSAGES_COLLECTION).add(doc);
    logger.info("Stored incoming message", { platform: payload.platform, recipientId: payload.recipientId });
  }
}
