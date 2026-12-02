import type { AppConfig } from "../config";
import type { AuthService } from "../services/authService";
import type { ProjectService } from "../services/projectService";
import type { ApplicationService } from "../services/applicationService";
import type { MilestoneService } from "../services/milestoneService";
import type { EvaluationService } from "../services/evaluationService";
import type { CertificateService } from "../services/certificateService";
import type { AdminService } from "../services/adminService";
import type { NotificationService } from "../services/notificationService";
import type { ProfileService } from "../services/profileService";

export interface RouteContext {
  config: AppConfig;
  services: {
    auth: AuthService;
    projects: ProjectService;
    applications: ApplicationService;
    milestones: MilestoneService;
    evaluations: EvaluationService;
    certificates: CertificateService;
    admin: AdminService;
    notifications: NotificationService;
    profiles: ProfileService;
  };
}
