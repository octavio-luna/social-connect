import { Router } from "express";
import { checkSqlConnection } from "../platform/sql/client";

const healthRoutes = Router();

healthRoutes.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

healthRoutes.get("/readyz", async (_req, res) => {
  const db = await checkSqlConnection();

  if (!db.ok) {
    res.status(503).json({ status: "degraded", checks: { database: db } });
    return;
  }

  res.status(200).json({ status: "ready", checks: { database: db } });
});

export default healthRoutes;
