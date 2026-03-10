import crypto from "node:crypto";
import { Router } from "express";
import { env } from "../config/env";
import { createChannelConnection } from "../repositories/channelConnectionRepository";
import { upsertCredentialSecret } from "../repositories/credentialSecretRepository";
import {
  createEnterprise,
  findEnterpriseIdByAuthUserId,
} from "../repositories/enterpriseRepository";

const authRoutes = Router();

interface FacebookTokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

interface FacebookPage {
  id: string;
  name: string;
  access_token?: string;
  instagram_business_account?: {
    id: string;
    username?: string;
    name?: string;
    profile_picture_url?: string;
  };
}

interface FacebookPagesResponse {
  data: FacebookPage[];
}

interface OAuthState {
  enterpriseId: string;
  ownerEmail?: string;
  ownerDisplayName?: string;
  nonce: string;
  ts: number;
}

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isUuid = (value: string): boolean => uuidRegex.test(value);

const slugify = (value: string): string => {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
};

const resolveEnterpriseDbId = async (state: OAuthState): Promise<string | null> => {
  if (isUuid(state.enterpriseId)) {
    return state.enterpriseId;
  }

  const existingEnterpriseId = await findEnterpriseIdByAuthUserId(state.enterpriseId);
  if (existingEnterpriseId) {
    return existingEnterpriseId;
  }

  const fallbackName = state.ownerDisplayName?.trim() || "My Company";
  const fallbackSlugBase = slugify(`${fallbackName}-${state.enterpriseId.slice(0, 8)}`) ||
    `company-${state.enterpriseId.slice(0, 8)}`;
  const uniqueSlug = `${fallbackSlugBase}-${crypto.randomUUID().slice(0, 6)}`;

  const created = await createEnterprise({
    name: fallbackName,
    slug: uniqueSlug,
    ownerAuthUserId: state.enterpriseId,
    ownerEmail: state.ownerEmail,
    ownerDisplayName: state.ownerDisplayName,
  });

  return created.enterprise.id;
};

const ensureFacebookOAuthConfig = (): void => {
  if (!env.facebookAppId || !env.facebookAppSecret || !env.facebookRedirectUri) {
    throw new Error("Facebook OAuth is not configured");
  }
};

const ensureInstagramOAuthConfig = (): void => {
  if (!env.facebookAppId || !env.facebookAppSecret || !env.instagramRedirectUri) {
    throw new Error("Instagram OAuth is not configured");
  }
};

const encodeState = (value: OAuthState): string => {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
};

const decodeState = (value: string): OAuthState => {
  const json = Buffer.from(value, "base64url").toString("utf8");
  return JSON.parse(json) as OAuthState;
};

const encryptForStorage = (token: string): string => {
  return Buffer.from(token, "utf8").toString("base64");
};

const buildFrontendResultUrl = (
  path: "/connect-facebook" | "/connect-instagram",
  status: "success" | "error",
  message: string,
  reason?: string,
): string => {
  const target = new URL(path, env.frontendAppUrl);
  target.searchParams.set("status", status);
  target.searchParams.set("message", message);
  if (reason) {
    target.searchParams.set("reason", reason);
  }
  return target.toString();
};

