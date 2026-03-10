import crypto from "crypto";
import { env } from "../config/env";

export class WebhookService {
  isVerificationValid(mode: string | undefined, verifyToken: string | undefined): boolean {
    return mode === "subscribe" && verifyToken === env.webhookVerifyToken;
import { logger } from "firebase-functions";
import { env } from "../config/env";

export class WebhookService {
  isVerificationValid(mode?: string, token?: string): boolean {
    return mode === "subscribe" && token === env.webhookVerifyToken;
  }

  isSignatureValid(signatureHeader: string | undefined, rawBody: Buffer | undefined): boolean {
    if (!env.metaAppSecret) {
      logger.warn("META_APP_SECRET is not set; webhook signature validation skipped.");
      return true;
    }

    if (!signatureHeader || !rawBody) {
      return false;
    }

    const expectedHash = crypto
    const expectedSignature = crypto
      .createHmac("sha256", env.metaAppSecret)
      .update(rawBody)
      .digest("hex");

    const expectedSignature = `sha256=${expectedHash}`;
    const actual = Buffer.from(signatureHeader);
    const expected = Buffer.from(expectedSignature);

    if (actual.length !== expected.length) {
      return false;
    }

    return crypto.timingSafeEqual(actual, expected);
    const expected = `sha256=${expectedSignature}`;
    const actualBuffer = Buffer.from(signatureHeader);
    const expectedBuffer = Buffer.from(expected);

    if (actualBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(actualBuffer, expectedBuffer);
  }
}
