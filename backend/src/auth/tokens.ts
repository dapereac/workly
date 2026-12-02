import { createHash, randomBytes } from "node:crypto";
import jwt, { JwtPayload, SignOptions } from "jsonwebtoken";
import type { AppConfig } from "../config";
import type { Role } from "../types";

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  email: string;
  role: Role;
  type: "access";
}

export function createAccessToken(
  config: AppConfig,
  user: { id: string; email: string; role: Role }
): string {
  return jwt.sign(
    { email: user.email, role: user.role, type: "access" },
    config.JWT_SECRET,
    {
      subject: user.id,
      issuer: "del-aula-al-mercado",
      expiresIn: config.ACCESS_TOKEN_TTL as SignOptions["expiresIn"]
    }
  );
}

export function verifyAccessToken(config: AppConfig, token: string): AccessTokenPayload {
  const payload = jwt.verify(token, config.JWT_SECRET, {
    issuer: "del-aula-al-mercado"
  });
  if (
    typeof payload === "string" ||
    !payload.sub ||
    payload.type !== "access" ||
    typeof payload.email !== "string" ||
    typeof payload.role !== "string"
  ) {
    throw new Error("Token de acceso inválido");
  }
  return payload as AccessTokenPayload;
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function refreshExpiration(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}
