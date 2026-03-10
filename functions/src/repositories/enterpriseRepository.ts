import type { QueryResultRow } from "pg";
import { runSql } from "../platform/sql/client";

export interface CreateEnterpriseInput {
  name: string;
  slug: string;
  ownerAuthUserId?: string;
  ownerEmail?: string;
  ownerDisplayName?: string;
}

interface EnterpriseRow extends QueryResultRow {
  id: string;
  slug: string;
  name: string;
  status: "active" | "suspended";
  created_at: string;
  updated_at: string;
}

interface EnterpriseUserRow extends QueryResultRow {
  id: string;
  enterprise_id: string;
  auth_user_id: string;
  email: string;
  display_name: string | null;
  role: "owner" | "admin" | "agent";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateEnterpriseResult {
  enterprise: EnterpriseRow;
  ownerUser?: EnterpriseUserRow;
}

export const findEnterpriseIdByAuthUserId = async (
  authUserId: string,
): Promise<string | null> => {
  const result = await runSql<{ enterprise_id: string }>(
    `
      select enterprise_id
      from enterprise_users
      where auth_user_id = $1
      order by created_at asc
      limit 1
    `,
    [authUserId],
  );

  return result.rows[0]?.enterprise_id ?? null;
};

export const createEnterprise = async (
  input: CreateEnterpriseInput,
): Promise<CreateEnterpriseResult> => {
  const enterpriseInsert = await runSql<EnterpriseRow>(
    `
      insert into enterprises (name, slug)
      values ($1, $2)
      returning id, slug, name, status, created_at, updated_at
    `,
    [input.name, input.slug],
  );

  const enterprise = enterpriseInsert.rows[0];

  if (!enterprise) {
    throw new Error("Failed to create enterprise");
  }

  const shouldCreateOwner = Boolean(input.ownerAuthUserId);

  if (!shouldCreateOwner) {
    return { enterprise };
  }

  const ownerInsert = await runSql<EnterpriseUserRow>(
    `
      insert into enterprise_users (
        enterprise_id,
        auth_user_id,
        email,
        display_name,
        role
      )
      values ($1, $2, $3, $4, 'owner')
      returning id, enterprise_id, auth_user_id, email, display_name, role, is_active, created_at, updated_at
    `,
    [
      enterprise.id,
      input.ownerAuthUserId,
      input.ownerEmail ?? `${input.ownerAuthUserId}@placeholder.local`,
      input.ownerDisplayName ?? null,
    ],
  );

  return {
    enterprise,
    ownerUser: ownerInsert.rows[0],
  };
};
