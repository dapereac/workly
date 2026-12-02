import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import { applicationIdParamsSchema } from "../validators/schemas";
import type { RouteContext } from "./context";

export function applicationRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { applications } = ctx.services;

  router.patch(
    "/:applicationId/accept",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: applicationIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await applications.accept(req.auth!, req.params.applicationId);
      res.json({ data });
    })
  );

  router.patch(
    "/:applicationId/reject",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: applicationIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await applications.reject(req.auth!, req.params.applicationId);
      res.json({ data });
    })
  );

  router.patch(
    "/:applicationId/withdraw",
    authenticate(ctx.config),
    authorize("Estudiante"),
    validate({ params: applicationIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await applications.withdraw(req.auth!, req.params.applicationId);
      res.json({ data });
    })
  );

  return router;
}
