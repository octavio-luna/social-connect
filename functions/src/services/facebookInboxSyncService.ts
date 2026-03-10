import {
  getOrCreateConversation,
  insertMessage,
  upsertContact,
} from "../repositories/inboxRepository";
import { getCredentialSecretByConnectionId } from "../repositories/credentialSecretRepository";
import { listChannelConnectionsForEnterprise } from "../repositories/channelConnectionRepository";

interface FacebookParticipant {
  id: string;
  name?: string;
  email?: string;
}

interface FacebookConversationSummary {
  id: string;
  updated_time?: string;
  participants?: {
    data: FacebookParticipant[];
  };
}

interface FacebookConversationsResponse {
  data: FacebookConversationSummary[];
}

interface FacebookMessage {
  id: string;
  message?: string;
  from?: {
    id: string;
    name?: string;
  };
  created_time?: string;
}

interface FacebookMessagesResponse {
  data: FacebookMessage[];
}

const decryptFromStorage = (ciphertext: string): string => {
  return Buffer.from(ciphertext, "base64").toString("utf8");
};

const fetchJson = async <T>(url: URL): Promise<T> => {
  const response = await fetch(url.toString());
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Facebook Graph API request failed: ${response.status} ${body}`);
  }
  return (await response.json()) as T;
};

export interface FacebookSyncSummary {
  connectionsProcessed: number;
  conversationsProcessed: number;
  messagesInserted: number;
}

export const syncFacebookInboxForEnterprise = async (
  enterpriseId: string,
): Promise<FacebookSyncSummary> => {
  const connections = await listChannelConnectionsForEnterprise(enterpriseId, "facebook");

  let conversationsProcessed = 0;
  let messagesInserted = 0;

  for (const connection of connections) {
    const credentials = await getCredentialSecretByConnectionId(connection.id);
    if (!credentials?.access_token_ciphertext) {
      continue;
    }

    const accessToken = decryptFromStorage(credentials.access_token_ciphertext);

    const conversationsUrl = new URL(
      `https://graph.facebook.com/v22.0/${connection.provider_account_id}/conversations`,
    );
    conversationsUrl.searchParams.set("access_token", accessToken);
    conversationsUrl.searchParams.set("fields", "id,updated_time,participants");
    conversationsUrl.searchParams.set("limit", "20");

    const conversationsResponse = await fetchJson<FacebookConversationsResponse>(conversationsUrl);

    for (const conversation of conversationsResponse.data ?? []) {
      const participants = conversation.participants?.data ?? [];
      const contact = participants.find((participant) => participant.id !== connection.provider_account_id);
      if (!contact?.id) {
        continue;
      }

      const contactId = await upsertContact({
        enterpriseId,
        channel: "facebook",
        externalUserId: contact.id,
        displayName: contact.name,
        metadata: {
          source: "facebook_sync",
        },
      });

      const conversationId = await getOrCreateConversation({
        enterpriseId,
        channelConnectionId: connection.id,
        contactId,
        subject: `Facebook DM ${contact.name ?? contact.id}`,
      });

      const messagesUrl = new URL(
        `https://graph.facebook.com/v22.0/${conversation.id}/messages`,
      );
      messagesUrl.searchParams.set("access_token", accessToken);
      messagesUrl.searchParams.set("fields", "id,message,from,created_time");
      messagesUrl.searchParams.set("limit", "50");

      const messagesResponse = await fetchJson<FacebookMessagesResponse>(messagesUrl);

      for (const message of messagesResponse.data ?? []) {
        const content = message.message?.trim();
        if (!content) {
          continue;
        }

        const senderId = message.from?.id ?? "unknown";
        const isOutbound = senderId === connection.provider_account_id;

        const insertResult = await insertMessage({
          enterpriseId,
          conversationId,
          channelConnectionId: connection.id,
          direction: isOutbound ? "outbound" : "inbound",
          senderKind: isOutbound ? "system" : "contact",
          senderId,
          content,
          externalMessageId: message.id,
          sentAt: message.created_time,
          rawPayload: {
            source: "facebook_sync",
            conversationId: conversation.id,
          },
        });

        if (insertResult.inserted) {
          messagesInserted += 1;
        }
      }

      conversationsProcessed += 1;
    }
  }

  return {
    connectionsProcessed: connections.length,
    conversationsProcessed,
    messagesInserted,
  };
};
