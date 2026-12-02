import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import {
  certificateIdParamsSchema,
  downloadQuerySchema,
  qrCodeParamsSchema,
  revokeCertificateSchema
} from "../validators/schemas";
import type { RouteContext } from "./context";

export function certificateRoutes(ctx: RouteContext): Router {
  const router = Router();
  const { certificates } = ctx.services;

  router.get(
    "/verify/:qrCode",
    validate({ params: qrCodeParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await certificates.verify(req.params.qrCode, req.ip);
      res.json({ data });
    })
  );

  router.get(
    "/verify/:qrCode/download",
    validate({ params: qrCodeParamsSchema, query: downloadQuerySchema }),
    asyncHandler(async (req, res) => {
      const formato = (req.query as unknown as { formato: "pdf" | "json" }).formato;
      const file = await certificates.download(req.params.qrCode, formato);
      res.setHeader("Content-Type", file.contentType);
      res.setHeader("Content-Disposition", `inline; filename="${file.fileName}"`);
      res.send(file.content);
    })
  );

  router.get(
    "/verify/:qrCode/commits",
    validate({ params: qrCodeParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await certificates.commits(req.params.qrCode);
      res.json({ data });
    })
  );

  router.get(
    "/:certificateId",
    authenticate(ctx.config),
    validate({ params: certificateIdParamsSchema }),
    asyncHandler(async (req, res) => {
      const data = await certificates.getById(req.params.certificateId);
      res.json({ data });
    })
  );

  router.post(
    "/:certificateId/revoke",
    authenticate(ctx.config),
    authorize("Administrador"),
    validate({ params: certificateIdParamsSchema, body: revokeCertificateSchema }),
    asyncHandler(async (req, res) => {
      const data = await certificates.revoke(
        req.auth!,
        req.params.certificateId,
        req.body.reason
      );
      res.json({ data });
    })
  );

  return router;
}
