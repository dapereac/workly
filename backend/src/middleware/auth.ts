import type { NextFunction, Request, Response } from "express";
import type { AppConfig } from "../config";
import { AppError } from "../errors";
import { verifyAccessToken } from "../auth/tokens";
import type { Role } from "../types";

export function authenticate(config: AppConfig) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return next(AppError.unauthorized("Se requiere un token Bearer"));
    }

    try {
      const payload = verifyAccessToken(config, header.slice(7));
      req.auth = { id: payload.sub, email: payload.email, role: payload.role };
      next();
    } catch {
      next(AppError.unauthorized("Token inválido o expirado"));
    }
  };
}

export function optionalAuthenticate(config: AppConfig) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return next();
    }
    try {
      const payload = verifyAccessToken(config, header.slice(7));
      req.auth = { id: payload.sub, email: payload.email, role: payload.role };
    } catch {
    }
    next();
  };
}

export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(AppError.unauthorized());
    }
    if (!roles.includes(req.auth.role)) {
      return next(AppError.forbidden(`Requiere uno de los roles: ${roles.join(", ")}`));
    }
    next();
  };
}
