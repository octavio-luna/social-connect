export type Platform = "facebook" | "instagram" | "whatsapp";

export interface SendMessageRequest {
  platform: Platform;
  recipientId: string;
  message: string;
}

export interface MessageRecord extends SendMessageRequest {
  status: "sent" | "failed" | "received";
  direction: "outgoing" | "incoming";
  timestamp: string;
  metaMessageId?: string;
  rawEvent?: unknown;
}
