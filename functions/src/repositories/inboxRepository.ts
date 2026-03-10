import type { QueryResultRow } from "pg";
import { runSql } from "../platform/sql/client";

interface ContactRow extends QueryResultRow {
  id: string;
}

interface ConversationRow extends QueryResultRow {
  id: string;
}

interface MessageRow extends QueryResultRow {
  id: string;
}

export interface UpsertContactInput {
  enterpriseId: string;
  channel: "facebook" | "instagram";
  externalUserId: string;
  displayName?: string;
  username?: string;
  profileImageUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface UpsertConversationInput {
  enterpriseId: string;
  channelConnectionId: string;
  contactId: string;
  subject?: string;
}

export interface InsertMessageInput {
  enterpriseId: string;
  conversationId: string;
  channelConnectionId: string;
  direction: "inbound" | "outbound";
  senderKind: "contact" | "agent" | "system";
  senderId: string;
  content: string;
  externalMessageId?: string;
  sentAt?: string;
  rawPayload?: Record<string, unknown>;
}

export interface InsertCommentEventInput {
  enterpriseId: string;
  channelConnectionId: string;
  externalCommentId: string;
  externalParentCommentId?: string;
  externalMediaId?: string;
  authorExternalId?: string;
  body?: string;
  eventType: "created" | "edited" | "deleted" | "replied";
  eventTs: string;
  rawPayload?: Record<string, unknown>;
}

export const upsertContact = async (input: UpsertContactInput): Promise<string> => {
  const result = await runSql<ContactRow>(
    `
      insert into contacts (
        enterprise_id,
        channel,
        external_user_id,
        display_name,
        username,
        profile_image_url,
        metadata
      )
      values ($1, $2, $3, $4, $5, $6, $7::jsonb)
      on conflict (enterprise_id, channel, external_user_id)
      do update set
        display_name = coalesce(excluded.display_name, contacts.display_name),
        username = coalesce(excluded.username, contacts.username),
        profile_image_url = coalesce(excluded.profile_image_url, contacts.profile_image_url),
        metadata = contacts.metadata || excluded.metadata
      returning id
    `,
    [
      input.enterpriseId,
      input.channel,
      input.externalUserId,
      input.displayName ?? null,
      input.username ?? null,
      input.profileImageUrl ?? null,
      JSON.stringify(input.metadata ?? {}),
    ],
  );

  const row = result.rows[0];
  if (!row) {
    throw new Error("Failed to upsert contact");
  }

  return row.id;
};

export const getOrCreateConversation = async (input: UpsertConversationInput): Promise<string> => {
  const existing = await runSql<ConversationRow>(
    `
      select id
      from conversations
      where enterprise_id = $1
        and channel_connection_id = $2
        and contact_id = $3
        and status in ('open', 'pending')
      order by updated_at desc
      limit 1
    `,
    [input.enterpriseId, input.channelConnectionId, input.contactId],
  );

  if (existing.rows[0]) {
    return existing.rows[0].id;
  }

  const created = await runSql<ConversationRow>(
    `
      insert into conversations (
        enterprise_id,
        channel_connection_id,
        contact_id,
        status,
        subject
      )
      values ($1, $2, $3, 'open', $4)
      returning id
    `,
    [input.enterpriseId, input.channelConnectionId, input.contactId, input.subject ?? null],
  );

  const row = created.rows[0];
  if (!row) {
    throw new Error("Failed to create conversation");
  }

  return row.id;
};

export const insertMessage = async (input: InsertMessageInput): Promise<{ inserted: boolean; id?: string }> => {
  const result = await runSql<MessageRow>(
    `
      insert into messages (
        enterprise_id,
        conversation_id,
        channel_connection_id,
        direction,
        sender_kind,
        sender_id,
        content,
        external_message_id,
        sent_at,
        raw_payload
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, coalesce($9::timestamptz, now()), $10::jsonb)
      on conflict (enterprise_id, external_message_id)
      where external_message_id is not null
      do nothing
      returning id
    `,
    [
      input.enterpriseId,
      input.conversationId,
      input.channelConnectionId,
      input.direction,
      input.senderKind,
      input.senderId,
      input.content,
      input.externalMessageId ?? null,
      input.sentAt ?? null,
      JSON.stringify(input.rawPayload ?? {}),
    ],
  );

  const inserted = Boolean(result.rows[0]);

  if (inserted) {
    await runSql(
      `
        update conversations
        set last_message_at = coalesce($2::timestamptz, now())
        where id = $1
      `,
      [input.conversationId, input.sentAt ?? null],
    );
  }

  return {
    inserted,
    id: result.rows[0]?.id,
  };
};

export const insertCommentEvent = async (input: InsertCommentEventInput): Promise<void> => {
  await runSql(
    `
      insert into comment_events (
        enterprise_id,
        channel_connection_id,
        external_comment_id,
        external_parent_comment_id,
        external_media_id,
        author_external_id,
        body,
        event_type,
        event_ts,
        raw_payload
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, $10::jsonb)
    `,
    [
      input.enterpriseId,
      input.channelConnectionId,
      input.externalCommentId,
      input.externalParentCommentId ?? null,
      input.externalMediaId ?? null,
      input.authorExternalId ?? null,
      input.body ?? null,
      input.eventType,
      input.eventTs,
      JSON.stringify(input.rawPayload ?? {}),
    ],
  );
};

interface InboxConversationRow extends QueryResultRow {
  conversation_id: string;
  channel: "facebook" | "instagram";
  status: "open" | "pending" | "closed";
  contact_display_name: string | null;
  contact_username: string | null;
  contact_external_user_id: string;
  contact_profile_image_url: string | null;
  subject: string | null;
  last_message_at: string | null;
  created_at: string;
  assigned_agent_name: string | null;
  channel_display_name: string | null;
  channel_provider_account_id: string;
}

interface InboxMessageRow extends QueryResultRow {
  id: string;
  conversation_id: string;
  direction: "inbound" | "outbound";
  sender_kind: "contact" | "agent" | "system";
  sender_id: string;
  content: string;
  sent_at: string;
}

export interface InboxConversationRecord {
  id: string;
  channel: "facebook" | "instagram";
  status: "open" | "pending" | "closed";
  customerName: string;
  customerExternalId: string;
  customerProfileImageUrl: string | null;
  subject: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  agentName: string | null;
  channelDisplayName: string | null;
  channelProviderAccountId: string;
  messages: Array<{
    id: string;
    direction: "inbound" | "outbound";
    senderKind: "contact" | "agent" | "system";
    senderId: string;
    content: string;
    sentAt: string;
  }>;
}

export const getInboxConversations = async (
  enterpriseId: string,
  limit = 30,
): Promise<InboxConversationRecord[]> => {
  const conversationsResult = await runSql<InboxConversationRow>(
    `
      select
        c.id as conversation_id,
        c.status,
        c.subject,
        c.last_message_at,
        c.created_at,
        cc.channel,
        cc.display_name as channel_display_name,
        cc.provider_account_id as channel_provider_account_id,
        ct.display_name as contact_display_name,
        ct.username as contact_username,
        ct.external_user_id as contact_external_user_id,
        ct.profile_image_url as contact_profile_image_url,
        eu.display_name as assigned_agent_name
      from conversations c
      join contacts ct on ct.id = c.contact_id
      left join channel_connections cc on cc.id = c.channel_connection_id
      left join enterprise_users eu on eu.id = c.assigned_user_id
      where c.enterprise_id = $1
      order by coalesce(c.last_message_at, c.created_at) desc
      limit $2
    `,
    [enterpriseId, limit],
  );

  const conversationIds = conversationsResult.rows.map((row) => row.conversation_id);
  if (conversationIds.length === 0) {
    return [];
  }

  const messagesResult = await runSql<InboxMessageRow>(
    `
      select
        id,
        conversation_id,
        direction,
        sender_kind,
        sender_id,
        content,
        sent_at
      from messages
      where enterprise_id = $1
        and conversation_id = any($2::uuid[])
      order by sent_at asc
    `,
    [enterpriseId, conversationIds],
  );

  const messagesByConversation = new Map<string, InboxConversationRecord["messages"]>();
  for (const row of messagesResult.rows) {
    const existing = messagesByConversation.get(row.conversation_id) ?? [];
    existing.push({
      id: row.id,
      direction: row.direction,
      senderKind: row.sender_kind,
      senderId: row.sender_id,
      content: row.content,
      sentAt: row.sent_at,
    });
    messagesByConversation.set(row.conversation_id, existing);
  }

  return conversationsResult.rows.map((row) => ({
    id: row.conversation_id,
    channel: row.channel,
    status: row.status,
    customerName:
      row.contact_display_name ?? row.contact_username ?? row.contact_external_user_id,
    customerExternalId: row.contact_external_user_id,
    customerProfileImageUrl: row.contact_profile_image_url,
    subject: row.subject,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    agentName: row.assigned_agent_name,
    channelDisplayName: row.channel_display_name,
    channelProviderAccountId: row.channel_provider_account_id,
    messages: messagesByConversation.get(row.conversation_id) ?? [],
  }));
};
