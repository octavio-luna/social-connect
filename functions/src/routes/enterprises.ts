import { Router } from "express";
import { createEnterprise } from "../repositories/enterpriseRepository";

const enterpriseRoutes = Router();

const buildSlug = (value: string): string => {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
};

enterpriseRoutes.post("/api/enterprises", async (req, res, next) => {
  try {
    const body = req.body as {
      name?: string;
      slug?: string;
      ownerAuthUserId?: string;
      ownerEmail?: string;
      ownerDisplayName?: string;
    };

    if (!body.name || body.name.trim().length < 2) {
      res.status(400).json({
        error: "Invalid payload",
        message: "name is required and must be at least 2 characters",
      });
      return;
    }

    const resolvedSlug = buildSlug(body.slug ?? body.name);
    if (resolvedSlug.length < 2) {
      res.status(400).json({
        error: "Invalid payload",
        message: "slug resolved from name is too short",
      });
      return;
    }

    const result = await createEnterprise({
      name: body.name.trim(),
      slug: resolvedSlug,
      ownerAuthUserId: body.ownerAuthUserId,
      ownerEmail: body.ownerEmail,
      ownerDisplayName: body.ownerDisplayName,
    });

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

export default enterpriseRoutes;
