// Deprecated file intentionally left blank.
// Server bootstrap lives in src/server.ts.
import express from "express";
import messageRoutes from "./routes/messageRoutes";
import webhookRoutes from "./routes/webhookRoutes";
import { errorMiddleware } from "./middleware/errorMiddleware";

const app = express();

app.use(express.json({
  verify: (req, _res, buf) => {
    (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
  },
}));

app.use(messageRoutes);
app.use(webhookRoutes);

app.use(errorMiddleware);

export default app;
