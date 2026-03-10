import { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";

export const errorMiddleware = (
  error: unknown,
import { logger } from "firebase-functions";

export const errorMiddleware = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  logger.error("Unhandled server error", { error });

  const message = error instanceof Error ? error.message : "Internal Server Error";

  res.status(500).json({
    error: message,
  });
  logger.error("Unhandled error", { err });

  const message = err instanceof Error ? err.message : "Internal server error";
  res.status(500).json({ error: message });
};
