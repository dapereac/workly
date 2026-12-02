import { AUDIT_ACTIONS, ORGANIZATION_PLANS, STUDENT_PLANS } from "../domain/constants";
import { AppError } from "../errors";
import { UserRepository } from "../repositories/userRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { RatingRepository } from "../repositories/ratingRepository";
import {
  updateOrganizationProfileSchema,
  updateRecruiterProfileSchema,
  updateStudentProfileSchema
} from "../validators/schemas";
import type { AuthService } from "./authService";
import type { AuthUser } from "../types";

export class ProfileService {
  constructor(
    private readonly users: UserRepository,
    private readonly ratings: RatingRepository,
    private readonly audit: AuditRepository,
    private readonly auth: AuthService
  ) {}

  async update(actor: AuthUser, body: unknown) {
    if (actor.role === "Estudiante") {
      const input = updateStudentProfileSchema.parse(body);
      await this.users.updateName(actor.id, input.name);
      await this.users.updateStudentProfile(actor.id, input);
    } else if (actor.role === "Organizacion") {
      const input = updateOrganizationProfileSchema.parse(body);
      await this.users.updateName(actor.id, input.name);
      await this.users.updateOrganizationProfile(actor.id, input);
    } else if (actor.role === "Reclutador") {
      const input = updateRecruiterProfileSchema.parse(body);
      await this.users.updateName(actor.id, input.name);
      await this.users.updateRecruiterProfile(actor.id, input);
    } else {
      throw AppError.forbidden("Este rol no tiene un perfil editable");
    }

    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.PROFILE_UPDATED,
      entity: "user",
      entityId: actor.id
    });
    return this.auth.me(actor.id);
  }

  async changePlan(actor: AuthUser, plan: string) {
    const allowed: readonly string[] =
      actor.role === "Estudiante" ? STUDENT_PLANS : actor.role === "Organizacion" ? ORGANIZATION_PLANS : [];
    if (!allowed.includes(plan)) {
      throw AppError.validation(`El plan ${plan} no existe para tu tipo de cuenta`);
    }
    await this.users.setPlan(actor.id, actor.role, plan);
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.PLAN_CHANGED,
      entity: "user",
      entityId: actor.id,
      metadata: { plan }
    });
    return this.auth.me(actor.id);
  }

  async ratingsReceived(actor: AuthUser) {
    if (actor.role !== "Organizacion") {
      throw AppError.forbidden("Solo las organizaciones reciben calificaciones");
    }
    const items = await this.ratings.listByOrganization(actor.id);
    const average = items.length
      ? Math.round((items.reduce((sum, item) => sum + item.score, 0) / items.length) * 10) / 10
      : null;
    return { items, average, total: items.length };
  }
}
