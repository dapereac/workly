import { Router } from "express";
import QRCode from "qrcode";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/http";
import { qrQuerySchema } from "../validators/schemas";

export function qrRoutes(): Router {
  const router = Router();

  router.get(
    "/",
    validate({ query: qrQuerySchema }),
    asyncHandler(async (req, res) => {
      const texto = (req.query as { texto: string }).texto;
      const svg = await QRCode.toString(texto, { type: "svg", margin: 1 });
      res.setHeader("Content-Type", "image/svg+xml");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(svg);
    })
  );

  return router;
}
