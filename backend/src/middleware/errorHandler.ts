import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors";
import type { Logger } from "../logger";

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
}

const UNIQUE_MESSAGES: Record<string, string> = {
  users_email_key: "Ya existe un usuario con ese correo",
  organization_profiles_nit_key: "Ya existe una organización con ese NIT",
  applications_project_id_student_id_key: "El estudiante ya se postuló a este proyecto",
  evaluations_project_id_key: "El proyecto ya tiene una evaluación registrada",
  certificates_project_id_key: "El proyecto ya tiene un certificado emitido",
  certificates_qr_code_key: "El código QR ya fue utilizado",
  certificates_hash_key: "El hash del certificado ya fue utilizado",
  refresh_tokens_token_hash_key: "Token de refresco duplicado"
};

export function notFound(req: Request, res: Response) {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: `Ruta no encontrada: ${req.method} ${req.path}` },
    requestId: req.id
  });
}

export function errorHandler(logger: Logger) {
  return (error: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (!res.headersSent) {
      res.setHeader("X-Request-Id", String(req.id));
    }

    if (error instanceof ZodError) {
      return res.status(422).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Datos inválidos",
          details: error.issues
        },
        requestId: req.id
      });
    }

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        error: { code: error.code, message: error.message, details: error.details },
        requestId: req.id
      });
    }

    const pgError = error as PgError;
    if (pgError?.code === "23505") {
      return res.status(409).json({
        error: {
          code: "CONFLICT",
          message: UNIQUE_MESSAGES[pgError.constraint ?? ""] ?? "El recurso ya existe"
        },
        requestId: req.id
      });
    }
    if (pgError?.code === "23503") {
      return res.status(409).json({
        error: { code: "CONFLICT", message: "El recurso está relacionado con otros registros" },
        requestId: req.id
      });
    }
    if (pgError?.code === "22P02") {
      return res.status(400).json({
        error: { code: "BAD_REQUEST", message: "Identificador con formato inválido" },
        requestId: req.id
      });
    }

    if ((error as { type?: string })?.type === "entity.parse.failed") {
      return res.status(400).json({
        error: { code: "BAD_REQUEST", message: "El cuerpo JSON no es válido" },
        requestId: req.id
      });
    }

    logger.error({ err: error, requestId: req.id }, "Error no controlado");
    return res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" },
      requestId: req.id
    });
  };
}
