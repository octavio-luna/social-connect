import { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";

export const errorMiddleware = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  logger.error("Unhandled error", { error });
  const message = error instanceof Error ? error.message : "Internal server error";
  res.status(500).json({ error: message });
};
