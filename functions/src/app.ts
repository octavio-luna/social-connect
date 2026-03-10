import express from "express";
import healthRoutes from "./routes/health";
import enterpriseRoutes from "./routes/enterprises";
import integrationRoutes from "./routes/integrations";
import authRoutes from "./routes/auth";
import inboxRoutes from "./routes/inbox";
import { errorMiddleware } from "./middleware/errorMiddleware";

export const createApp = (): express.Express => {
  const app = express();

  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use(healthRoutes);
  app.use(authRoutes);
  app.use(enterpriseRoutes);
  app.use(integrationRoutes);
  app.use(inboxRoutes);
  app.use(errorMiddleware);

  return app;
};

export default createApp;
