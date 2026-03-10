import express from "express";
import { env } from "./config/env";
import { logger } from "./config/logger";
import "./config/firebase";
import messageRouter from "./routes/messageRoutes";
import webhookRouter from "./routes/webhookRoutes";
import { errorMiddleware } from "./middleware/errorMiddleware";

interface RawBodyRequest extends express.Request {
  rawBody?: Buffer;
}

const app = express();

app.use(express.json({
  verify: (req, _res, buffer) => {
    (req as RawBodyRequest).rawBody = Buffer.from(buffer);
  },
}));

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use(messageRouter);
app.use(webhookRouter);

app.use(errorMiddleware);

const port = env.port || 8080;
app.listen(port, () => {
  logger.info(`Server listening on port ${port}`);
});
