import { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";
import { Request, Response, NextFunction } from "express";
import { logger } from "firebase-functions";
import { FirestoreService } from "../services/firestoreService";
import { WebhookService } from "../services/webhookService";

const webhookService = new WebhookService();
const firestoreService = new FirestoreService();

interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

interface IncomingMessage {
interface ParsedIncomingMessage {
  platform: "facebook" | "instagram" | "whatsapp";
  recipientId: string;
  message: string;
}

const parseIncomingMessages = (payload: Record<string, unknown>): IncomingMessage[] => {
  const messages: IncomingMessage[] = [];

  if (payload.object === "whatsapp_business_account") {
    const entries = (payload.entry as Array<Record<string, unknown>> | undefined) ?? [];

const parseIncomingMessages = (event: Record<string, unknown>): ParsedIncomingMessage[] => {
  const parsedMessages: ParsedIncomingMessage[] = [];
  const objectType = event.object;

  if (objectType === "whatsapp_business_account") {
    const entries = (event.entry as Array<Record<string, unknown>> | undefined) ?? [];
    entries.forEach((entry) => {
      const changes = (entry.changes as Array<Record<string, unknown>> | undefined) ?? [];
      changes.forEach((change) => {
        const value = change.value as Record<string, unknown> | undefined;
        const incoming = (value?.messages as Array<Record<string, unknown>> | undefined) ?? [];

        incoming.forEach((item) => {
          const from = item.from;
          const text = (item.text as Record<string, unknown> | undefined)?.body;

          if (typeof from === "string" && typeof text === "string") {
            messages.push({
              platform: "whatsapp",
              recipientId: from,
              message: text,
            });
          }
        });
      });
    });
  }

  if (payload.object === "page" || payload.object === "instagram") {
    const platform = payload.object === "instagram" ? "instagram" : "facebook";
    const entries = (payload.entry as Array<Record<string, unknown>> | undefined) ?? [];

    entries.forEach((entry) => {
      const events = (entry.messaging as Array<Record<string, unknown>> | undefined) ?? [];
      events.forEach((event) => {
        const senderId = (event.sender as Record<string, unknown> | undefined)?.id;
        const text = (event.message as Record<string, unknown> | undefined)?.text;

        if (typeof senderId === "string" && typeof text === "string") {
          messages.push({
            platform,
            recipientId: senderId,
            message: text,
          });
        }
      });
    });
  }

  return messages;
        const messages = (value?.messages as Array<Record<string, unknown>> | undefined) ?? [];
        messages.forEach((message) => {
          const from = message.from;
          const textBody = (message.text as Record<string, unknown> | undefined)?.body;
          if (typeof from === "string" && typeof textBody === "string") {
            parsedMessages.push({
              platform: "whatsapp",
              recipientId: from,
              message: textBody,
            });
          }
        });
      });
    });
  }

  if (objectType === "page" || objectType === "instagram") {
    const platform = objectType === "instagram" ? "instagram" : "facebook";
    const entries = (event.entry as Array<Record<string, unknown>> | undefined) ?? [];

    entries.forEach((entry) => {
      const messagingEvents = (entry.messaging as Array<Record<string, unknown>> | undefined) ?? [];
      messagingEvents.forEach((messagingEvent) => {
        const senderId = (messagingEvent.sender as Record<string, unknown> | undefined)?.id;
        const textBody = ((messagingEvent.message as Record<string, unknown> | undefined)?.text);

        if (typeof senderId === "string" && typeof textBody === "string") {
          parsedMessages.push({
            platform,
            recipientId: senderId,
            message: textBody,
          });
        }
      });
    });
  }

  return parsedMessages;
};

export const verifyWebhook = (req: Request, res: Response): void => {
  const mode = req.query["hub.mode"] as string | undefined;
  const verifyToken = req.query["hub.verify_token"] as string | undefined;
  const challenge = req.query["hub.challenge"] as string | undefined;

  if (webhookService.isVerificationValid(mode, verifyToken) && challenge) {
    logger.info("Webhook verification succeeded.");
  const token = req.query["hub.verify_token"] as string | undefined;
  const challenge = req.query["hub.challenge"] as string | undefined;

  if (webhookService.isVerificationValid(mode, token) && challenge) {
    logger.info("Webhook verified successfully.");
    res.status(200).send(challenge);
    return;
  }

  logger.warn("Webhook verification failed.", { mode });
  res.sendStatus(403);
};

export const receiveWebhook = async (req: RequestWithRawBody, res: Response, next: NextFunction): Promise<void> => {
  try {
    const signatureHeader = req.header("x-hub-signature-256") ?? undefined;

    if (!webhookService.isSignatureValid(signatureHeader, req.rawBody)) {
  logger.warn("Webhook verification failed", { mode });
  res.sendStatus(403);
};

interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

export const receiveWebhook = async (req: RequestWithRawBody, res: Response, next: NextFunction): Promise<void> => {
  try {
    const signatureHeader = req.header("x-hub-signature-256") ?? undefined;
    const rawBody = req.rawBody;

    if (!webhookService.isSignatureValid(signatureHeader, rawBody)) {
      logger.warn("Webhook signature validation failed.");
      res.sendStatus(401);
      return;
    }

    const payload = req.body as Record<string, unknown>;
    logger.info("Incoming webhook payload received.", payload);

    const incomingMessages = parseIncomingMessages(payload);
    await Promise.all(
      incomingMessages.map((message) => firestoreService.saveIncomingMessage({ ...message, rawEvent: payload })),
    );
    logger.info("Incoming webhook event", payload);

    const incomingMessages = parseIncomingMessages(payload);
    await Promise.all(incomingMessages.map((message) =>
      firestoreService.saveIncomingMessage({ ...message, rawEvent: payload })
    ));

    res.sendStatus(200);
  } catch (error) {
    next(error);
  }
};
