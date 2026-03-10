import { Router } from "express";
import {
  createChannelConnection,
  type ChannelType,
} from "../repositories/channelConnectionRepository";
import {
  createWebhookEvent,
  markWebhookEventFailed,
  markWebhookEventProcessed,
} from "../repositories/webhookRepository";
import { ingestInstagramWebhookPayload } from "../services/instagramWebhookIngestionService";

const integrationRoutes = Router();

const allowedChannels: ChannelType[] = ["whatsapp", "facebook", "instagram"];

const isChannel = (value: string): value is ChannelType => {
  return allowedChannels.includes(value as ChannelType);
};

integrationRoutes.post("/api/channel-connections", async (req, res, next) => {
  try {
    const body = req.body as {
      enterpriseId?: string;
      channel?: string;
      providerAccountId?: string;
      providerPageId?: string;
      displayName?: string;
      status?: "connected" | "disconnected" | "expired";
      metadata?: Record<string, unknown>;
    };

    if (!body.enterpriseId || !body.channel || !body.providerAccountId) {
      res.status(400).json({
        error: "Invalid payload",
        message: "enterpriseId, channel and providerAccountId are required",
      });
      return;
    }

    if (!isChannel(body.channel)) {
      res.status(400).json({
        error: "Invalid payload",
        message: "channel must be one of whatsapp, facebook, instagram",
      });
      return;
    }

    const row = await createChannelConnection({
      enterpriseId: body.enterpriseId,
      channel: body.channel,
      providerAccountId: body.providerAccountId,
      providerPageId: body.providerPageId,
      displayName: body.displayName,
      status: body.status,
      metadata: body.metadata,
    });

    res.status(201).json(row);
  } catch (error) {
    next(error);
  }
});

integrationRoutes.post("/api/webhooks/:channel", async (req, res, next) => {
  try {
    const channelParam = req.params.channel;
    if (!channelParam || !isChannel(channelParam)) {
      res.status(400).json({
        error: "Invalid path parameter",
        message: "channel must be one of whatsapp, facebook, instagram",
      });
      return;
    }

    const body = req.body as {
      enterpriseId?: string;
      deliveryId?: string;
      eventType?: string;
      payload?: Record<string, unknown>;
    };

    const payload = (body.payload ?? req.body) as Record<string, unknown>;
    const eventType = body.eventType ?? "raw_event";

    const result = await createWebhookEvent({
      enterpriseId: body.enterpriseId,
      channel: channelParam,
      deliveryId: body.deliveryId,
      eventType,
      payload,
    });

    if (result.duplicate) {
      res.status(202).json({
        accepted: true,
        duplicate: true,
      });
      return;
    }

    let ingestionSummary: Record<string, unknown> | undefined;

    if (channelParam === "instagram" && result.event?.id) {
      try {
        const summary = await ingestInstagramWebhookPayload(payload);
        ingestionSummary = {
          entriesProcessed: summary.entriesProcessed,
          entriesSkipped: summary.entriesSkipped,
          messagesInserted: summary.messagesInserted,
          commentsInserted: summary.commentsInserted,
        };
        await markWebhookEventProcessed(result.event.id);
      } catch (ingestionError) {
        await markWebhookEventFailed(
          result.event.id,
          ingestionError instanceof Error ? ingestionError.message : "Instagram ingestion failed",
        );
        throw ingestionError;
      }
    }

    res.status(202).json({
      accepted: true,
      duplicate: false,
      eventId: result.event?.id,
      ingestion: ingestionSummary,
    });
  } catch (error) {
    next(error);
  }
});

export default integrationRoutes;
