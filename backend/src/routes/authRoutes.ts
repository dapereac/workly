import { Router } from "express";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import {
  bootstrapAdminSchema,
  loginSchema,
  refreshTokenSchema,
  registerOrganizationSchema,
  registerRecruiterSchema,
  registerStudentSchema
} from "../validators/schemas";
import type { RouteContext } from "./context";

export function authRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { auth } = ctx.services;

  router.post(
    "/register/student",
    validate({ body: registerStudentSchema }),
    asyncHandler(async (req, res) => {
      const data = await auth.registerStudent(req.body);
      res.status(201).json({ data });
    })
  );

  router.post(
    "/register/organization",
    validate({ body: registerOrganizationSchema }),
    asyncHandler(async (req, res) => {
      const data = await auth.registerOrganization(req.body);
      res.status(201).json({ data });
    })
  );

  router.post(
    "/register/recruiter",
    validate({ body: registerRecruiterSchema }),
    asyncHandler(async (req, res) => {
      const data = await auth.registerRecruiter(req.body);
      res.status(201).json({ data });
    })
  );

  router.post(
    "/bootstrap-admin",
    validate({ body: bootstrapAdminSchema }),
    asyncHandler(async (req, res) => {
      const token = req.header("x-bootstrap-token");
      const data = await auth.bootstrapAdmin(req.body, token);
      res.status(201).json({ data });
    })
  );

  router.post(
    "/login",
    validate({ body: loginSchema }),
    asyncHandler(async (req, res) => {
      const data = await auth.login(req.body.email, req.body.password, req.ip);
      res.json({ data });
    })
  );

  router.post(
    "/refresh",
    validate({ body: refreshTokenSchema }),
    asyncHandler(async (req, res) => {
      const data = await auth.refresh(req.body.refreshToken);
      res.json({ data });
    })
  );

  router.post(
    "/logout",
    validate({ body: refreshTokenSchema }),
    asyncHandler(async (req, res) => {
      await auth.logout(req.body.refreshToken);
      res.status(204).send();
    })
  );

  router.get(
    "/me",
    authenticate(ctx.config),
    asyncHandler(async (req, res) => {
      const data = await auth.me(req.auth!.id);
      res.json({ data });
    })
  );

  return router;
}
