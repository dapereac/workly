import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import { changePlanSchema, paginationQuerySchema } from "../validators/schemas";
import type { RouteContext } from "./context";

export function meRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { projects, applications, notifications, profiles, certificates } = ctx.services;

  router.get(
    "/projects",
    authenticate(ctx.config),
    validate({ query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as {
        page: number;
        limit: number;
        q?: string;
        technology?: string;
        status?: "Borrador" | "Publicado" | "En Proceso" | "Finalizado" | "Cancelado";
      };
      const result = await projects.listMine(req.auth!, query);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  router.get(
    "/applications",
    authenticate(ctx.config),
    authorize("Estudiante", "Organizacion"),
    validate({ query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as { page: number; limit: number };
      const result = await applications.mine(req.auth!, query.page, query.limit);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  router.get(
    "/notifications",
    authenticate(ctx.config),
    validate({ query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as { page: number; limit: number };
      const result = await notifications.mine(req.auth!, query.page, query.limit);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  router.patch(
    "/notifications/read",
    authenticate(ctx.config),
    asyncHandler(async (req, res) => {
      await notifications.markAllRead(req.auth!);
      res.status(204).send();
    })
  );

  router.patch(
    "/profile",
    authenticate(ctx.config),
    asyncHandler(async (req, res) => {
      const data = await profiles.update(req.auth!, req.body);
      res.json({ data });
    })
  );

  router.patch(
    "/plan",
    authenticate(ctx.config),
    authorize("Estudiante", "Organizacion"),
    validate({ body: changePlanSchema }),
    asyncHandler(async (req, res) => {
      const data = await profiles.changePlan(req.auth!, req.body.plan);
      res.json({ data });
    })
  );

  router.get(
    "/certificates",
    authenticate(ctx.config),
    authorize("Estudiante"),
    asyncHandler(async (req, res) => {
      const data = await certificates.listMine(req.auth!);
      res.json({ data });
    })
  );

  router.get(
    "/ratings",
    authenticate(ctx.config),
    authorize("Organizacion"),
    asyncHandler(async (req, res) => {
      const data = await profiles.ratingsReceived(req.auth!);
      res.json({ data });
    })
  );

  return router;
}
