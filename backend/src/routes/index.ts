import { Router } from "express";
import { authRoutes } from "./authRoutes";
import { projectRoutes } from "./projectRoutes";
import { applicationRoutes } from "./applicationRoutes";
import { milestoneRoutes } from "./milestoneRoutes";
import { certificateRoutes } from "./certificateRoutes";
import { meRoutes } from "./meRoutes";
import { talentRoutes } from "./talentRoutes";
import { adminRoutes } from "./adminRoutes";
import { qrRoutes } from "./qrRoutes";
import type { RouteContext } from "./context";

export function createApiRouter(ctx: RouteContext): Router {
  const router = Router();
  router.use("/auth", authRoutes(ctx));
  router.use("/projects", projectRoutes(ctx));
  router.use("/applications", applicationRoutes(ctx));
  router.use("/milestones", milestoneRoutes(ctx));
  router.use("/certificates", certificateRoutes(ctx));
  router.use("/me", meRoutes(ctx));
  router.use("/talent", talentRoutes(ctx));
  router.use("/admin", adminRoutes(ctx));
  router.use("/qr", qrRoutes());
  return router;
}
