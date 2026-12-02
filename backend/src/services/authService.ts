import type { AppConfig } from "../config";
import { AUDIT_ACTIONS, LOCK_MINUTES, MAX_LOGIN_ATTEMPTS } from "../domain/constants";
import { AppError } from "../errors";
import { businessMetrics } from "../metrics";
import { hashPassword, verifyPassword } from "../auth/password";
import {
  createAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  refreshExpiration
} from "../auth/tokens";
import type {
  StudentProfile,
  OrganizationProfile,
  RecruiterProfile,
  UserProfile,
  UserRecord
} from "../repositories/userRepository";
import { UserRepository } from "../repositories/userRepository";
import { RefreshTokenRepository } from "../repositories/refreshTokenRepository";
import { AuditRepository } from "../repositories/auditRepository";
import type { Role } from "../types";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
  profile: StudentProfile | OrganizationProfile | RecruiterProfile | null;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

function ttlToSeconds(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match) return 900;
  const value = Number(match[1]);
  const unit = match[2];
  const factor = unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : 86400;
  return value * factor;
}

function toPublicUser(user: UserProfile): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    profile: user.profile
  };
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly audit: AuditRepository,
    private readonly config: AppConfig
  ) {}

  async registerStudent(input: {
    name: string;
    email: string;
    password: string;
    university: string;
    career: string;
    semester: number;
    skills: string[];
  }): Promise<AuthResult> {
    await this.assertEmailAvailable(input.email);
    const passwordHash = await hashPassword(input.password);
    const user = await this.users.createStudent({ ...input, passwordHash });
    await this.audit.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      entity: "user",
      entityId: user.id,
      metadata: { role: "Estudiante" }
    });
    return this.buildAuthResult(user);
  }

  async registerOrganization(input: {
    name: string;
    email: string;
    password: string;
    nit: string;
    sector: string;
    organizationType: string;
  }): Promise<AuthResult> {
    await this.assertEmailAvailable(input.email);
    const passwordHash = await hashPassword(input.password);
    const user = await this.users.createOrganization({ ...input, passwordHash });
    await this.audit.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      entity: "user",
      entityId: user.id,
      metadata: { role: "Organizacion" }
    });
    return this.buildAuthResult(user);
  }

  async registerRecruiter(input: {
    name: string;
    email: string;
    password: string;
    company: string;
    position: string;
  }): Promise<AuthResult> {
    await this.assertEmailAvailable(input.email);
    const passwordHash = await hashPassword(input.password);
    const user = await this.users.createRecruiter({ ...input, passwordHash });
    await this.audit.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      entity: "user",
      entityId: user.id,
      metadata: { role: "Reclutador" }
    });
    return this.buildAuthResult(user);
  }

  async login(email: string, password: string, ip?: string): Promise<AuthResult> {
    const user = await this.users.findByEmail(email);
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new AppError(
        423,
        "ACCOUNT_LOCKED",
        `Cuenta bloqueada por ${MAX_LOGIN_ATTEMPTS} intentos fallidos. Intenta de nuevo en ${minutes} minuto(s).`
      );
    }

    if (!user || !(await verifyPassword(user.passwordHash, password))) {
      businessMetrics.loginsFailed.inc();
      await this.audit.record({
        action: AUDIT_ACTIONS.LOGIN_FAILED,
        entity: "auth",
        metadata: { reason: "invalid_credentials" },
        ip
      });
      if (user) {
        const updated = await this.users.registerFailedLogin(user.id, MAX_LOGIN_ATTEMPTS, LOCK_MINUTES);
        if (updated.lockedUntil && updated.lockedUntil > new Date()) {
          await this.audit.record({
            actorId: user.id,
            action: AUDIT_ACTIONS.ACCOUNT_LOCKED,
            entity: "auth",
            entityId: user.id,
            ip
          });
        }
      }
      throw AppError.unauthorized("Correo o contraseña incorrectos");
    }

    await this.users.resetFailedLogins(user.id);

    await this.audit.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.LOGIN_SUCCEEDED,
      entity: "auth",
      entityId: user.id,
      ip
    });
    businessMetrics.loginsSucceeded.inc();
    return this.buildAuthResult(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthResult> {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const token = await this.refreshTokens.findActive(tokenHash);
    if (!token) {
      throw AppError.unauthorized("Refresh token inválido o expirado");
    }
    const user = await this.users.findById(token.userId);
    if (!user) {
      throw AppError.unauthorized("Usuario no encontrado");
    }

    await this.refreshTokens.revokeById(token.id);
    await this.audit.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.TOKEN_REFRESHED,
      entity: "auth",
      entityId: user.id
    });
    return this.buildAuthResult(user);
  }

  async logout(rawRefreshToken: string): Promise<void> {
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const token = await this.refreshTokens.findActive(tokenHash);
    if (token) {
      await this.refreshTokens.revokeById(token.id);
      await this.audit.record({
        actorId: token.userId,
        action: AUDIT_ACTIONS.LOGOUT,
        entity: "auth",
        entityId: token.userId
      });
    }
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.getProfileById(userId);
    if (!user) {
      throw AppError.unauthorized("Usuario no encontrado");
    }
    return toPublicUser(user);
  }

  async bootstrapAdmin(
    input: { name: string; email: string; password: string },
    bootstrapToken: string | undefined
  ): Promise<AuthResult> {
    if (!this.config.BOOTSTRAP_TOKEN || bootstrapToken !== this.config.BOOTSTRAP_TOKEN) {
      throw AppError.forbidden("Token de bootstrap inválido");
    }
    if ((await this.users.countAdmins()) > 0) {
      throw AppError.conflict("Ya existe un administrador; el bootstrap está deshabilitado");
    }
    if (await this.users.findByEmail(input.email)) {
      throw AppError.conflict("Ya existe un usuario con ese correo");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.users.createAdmin({ ...input, passwordHash });
    await this.audit.record({
      actorId: user.id,
      action: AUDIT_ACTIONS.USER_REGISTERED,
      entity: "user",
      entityId: user.id,
      metadata: { role: "Administrador", bootstrap: true }
    });
    return this.buildAuthResult(user);
  }

  async ensureAdmin(): Promise<void> {
    if (!this.config.ADMIN_EMAIL || !this.config.ADMIN_PASSWORD) {
      return;
    }
    const existing = await this.users.findByEmail(this.config.ADMIN_EMAIL);
    if (existing) {
      return;
    }
    const passwordHash = await hashPassword(this.config.ADMIN_PASSWORD);
    await this.users.createAdmin({
      name: "Administrador",
      email: this.config.ADMIN_EMAIL,
      passwordHash
    });
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.users.findByEmail(email)) {
      throw AppError.conflict("Ya existe un usuario con ese correo");
    }
  }

  private async buildAuthResult(user: UserRecord): Promise<AuthResult> {
    const profile = await this.users.getProfileById(user.id);
    if (!profile) {
      throw AppError.internal("No se pudo cargar el perfil del usuario");
    }
    const rawRefreshToken = generateRefreshToken();
    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: hashRefreshToken(rawRefreshToken),
      expiresAt: refreshExpiration(this.config.REFRESH_TOKEN_DAYS)
    });

    return {
      user: toPublicUser(profile),
      accessToken: createAccessToken(this.config, user),
      refreshToken: rawRefreshToken,
      tokenType: "Bearer",
      expiresIn: ttlToSeconds(this.config.ACCESS_TOKEN_TTL)
    };
  }
}