authRoutes.get("/api/auth/facebook/start", (req, res, next) => {
  try {
    ensureFacebookOAuthConfig();

    const enterpriseId = req.query.enterpriseId as string | undefined;
    const ownerEmail = req.query.ownerEmail as string | undefined;
    const ownerDisplayName = req.query.ownerDisplayName as string | undefined;
    if (!enterpriseId) {
      res.status(400).json({
        error: "Missing enterpriseId",
        message: "Query parameter enterpriseId is required",
      });
      return;
    }

    const state = encodeState({
      enterpriseId,
      ownerEmail,
      ownerDisplayName,
      nonce: crypto.randomUUID(),
      ts: Date.now(),
    });

    const url = new URL("https://www.facebook.com/v22.0/dialog/oauth");
    url.searchParams.set("client_id", env.facebookAppId);
    url.searchParams.set("redirect_uri", env.facebookRedirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set(
      "scope",
      [
        "pages_show_list",
        "pages_messaging",
        "pages_manage_metadata",
        "business_management",
      ].join(","),
    );
    url.searchParams.set("state", state);

    res.redirect(url.toString());
  } catch (error) {
    next(error);
  }
});

authRoutes.get("/api/auth/facebook/callback", async (req, res, next) => {
  try {
    ensureFacebookOAuthConfig();

    const code = req.query.code as string | undefined;
    const stateParam = req.query.state as string | undefined;
    const errorReason = req.query.error as string | undefined;

    if (errorReason) {
      res.redirect(buildFrontendResultUrl("/connect-facebook", "error", errorReason));
      return;
    }

    if (!code || !stateParam) {
      res.redirect(buildFrontendResultUrl("/connect-facebook", "error", "Missing code or state"));
      return;
    }

    const state = decodeState(stateParam);
    if (!state.enterpriseId) {
      res.redirect(buildFrontendResultUrl("/connect-facebook", "error", "Invalid state payload"));
      return;
    }

    const enterpriseDbId = await resolveEnterpriseDbId(state);
    if (!enterpriseDbId) {
      res.redirect(
        buildFrontendResultUrl(
          "/connect-facebook",
          "error",
          "Could not resolve your company account. Please complete profile setup first.",
          "MISSING_ENTERPRISE_CONTEXT",
        ),
      );
      return;
    }

    const tokenUrl = new URL("https://graph.facebook.com/v22.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", env.facebookAppId);
    tokenUrl.searchParams.set("client_secret", env.facebookAppSecret);
    tokenUrl.searchParams.set("redirect_uri", env.facebookRedirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenResponse = await fetch(tokenUrl.toString());
    if (!tokenResponse.ok) {
      const body = await tokenResponse.text();
      throw new Error(`Failed to exchange Facebook code: ${body}`);
    }

    const tokenData = (await tokenResponse.json()) as FacebookTokenResponse;
    if (!tokenData.access_token) {
      throw new Error("Facebook token response did not include access_token");
    }

    const pagesUrl = new URL("https://graph.facebook.com/v22.0/me/accounts");
    pagesUrl.searchParams.set("access_token", tokenData.access_token);
    pagesUrl.searchParams.set("fields", "id,name,access_token");

    const pagesResponse = await fetch(pagesUrl.toString());
    if (!pagesResponse.ok) {
      const body = await pagesResponse.text();
      throw new Error(`Failed to load Facebook pages: ${body}`);
    }

    const pagesData = (await pagesResponse.json()) as FacebookPagesResponse;
    const primaryPage = pagesData.data?.[0];

    if (!primaryPage?.id) {
      res.redirect(
        buildFrontendResultUrl(
          "/connect-facebook",
          "error",
          "No Facebook Page found. Create a Page to enable Messenger inbox sync.",
          "NO_FACEBOOK_PAGE",
        ),
      );
      return;
    }

    const channelConnection = await createChannelConnection({
      enterpriseId: enterpriseDbId,
      channel: "facebook",
      providerAccountId: primaryPage.id,
      providerPageId: primaryPage.id,
      displayName: primaryPage.name,
      status: "connected",
      metadata: {
        connectedVia: "facebook_oauth",
      },
    });

    const effectiveToken = primaryPage.access_token ?? tokenData.access_token;
    const tokenExpiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : undefined;

    await upsertCredentialSecret({
      enterpriseId: enterpriseDbId,
      channelConnectionId: channelConnection.id,
      accessTokenCiphertext: encryptForStorage(effectiveToken),
      encryptionKeyId: env.credentialsEncryptionKeyId,
      tokenExpiresAt,
    });

    res.redirect(buildFrontendResultUrl("/connect-facebook", "success", "Facebook connected"));
  } catch (error) {
    next(error);
  }
});

authRoutes.get("/api/auth/instagram/start", (req, res, next) => {
  try {
    ensureInstagramOAuthConfig();

    const enterpriseId = req.query.enterpriseId as string | undefined;
    const ownerEmail = req.query.ownerEmail as string | undefined;
    const ownerDisplayName = req.query.ownerDisplayName as string | undefined;
    if (!enterpriseId) {
      res.status(400).json({
        error: "Missing enterpriseId",
        message: "Query parameter enterpriseId is required",
      });
      return;
    }

    const state = encodeState({
      enterpriseId,
      ownerEmail,
      ownerDisplayName,
      nonce: crypto.randomUUID(),
      ts: Date.now(),
    });

    const url = new URL("https://www.facebook.com/v22.0/dialog/oauth");
    url.searchParams.set("client_id", env.facebookAppId);
    url.searchParams.set("redirect_uri", env.instagramRedirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set(
      "scope",
      [
        "pages_show_list",
        "instagram_basic",
        "instagram_manage_messages",
        "instagram_manage_comments",
        "business_management",
      ].join(","),
    );
    url.searchParams.set("state", state);

    res.redirect(url.toString());
  } catch (error) {
    next(error);
  }
});

authRoutes.get("/api/auth/instagram/callback", async (req, res, next) => {
  try {
    ensureInstagramOAuthConfig();

    const code = req.query.code as string | undefined;
    const stateParam = req.query.state as string | undefined;
    const errorReason = req.query.error as string | undefined;

    if (errorReason) {
      res.redirect(buildFrontendResultUrl("/connect-instagram", "error", errorReason));
      return;
    }

    if (!code || !stateParam) {
      res.redirect(buildFrontendResultUrl("/connect-instagram", "error", "Missing code or state"));
      return;
    }

    const state = decodeState(stateParam);
    if (!state.enterpriseId) {
      res.redirect(buildFrontendResultUrl("/connect-instagram", "error", "Invalid state payload"));
      return;
    }

    const enterpriseDbId = await resolveEnterpriseDbId(state);
    if (!enterpriseDbId) {
      res.redirect(
        buildFrontendResultUrl(
          "/connect-instagram",
          "error",
          "Could not resolve your company account. Please complete profile setup first.",
          "MISSING_ENTERPRISE_CONTEXT",
        ),
      );
      return;
    }

    const tokenUrl = new URL("https://graph.facebook.com/v22.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", env.facebookAppId);
    tokenUrl.searchParams.set("client_secret", env.facebookAppSecret);
    tokenUrl.searchParams.set("redirect_uri", env.instagramRedirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenResponse = await fetch(tokenUrl.toString());
    if (!tokenResponse.ok) {
      const body = await tokenResponse.text();
      throw new Error(`Failed to exchange Instagram code: ${body}`);
    }

    const tokenData = (await tokenResponse.json()) as FacebookTokenResponse;
    if (!tokenData.access_token) {
      throw new Error("Instagram token response did not include access_token");
    }

    const pagesUrl = new URL("https://graph.facebook.com/v22.0/me/accounts");
    pagesUrl.searchParams.set("access_token", tokenData.access_token);
    pagesUrl.searchParams.set(
      "fields",
      "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}",
    );

    const pagesResponse = await fetch(pagesUrl.toString());
    if (!pagesResponse.ok) {
      const body = await pagesResponse.text();
      throw new Error(`Failed to load Facebook pages for Instagram: ${body}`);
    }

    const pagesData = (await pagesResponse.json()) as FacebookPagesResponse;
    const pageWithInstagram = pagesData.data?.find((page) => page.instagram_business_account?.id);

    if (!pageWithInstagram?.instagram_business_account?.id) {
      res.redirect(
        buildFrontendResultUrl(
          "/connect-instagram",
          "error",
          "No Instagram Business account linked to your Facebook Page. Switch to Professional and link it in Meta Business Suite.",
          "NO_INSTAGRAM_BUSINESS_ACCOUNT",
        ),
      );
      return;
    }

    const instagramAccount = pageWithInstagram.instagram_business_account;

    const channelConnection = await createChannelConnection({
      enterpriseId: enterpriseDbId,
      channel: "instagram",
      providerAccountId: instagramAccount.id,
      providerPageId: pageWithInstagram.id,
      displayName: instagramAccount.username ?? instagramAccount.name ?? pageWithInstagram.name,
      status: "connected",
      metadata: {
        connectedVia: "instagram_oauth",
        facebookPageId: pageWithInstagram.id,
        instagramUsername: instagramAccount.username,
      },
    });

    const effectiveToken = pageWithInstagram.access_token ?? tokenData.access_token;
    const tokenExpiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : undefined;

    await upsertCredentialSecret({
      enterpriseId: enterpriseDbId,
      channelConnectionId: channelConnection.id,
      accessTokenCiphertext: encryptForStorage(effectiveToken),
      encryptionKeyId: env.credentialsEncryptionKeyId,
      tokenExpiresAt,
    });

    res.redirect(buildFrontendResultUrl("/connect-instagram", "success", "Instagram connected"));
  } catch (error) {
    next(error);
  }
});

export default authRoutes;
