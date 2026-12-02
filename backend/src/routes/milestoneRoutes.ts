import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import {
  completeMilestoneSchema,
  milestoneIdParamsSchema,
  reopenMilestoneSchema
} from "../validators/schemas";
import type { RouteContext } from "./context";

export function milestoneRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { milestones } = ctx.services;

  router.patch(
    "/:milestoneId/complete",
    authenticate(ctx.config),
    authorize("Estudiante"),
    validate({ params: milestoneIdParamsSchema, body: completeMilestoneSchema }),
    asyncHandler(async (req, res) => {
      const data = await milestones.complete(
        req.auth!,
        req.params.milestoneId,
        req.body.evidenceUrl
      );
      res.json({ data });
    })
  );

  router.patch(
    "/:milestoneId/reopen",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: milestoneIdParamsSchema, body: reopenMilestoneSchema }),
    asyncHandler(async (req, res) => {
      const data = await milestones.reopen(
        req.auth!,
        req.params.milestoneId,
        req.body.reason
      );
      res.json({ data });
    })
  );

  router.patch(
    "/:milestoneId/approve",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: milestoneIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await milestones.approve(req.auth!, req.params.milestoneId);
      res.json({ data });
    })
  );

  return router;
}
