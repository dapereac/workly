import { Router } from "express";
import { authenticate, optionalAuthenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import {
  applySchema,
  createProjectSchema,
  evaluationSchema,
  paginationQuerySchema,
  projectIdParamsSchema,
  ratingSchema
} from "../validators/schemas";
import type { RouteContext } from "./context";

export function projectRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { projects, applications, milestones, evaluations } = ctx.services;

  router.post(
    "/",
    authenticate(ctx.config),
    authorize("Organizacion"),
    validate({ body: createProjectSchema }),
    asyncHandler(async (req, res) => {
      const data = await projects.create(req.auth!, req.body);
      res.status(201).json({ data });
    })
  );

  router.get(
    "/",
    validate({ query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as {
        page: number;
        limit: number;
        q?: string;
        technology?: string;
        category?: string;
        difficulty?: string;
        modality?: string;
        organizationType?: string;
      };
      const result = await projects.listCatalog(query);
      res.json({ data: result.items, meta: result.meta });
    })
  );

  router.get(
    "/:projectId",
    optionalAuthenticate(ctx.config),
    validate({ params: projectIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await projects.get(req.auth, req.params.projectId);
      res.json({ data });
    })
  );

  router.put(
    "/:projectId",
    authenticate(ctx.config),
    authorize("Organizacion"),
    validate({ params: projectIdParamsSchema, body: createProjectSchema }),
    asyncHandler(async (req, res) => {
      const data = await projects.updateDraft(req.auth!, req.params.projectId, req.body);
      res.json({ data });
    })
  );

  router.patch(
    "/:projectId/publish",
    authenticate(ctx.config),
    authorize("Organizacion"),
    validate({ params: projectIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await projects.publish(req.auth!, req.params.projectId);
      res.json({ data });
    })
  );

  router.patch(
    "/:projectId/cancel",
    authenticate(ctx.config),
    authorize("Organizacion"),
    validate({ params: projectIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await projects.cancel(req.auth!, req.params.projectId);
      res.json({ data });
    })
  );

  router.get(
    "/:projectId/applications",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: projectIdParamsSchema, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as { page: number; limit: number };
      const result = await applications.listByProject(
        req.auth!,
        req.params.projectId,
        query.page,
        query.limit
      );
      res.json({ data: result.items, meta: result.meta });
    })
  );

  router.post(
    "/:projectId/applications",
    authenticate(ctx.config),
    authorize("Estudiante"),
    validate({ params: projectIdParamsSchema, body: applySchema }),
    asyncHandler(async (req, res) => {
      const data = await applications.apply(req.auth!, req.params.projectId, req.body.message);
      res.status(201).json({ data });
    })
  );

  router.get(
    "/:projectId/milestones",
    authenticate(ctx.config),
    validate({ params: projectIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await milestones.list(req.auth!, req.params.projectId);
      res.json({ data });
    })
  );

  router.get(
    "/:projectId/matches",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: projectIdParamsSchema, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const query = req.query as unknown as { page: number; limit: number; strategy?: string };
      const result = await projects.matches(
        req.auth!,
        req.params.projectId,
        query.page,
        query.limit,
        query.strategy
      );
      res.json({
        data: result.items,
        meta: { ...result.meta, requiredTechnologies: result.requiredTechnologies }
      });
    })
  );

  router.post(
    "/:projectId/evaluation",
    authenticate(ctx.config),
    authorize("Organizacion", "Administrador"),
    validate({ params: projectIdParamsSchema, body: evaluationSchema }),
    asyncHandler(async (req, res) => {
      const result = await evaluations.evaluate(req.auth!, req.params.projectId, req.body);
      res.status(result.idempotent ? 200 : 201).json({ data: result });
    })
  );

  router.get(
    "/:projectId/evaluation",
    authenticate(ctx.config),
    validate({ params: projectIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await evaluations.getEvaluation(req.auth!, req.params.projectId);
      res.json({ data });
    })
  );

  router.post(
    "/:projectId/rating",
    authenticate(ctx.config),
    authorize("Estudiante"),
    validate({ params: projectIdParamsSchema, body: ratingSchema }),
    asyncHandler(async (req, res) => {
      const data = await evaluations.rateExperience(req.auth!, req.params.projectId, req.body);
      res.status(201).json({ data });
    })
  );

  router.get(
    "/:projectId/certificate",
    authenticate(ctx.config),
    validate({ params: projectIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await evaluations.getProjectCertificate(req.auth!, req.params.projectId);
      res.json({ data });
    })
  );

  return router;
}
