import type { QueryResultRow } from "pg";
import { runSql } from "../platform/sql/client";

export type ChannelType = "whatsapp" | "facebook" | "instagram";

export interface CreateChannelConnectionInput {
  enterpriseId: string;
  channel: ChannelType;
  providerAccountId: string;
  providerPageId?: string;
  displayName?: string;
  metadata?: Record<string, unknown>;
  status?: "connected" | "disconnected" | "expired";
}

interface ChannelConnectionRow extends QueryResultRow {
  id: string;
  enterprise_id: string;
  channel: ChannelType;
  provider_account_id: string;
  provider_page_id: string | null;
  display_name: string | null;
  status: "connected" | "disconnected" | "expired";
  metadata: Record<string, unknown>;
  connected_at: string;
  disconnected_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChannelConnectionRef {
  id: string;
  enterprise_id: string;
  channel: ChannelType;
  provider_account_id: string;
  provider_page_id: string | null;
}

export interface ChannelConnectionWithDisplay extends ChannelConnectionRef {
  display_name: string | null;
}

export const createChannelConnection = async (
  input: CreateChannelConnectionInput,
): Promise<ChannelConnectionRow> => {
  const result = await runSql<ChannelConnectionRow>(
    `
      insert into channel_connections (
        enterprise_id,
        channel,
        provider_account_id,
        provider_page_id,
        display_name,
        status,
        metadata
      )
      values ($1, $2, $3, $4, $5, $6, $7::jsonb)
      on conflict on constraint channel_connections_unique_provider_per_enterprise
      do update set
        provider_page_id = excluded.provider_page_id,
        display_name = excluded.display_name,
        status = excluded.status,
        metadata = channel_connections.metadata || excluded.metadata,
        disconnected_at = null,
        updated_at = now()
      returning id,
        enterprise_id,
        channel,
        provider_account_id,
        provider_page_id,
        display_name,
        status,
        metadata,
        connected_at,
        disconnected_at,
        created_at,
        updated_at
    `,
    [
      input.enterpriseId,
      input.channel,
      input.providerAccountId,
      input.providerPageId ?? null,
      input.displayName ?? null,
      input.status ?? "connected",
      JSON.stringify(input.metadata ?? {}),
    ],
  );

  const row = result.rows[0];

  if (!row) {
    throw new Error("Failed to create channel connection");
  }

  return row;
};

export const findChannelConnectionByProviderAccount = async (
  channel: ChannelType,
  providerAccountId: string,
): Promise<ChannelConnectionRef | null> => {
  const result = await runSql<ChannelConnectionRef>(
    `
      select
        id,
        enterprise_id,
        channel,
        provider_account_id,
        provider_page_id
      from channel_connections
      where channel = $1
        and provider_account_id = $2
      order by created_at desc
      limit 1
    `,
    [channel, providerAccountId],
  );

  return result.rows[0] ?? null;
};

export const listChannelConnectionsForEnterprise = async (
  enterpriseId: string,
  channel?: ChannelType,
): Promise<ChannelConnectionWithDisplay[]> => {
  const values: unknown[] = [enterpriseId];
  let channelClause = "";

  if (channel) {
    values.push(channel);
    channelClause = "and channel = $2";
  }

  const result = await runSql<ChannelConnectionWithDisplay>(
    `
      select
        id,
        enterprise_id,
        channel,
        provider_account_id,
        provider_page_id,
        display_name
      from channel_connections
      where enterprise_id = $1
        ${channelClause}
        and status = 'connected'
      order by updated_at desc
    `,
    values,
  );

  return result.rows;
};
