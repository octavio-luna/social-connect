import { NextFunction, Request, Response } from "express";
import { Platform } from "../config/env";
import { logger } from "../config/logger";
import { FirestoreService } from "../services/firestoreService";
import { MetaMessagingService } from "../services/metaMessagingService";
import { SendMessageRequest } from "../types/messaging";
import { Request, Response, NextFunction } from "express";
import { logger } from "firebase-functions";
import type { Platform } from "../config/env";
import { FirestoreService } from "../services/firestoreService";
import { MetaMessagingService } from "../services/metaMessagingService";
import type { SendMessageRequest } from "../types/messaging";

const firestoreService = new FirestoreService();
const metaMessagingService = new MetaMessagingService();

const SUPPORTED_PLATFORMS: Platform[] = ["facebook", "instagram", "whatsapp"];

const isValidMessagePayload = (body: unknown): body is SendMessageRequest => {
const supportedPlatforms: Platform[] = ["facebook", "instagram", "whatsapp"];

const isSendMessageRequest = (body: unknown): body is SendMessageRequest => {
  if (!body || typeof body !== "object") {
    return false;
  }

  const payload = body as Record<string, unknown>;

  return (
    typeof payload.platform === "string" &&
    SUPPORTED_PLATFORMS.includes(payload.platform as Platform) &&
  return (
    typeof payload.platform === "string" &&
    supportedPlatforms.includes(payload.platform as Platform) &&
    typeof payload.recipientId === "string" &&
    payload.recipientId.trim().length > 0 &&
    typeof payload.message === "string" &&
    payload.message.trim().length > 0
  );
};

export const sendMessage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!isValidMessagePayload(req.body)) {
    if (!isSendMessageRequest(req.body)) {
      res.status(400).json({
        error: "Invalid payload",
        expected: {
          platform: "facebook | instagram | whatsapp",
          recipientId: "string",
          message: "string",
        },
      });
      return;
    }

    const payload = req.body;
    const { metaMessageId } = await metaMessagingService.sendMessage(payload);
    await firestoreService.saveOutgoingMessage(payload, "sent", metaMessageId);

    res.status(200).json({
      success: true,
      status: "sent",
      metaMessageId: metaMessageId ?? null,
    });
  } catch (error) {
    logger.error("Failed to process POST /api/messages", { error });

    if (isValidMessagePayload(req.body)) {
    const result = await metaMessagingService.sendMessage(payload);
    await firestoreService.saveOutgoingMessage(payload, "sent", result.metaMessageId);

    res.status(200).json({ success: true, metaMessageId: result.metaMessageId ?? null });
  } catch (error) {
    logger.error("Failed to send outgoing message", { error });

    if (isSendMessageRequest(req.body)) {
      await firestoreService.saveOutgoingMessage(req.body, "failed");
    }

    next(error);
  }
};
