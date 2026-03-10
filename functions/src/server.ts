import type { Server } from "node:http";
import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";

export const startServer = (): Server => {
  const app = createApp();

  return app.listen(env.port, () => {
    logger.info(`Backend listening on port ${env.port}`);
  });
};

startServer();
