import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import {
  adminListQuerySchema,
  auditQuerySchema,
  organizationIdParamsSchema,
  paginationQuerySchema,
  recruiterIdParamsSchema,
  verifyOrganizationSchema
} from "../validators/schemas";
import type { RouteContext } from "./context";

export function adminRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { admin, certificates } = ctx.services;

  router.get(
    "/organizations",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ query: adminListQuerySchema }),
    asyncHandler(async (req, res) => {
      const status = (req.query as { status?: "Pendiente" | "Verificado" | "Rechazado" }).status;
      const data = await admin.listAccounts("Organizacion", status);
      res.json({ data });
    })
  );

  router.get(
    "/recruiters",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ query: adminListQuerySchema }),
    asyncHandler(async (req, res) => {
      const status = (req.query as { status?: "Pendiente" | "Verificado" | "Rechazado" }).status;
      const data = await admin.listAccounts("Reclutador", status);
      res.json({ data });
    })
  );

  router.patch(
    "/recruiters/:recruiterId/verify",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ params: recruiterIdParamsSchema, body: verifyOrganizationSchema }),
    asyncHandler(async (req, res) => {
      const data = await admin.verifyRecruiter(req.auth!, req.params.recruiterId, req.body.status);
      res.json({ data });
    })
  );

  router.get(
    "/certificates",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as { page: number; limit: number; q?: string };
      const result = await certificates.listAll(query);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  router.patch(
    "/organizations/:organizationId/verify",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ params: organizationIdParamsSchema, body: verifyOrganizationSchema }),
    asyncHandler(async (req, res) => {
      const data = await admin.verifyOrganization(
        req.auth!,
        req.params.organizationId,
        req.body.status
      );
      res.json({ data });
    })
  );

  router.get(
    "/metrics",
    authenticate(ctx.config),
    authorize("Administrador"),
    asyncHandler(async (_req, res) => {
      const data = await admin.metrics();
      res.json({ data });
    })
  );

  router.get(
    "/audit",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ query: auditQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as {
        page: number;
        limit: number;
        action?: string;
        entity?: string;
        actorId?: string;
      };
      const result = await admin.listAudit(query);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  return router;
}
