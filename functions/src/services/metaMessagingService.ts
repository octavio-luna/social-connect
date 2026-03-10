import axios, { AxiosError } from "../vendor/axios";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { SendMessageRequest } from "../types/messaging";

const META_VERSION = "v20.0";

interface SendMessageResult {
import axios, { AxiosError } from "axios";
import { logger } from "firebase-functions";
import { env } from "../config/env";
import type { SendMessageRequest } from "../types/messaging";

const META_API_VERSION = "v20.0";

interface SendResult {
  success: boolean;
  metaMessageId?: string;
}

export class MetaMessagingService {
  async sendMessage(payload: SendMessageRequest): Promise<SendMessageResult> {
  async sendMessage(payload: SendMessageRequest): Promise<SendResult> {
    switch (payload.platform) {
    case "facebook":
      return this.sendFacebookMessage(payload.recipientId, payload.message);
    case "instagram":
      return this.sendInstagramMessage(payload.recipientId, payload.message);
    case "whatsapp":
      return this.sendWhatsAppMessage(payload.recipientId, payload.message);
    }
  }

  private async sendFacebookMessage(recipientId: string, message: string): Promise<SendMessageResult> {
    return this.postToMeta(`https://graph.facebook.com/${META_VERSION}/me/messages`, {
    default:
      return this.assertNever(payload.platform);
    }
  }

  private async sendFacebookMessage(recipientId: string, message: string): Promise<SendResult> {
    const url = `https://graph.facebook.com/${META_API_VERSION}/me/messages`;
    return this.postMessage(url, {
      recipient: { id: recipientId },
      message: { text: message },
      messaging_type: "RESPONSE",
    });
  }

  private async sendInstagramMessage(recipientId: string, message: string): Promise<SendMessageResult> {
    return this.postToMeta(`https://graph.facebook.com/${META_VERSION}/${env.metaPageId}/messages`, {
  private async sendInstagramMessage(recipientId: string, message: string): Promise<SendResult> {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${env.metaPageId}/messages`;
    return this.postMessage(url, {
      recipient: { id: recipientId },
      message: { text: message },
      messaging_type: "RESPONSE",
    });
  }

  private async sendWhatsAppMessage(recipientId: string, message: string): Promise<SendMessageResult> {
    return this.postToMeta(`https://graph.facebook.com/${META_VERSION}/${env.metaPhoneNumberId}/messages`, {
      messaging_product: "whatsapp",
      to: recipientId,
      type: "text",
      text: { body: message },
    });
  }

  private async postToMeta(url: string, body: Record<string, unknown>): Promise<SendMessageResult> {
    try {
      const response = await axios.post(url, body, {
  private async sendWhatsAppMessage(recipientId: string, message: string): Promise<SendResult> {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${env.metaPhoneNumberId}/messages`;
    return this.postMessage(url, {
      messaging_product: "whatsapp",
      to: recipientId,
      text: { body: message },
      type: "text",
    });
  }

  private async postMessage(url: string, data: Record<string, unknown>): Promise<SendResult> {
    try {
      const response = await axios.post(url, data, {
        headers: {
          Authorization: `Bearer ${env.metaAccessToken}`,
          "Content-Type": "application/json",
        },
      });

      const responseData = response.data as {
        message_id?: string;
        messages?: Array<{ id?: string }>;
      };

      return {
        metaMessageId: responseData.message_id ?? responseData.messages?.[0]?.id,
      };
    } catch (error) {
      const responseData = response.data as { messages?: Array<{ id?: string }>; message_id?: string };
      const metaMessageId = responseData.messages?.[0]?.id ?? responseData.message_id;
      return { success: true, ...(metaMessageId ? { metaMessageId } : {}) };
    } catch (error: unknown) {
      const axiosError = error as AxiosError;
      logger.error("Meta API request failed", {
        status: axiosError.response?.status,
        data: axiosError.response?.data,
        message: axiosError.message,
      });
      throw new Error("Meta API send failed.");
    }
  }
      throw new Error("Failed to send message through Meta API");
    }
  }

  private assertNever(value: never): never {
    throw new Error(`Unsupported platform: ${value}`);
  }
}
