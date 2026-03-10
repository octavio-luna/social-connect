import type { QueryResultRow } from "pg";
import { runSql } from "../platform/sql/client";
import type { ChannelType } from "./channelConnectionRepository";

export interface CreateWebhookEventInput {
  enterpriseId?: string;
  channel: ChannelType;
  deliveryId?: string;
  eventType: string;
  payload: Record<string, unknown>;
}

interface WebhookEventRow extends QueryResultRow {
  id: string;
  enterprise_id: string | null;
  channel: ChannelType;
  delivery_id: string | null;
  event_type: string;
  payload: Record<string, unknown>;
  processing_status: "pending" | "processed" | "failed";
  error_text: string | null;
  received_at: string;
  processed_at: string | null;
}

export interface WebhookEventRef {
  id: string;
}

export const createWebhookEvent = async (
  input: CreateWebhookEventInput,
): Promise<{ duplicate: boolean; event?: WebhookEventRow }> => {
  const result = await runSql<WebhookEventRow>(
    `
      insert into webhook_events (
        enterprise_id,
        channel,
        delivery_id,
        event_type,
        payload,
        processing_status
      )
      values ($1, $2, $3, $4, $5::jsonb, 'pending')
      on conflict (channel, delivery_id)
      where delivery_id is not null
      do nothing
      returning id,
        enterprise_id,
        channel,
        delivery_id,
        event_type,
        payload,
        processing_status,
        error_text,
        received_at,
        processed_at
    `,
    [
      input.enterpriseId ?? null,
      input.channel,
      input.deliveryId ?? null,
      input.eventType,
      JSON.stringify(input.payload),
    ],
  );

  if (result.rows.length === 0) {
    return { duplicate: true };
  }

  return {
    duplicate: false,
    event: result.rows[0],
  };
};

export const markWebhookEventProcessed = async (eventId: string): Promise<void> => {
  await runSql(
    `
      update webhook_events
      set processing_status = 'processed',
          processed_at = now(),
          error_text = null
      where id = $1
    `,
    [eventId],
  );
};

export const markWebhookEventFailed = async (eventId: string, errorText: string): Promise<void> => {
  await runSql(
    `
      update webhook_events
      set processing_status = 'failed',
          error_text = left($2, 2000)
      where id = $1
    `,
    [eventId, errorText],
  );
};
