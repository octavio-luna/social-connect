import { Router } from "express";
import { findEnterpriseIdByAuthUserId } from "../repositories/enterpriseRepository";
import { getInboxConversations } from "../repositories/inboxRepository";
import { listChannelConnectionsForEnterprise } from "../repositories/channelConnectionRepository";
import { syncFacebookInboxForEnterprise } from "../services/facebookInboxSyncService";

const inboxRoutes = Router();

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isUuid = (value: string): boolean => uuidRegex.test(value);

const resolveEnterpriseDbId = async (enterpriseIdOrAuthUserId: string): Promise<string | null> => {
  if (isUuid(enterpriseIdOrAuthUserId)) {
    return enterpriseIdOrAuthUserId;
  }

  return findEnterpriseIdByAuthUserId(enterpriseIdOrAuthUserId);
};

inboxRoutes.get("/api/inbox/conversations", async (req, res, next) => {
  try {
    const enterpriseIdParam = req.query.enterpriseId as string | undefined;
    const sync = (req.query.sync as string | undefined) !== "false";

    if (!enterpriseIdParam) {
      res.status(400).json({
        error: "Missing enterpriseId",
        message: "Query parameter enterpriseId is required",
      });
      return;
    }

    const enterpriseId = await resolveEnterpriseDbId(enterpriseIdParam);
    if (!enterpriseId) {
      res.json({
        conversations: [],
        meta: {
          enterpriseResolved: false,
          connectedChannelsCount: 0,
        },
        sync: {
          skipped: true,
          reason: "enterprise_not_found",
        },
      });
      return;
    }

    const connections = await listChannelConnectionsForEnterprise(enterpriseId);

    let syncSummary: Record<string, unknown> | undefined;
    if (sync) {
      const summary = await syncFacebookInboxForEnterprise(enterpriseId);
      syncSummary = {
        ...summary,
      };
    }

    const conversations = await getInboxConversations(enterpriseId, 30);

    res.json({
      conversations,
      meta: {
        enterpriseResolved: true,
        connectedChannelsCount: connections.length,
        connectedChannels: connections.map((connection) => connection.channel),
      },
      sync: syncSummary,
    });
  } catch (error) {
    next(error);
  }
});

export default inboxRoutes;
