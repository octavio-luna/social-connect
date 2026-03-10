import {
  findChannelConnectionByProviderAccount,
  type ChannelConnectionRef,
} from "../repositories/channelConnectionRepository";
import {
  getOrCreateConversation,
  insertCommentEvent,
  insertMessage,
  upsertContact,
} from "../repositories/inboxRepository";

interface InstagramWebhookPayload {
  object?: string;
  entry?: Array<Record<string, unknown>>;
}

interface IngestionSummary {
  messagesInserted: number;
  commentsInserted: number;
  entriesProcessed: number;
  entriesSkipped: number;
}

const asRecord = (value: unknown): Record<string, unknown> | undefined => {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  return value as Record<string, unknown>;
};

const asArray = (value: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is Record<string, unknown> => Boolean(asRecord(item)));
};

const mapCommentEventType = (verb: string | undefined): "created" | "edited" | "deleted" | "replied" => {
  switch ((verb ?? "").toLowerCase()) {
  case "add":
    return "created";
  case "edited":
    return "edited";
  case "remove":
  case "delete":
  case "deleted":
    return "deleted";
  case "reply":
    return "replied";
  default:
    return "created";
  }
};

const toIsoFromTimestamp = (value: unknown): string | undefined => {
  if (typeof value === "number") {
    const milliseconds = value > 1_000_000_000_000 ? value : value * 1000;
    return new Date(milliseconds).toISOString();
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) {
      const milliseconds = parsed > 1_000_000_000_000 ? parsed : parsed * 1000;
      return new Date(milliseconds).toISOString();
    }
  }

  return undefined;
};

const connectionCache = new Map<string, ChannelConnectionRef | null>();

const resolveInstagramConnection = async (
  instagramAccountId: string,
): Promise<ChannelConnectionRef | null> => {
  if (connectionCache.has(instagramAccountId)) {
    return connectionCache.get(instagramAccountId) ?? null;
  }

  const connection = await findChannelConnectionByProviderAccount("instagram", instagramAccountId);
  connectionCache.set(instagramAccountId, connection);
  return connection;
};

const processMessagingEvents = async (
  entry: Record<string, unknown>,
  connection: ChannelConnectionRef,
): Promise<number> => {
  const messaging = asArray(entry.messaging);
  let insertedCount = 0;

  for (const event of messaging) {
    const sender = asRecord(event.sender);
    const recipient = asRecord(event.recipient);
    const message = asRecord(event.message);

    const senderId = typeof sender?.id === "string" ? sender.id : undefined;
    const recipientId = typeof recipient?.id === "string" ? recipient.id : undefined;
    const text = typeof message?.text === "string" ? message.text : undefined;
    const externalMessageId = typeof message?.mid === "string" ? message.mid : undefined;

    if (!senderId || !recipientId || !text) {
      continue;
    }

    const isEcho = message?.is_echo === true;
    const isInbound = recipientId === connection.provider_account_id && senderId !== connection.provider_account_id;
    const isOutbound = senderId === connection.provider_account_id || isEcho;

    if (!isInbound && !isOutbound) {
      continue;
    }

    const contactExternalId = isInbound ? senderId : recipientId;
    const contactId = await upsertContact({
      enterpriseId: connection.enterprise_id,
      channel: "instagram",
      externalUserId: contactExternalId,
      metadata: {
        source: "instagram_webhook",
      },
    });

    const conversationId = await getOrCreateConversation({
      enterpriseId: connection.enterprise_id,
      channelConnectionId: connection.id,
      contactId,
    });

    const sentAt = toIsoFromTimestamp(event.timestamp);

    const inserted = await insertMessage({
      enterpriseId: connection.enterprise_id,
      conversationId,
      channelConnectionId: connection.id,
      direction: isInbound ? "inbound" : "outbound",
      senderKind: isInbound ? "contact" : "system",
      senderId,
      content: text,
      externalMessageId,
      sentAt,
      rawPayload: event,
    });

    if (inserted.inserted) {
      insertedCount += 1;
    }
  }

  return insertedCount;
};

const processCommentChanges = async (
  entry: Record<string, unknown>,
  connection: ChannelConnectionRef,
): Promise<number> => {
  const changes = asArray(entry.changes);
  let insertedCount = 0;

  for (const change of changes) {
    const field = typeof change.field === "string" ? change.field : "";
    if (field !== "comments") {
      continue;
    }

    const value = asRecord(change.value);
    if (!value) {
      continue;
    }

    const externalCommentId = typeof value.id === "string" ? value.id : undefined;
    if (!externalCommentId) {
      continue;
    }

    const from = asRecord(value.from);
    const media = asRecord(value.media);

    const eventTs =
      toIsoFromTimestamp(value.created_time) ??
      toIsoFromTimestamp(entry.time) ??
      new Date().toISOString();

    await insertCommentEvent({
      enterpriseId: connection.enterprise_id,
      channelConnectionId: connection.id,
      externalCommentId,
      externalParentCommentId:
        typeof value.parent_id === "string" ? value.parent_id : undefined,
      externalMediaId:
        (typeof value.media_id === "string" ? value.media_id : undefined) ??
        (typeof media?.id === "string" ? media.id : undefined),
      authorExternalId: typeof from?.id === "string" ? from.id : undefined,
      body: typeof value.text === "string" ? value.text : undefined,
      eventType: mapCommentEventType(typeof value.verb === "string" ? value.verb : undefined),
      eventTs,
      rawPayload: change,
    });

    insertedCount += 1;
  }

  return insertedCount;
};

export const ingestInstagramWebhookPayload = async (
  payload: Record<string, unknown>,
): Promise<IngestionSummary> => {
  const normalizedPayload = payload as InstagramWebhookPayload;
  const entries = Array.isArray(normalizedPayload.entry) ? normalizedPayload.entry : [];

  let messagesInserted = 0;
  let commentsInserted = 0;
  let entriesProcessed = 0;
  let entriesSkipped = 0;

  for (const rawEntry of entries) {
    const entry = asRecord(rawEntry);
    if (!entry) {
      entriesSkipped += 1;
      continue;
    }

    const instagramAccountId = typeof entry.id === "string" ? entry.id : undefined;
    if (!instagramAccountId) {
      entriesSkipped += 1;
      continue;
    }

    const connection = await resolveInstagramConnection(instagramAccountId);
    if (!connection) {
      entriesSkipped += 1;
      continue;
    }

    entriesProcessed += 1;
    messagesInserted += await processMessagingEvents(entry, connection);
    commentsInserted += await processCommentChanges(entry, connection);
  }

  return {
    messagesInserted,
    commentsInserted,
    entriesProcessed,
    entriesSkipped,
  };
};
