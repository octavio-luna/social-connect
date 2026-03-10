import { Platform } from "../config/env";
import type { Platform } from "../config/env";

export interface SendMessageRequest {
  platform: Platform;
  recipientId: string;
  message: string;
}

export interface PersistedMessage {
  platform: Platform;
  recipientId: string;
  message: string;
  status: "sent" | "failed" | "received";
  direction: "outgoing" | "incoming";
  timestamp: FirebaseFirestore.FieldValue;
  metaMessageId?: string;
export interface MessageRecord extends SendMessageRequest {
  status: "sent" | "failed" | "received";
  timestamp: FirebaseFirestore.FieldValue;
  metaMessageId?: string;
  direction: "outgoing" | "incoming";
  rawEvent?: unknown;
}
