import { runSql } from "../platform/sql/client";
import type { QueryResultRow } from "pg";

export interface UpsertCredentialSecretInput {
  enterpriseId: string;
  channelConnectionId: string;
  accessTokenCiphertext: string;
  refreshTokenCiphertext?: string;
  encryptionKeyId: string;
  tokenExpiresAt?: string;
}

interface CredentialSecretRow extends QueryResultRow {
  channel_connection_id: string;
  access_token_ciphertext: string;
  token_expires_at: string | null;
}

export const upsertCredentialSecret = async (
  input: UpsertCredentialSecretInput,
): Promise<void> => {
  await runSql(
    `
      insert into credential_secrets (
        enterprise_id,
        channel_connection_id,
        access_token_ciphertext,
        refresh_token_ciphertext,
        encryption_key_id,
        token_expires_at,
        last_rotated_at
      )
      values ($1, $2, $3, $4, $5, $6, now())
      on conflict (channel_connection_id)
      do update set
        access_token_ciphertext = excluded.access_token_ciphertext,
        refresh_token_ciphertext = excluded.refresh_token_ciphertext,
        encryption_key_id = excluded.encryption_key_id,
        token_expires_at = excluded.token_expires_at,
        last_rotated_at = now()
    `,
    [
      input.enterpriseId,
      input.channelConnectionId,
      input.accessTokenCiphertext,
      input.refreshTokenCiphertext ?? null,
      input.encryptionKeyId,
      input.tokenExpiresAt ?? null,
    ],
  );
};

export const getCredentialSecretByConnectionId = async (
  channelConnectionId: string,
): Promise<CredentialSecretRow | null> => {
  const result = await runSql<CredentialSecretRow>(
    `
      select
        channel_connection_id,
        access_token_ciphertext,
        token_expires_at
      from credential_secrets
      where channel_connection_id = $1
      limit 1
    `,
    [channelConnectionId],
  );

  return result.rows[0] ?? null;
};
