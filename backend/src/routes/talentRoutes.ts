import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import { paginationQuerySchema } from "../validators/schemas";
import type { RouteContext } from "./context";

export function talentRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { certificates } = ctx.services;

  router.get(
    "/",
    authenticate(ctx.config),
    authorize("Reclutador", "Administrador"),
    validate({ query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as {
        page: number;
        limit: number;
        skill?: string;
        technology?: string;
        q?: string;
      };
      const result = await certificates.listTalent(req.auth!, query);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  return router;
}
