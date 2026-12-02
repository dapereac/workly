import type { AppConfig } from "../config";
import type { Pool } from "pg";
import { UserRepository } from "../repositories/userRepository";
import { ProjectRepository } from "../repositories/projectRepository";
import { ApplicationRepository } from "../repositories/applicationRepository";
import { EvaluationRepository } from "../repositories/evaluationRepository";
import { CertificateRepository } from "../repositories/certificateRepository";
import { RefreshTokenRepository } from "../repositories/refreshTokenRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { NotificationRepository } from "../repositories/notificationRepository";
import { AuthService } from "./authService";
import { ProjectService } from "./projectService";
import { ApplicationService } from "./applicationService";
import { MilestoneService } from "./milestoneService";
import { CertificateService } from "./certificateService";
import { EvaluationService } from "./evaluationService";
import { AdminService } from "./adminService";
import { NotificationService } from "./notificationService";
import { ProfileService } from "./profileService";
import { RatingRepository } from "../repositories/ratingRepository";
import { GitHubFacade } from "../integrations/githubFacade";
import { EmailObserver } from "../integrations/emailObserver";
import type { CertificateSignerConfig } from "../domain/certificate";

export interface Services {
  auth: AuthService;
  projects: ProjectService;
  applications: ApplicationService;
  milestones: MilestoneService;
  evaluations: EvaluationService;
  certificates: CertificateService;
  admin: AdminService;
  notifications: NotificationService;
  profiles: ProfileService;
}

export function buildServices(pool: Pool, config: AppConfig): Services {
  const users = new UserRepository(pool);
  const projects = new ProjectRepository(pool);
  const applications = new ApplicationRepository(pool);
  const evaluations = new EvaluationRepository(pool);
  const certificatesRepo = new CertificateRepository(pool);
  const refreshTokens = new RefreshTokenRepository(pool);
  const audit = new AuditRepository(pool);
  const notifications = new NotificationRepository(pool);
  const ratings = new RatingRepository(pool);
  const github = new GitHubFacade(config.GITHUB_VALIDATION, config.GITHUB_TOKEN);

  if (config.SMTP_HOST) {
    notifications.subscribe(new EmailObserver(config, users, notifications));
  }

  const signer: CertificateSignerConfig = {
    mode: config.CERT_SIGNING_MODE,
    secret: config.CERT_SIGNING_SECRET,
    privateKey: config.CERT_PRIVATE_KEY,
    publicKey: config.CERT_PUBLIC_KEY
  };

  const auth = new AuthService(users, refreshTokens, audit, config);
  const certificateService = new CertificateService(certificatesRepo, audit, signer, config, users, github);

  return {
    auth,
    projects: new ProjectService(projects, users, audit),
    applications: new ApplicationService(applications, projects, users, audit, notifications),
    milestones: new MilestoneService(projects, audit, notifications, github),
    evaluations: new EvaluationService(pool, projects, evaluations, certificateService, audit, notifications, ratings),
    certificates: certificateService,
    admin: new AdminService(users, projects, applications, evaluations, certificatesRepo, audit, notifications),
    notifications: new NotificationService(notifications),
    profiles: new ProfileService(users, ratings, audit, auth)
  };
}
