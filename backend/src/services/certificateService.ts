import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { AppConfig } from "../config";
import {
  buildCertificatePayload,
  hashCertificate,
  signCertificateHash,
  verifyCertificateSignature,
  type CertificateSignerConfig
} from "../domain/certificate";
import { AUDIT_ACTIONS } from "../domain/constants";
import { AppError } from "../errors";
import { businessMetrics } from "../metrics";
import { CertificateRepository, type CertificateRecord } from "../repositories/certificateRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { UserRepository, type RecruiterProfile } from "../repositories/userRepository";
import { CertificadoFactory } from "../integrations/certificadoFactory";
import type { GitHubFacade } from "../integrations/githubFacade";
import { paginationMeta } from "../utils/http";
import type { AuthUser } from "../types";

export interface CertificateView {
  id: string;
  projectId: string;
  projectTitle: string;
  studentId: string;
  studentName: string;
  studentUniversity: string;
  role: string;
  repositoryUrl: string;
  deploymentUrl: string | null;
  experienceMonths: number;
  evaluationScore: number | null;
  evaluationComment: string | null;
  organizationId: string;
  organizationName: string;
  technologies: string[];
  studentSkills: string[];
  qrCode: string;
  hash: string;
  signature: string;
  status: string;
  issuedAt: Date;
  revokedAt: Date | null;
  revocationReason: string | null;
  verificationUrl: string;
  hashValid: boolean;
  signatureValid: boolean;
}

export interface TalentQuery {
  page: number;
  limit: number;
  skill?: string;
  technology?: string;
  q?: string;
}

export class CertificateService {
  constructor(
    private readonly certificates: CertificateRepository,
    private readonly audit: AuditRepository,
    private readonly signer: CertificateSignerConfig,
    private readonly config: AppConfig,
    private readonly users: UserRepository,
    private readonly github: GitHubFacade
  ) {}

  async issueForProject(
    client: PoolClient,
    input: {
      projectId: string;
      studentId: string;
      role: string;
      repositoryUrl: string;
      deploymentUrl: string | null;
      experienceMonths: number;
    }
  ): Promise<CertificateRecord> {
    const payload = buildCertificatePayload(input);
    const hash = hashCertificate(payload);
    const signature = signCertificateHash(hash, this.signer);
    const qrCode = `cert_${randomUUID().replace(/-/g, "")}`;

    return this.certificates.create(
      {
        ...input,
        qrCode,
        payload,
        hash,
        signature
      },
      client
    );
  }

  async getById(certificateId: string): Promise<CertificateView> {
    const certificate = await this.certificates.findById(certificateId);
    if (!certificate) {
      throw AppError.notFound("Certificado no encontrado");
    }
    return this.present(certificate);
  }

  async findRecordByProject(projectId: string): Promise<CertificateRecord | null> {
    return this.certificates.findByProject(projectId);
  }

  async getByProject(actor: AuthUser, projectId: string): Promise<CertificateView> {
    const certificate = await this.certificates.findByProject(projectId);
    if (!certificate) {
      throw AppError.notFound("El proyecto no tiene certificado");
    }
    if (
      actor.role !== "Administrador" &&
      actor.id !== certificate.studentId
    ) {
      throw AppError.forbidden("No tiene acceso al certificado del proyecto");
    }
    return this.present(certificate);
  }

  async verify(qrCode: string, ip?: string): Promise<CertificateView> {
    const certificate = await this.certificates.findByQrCode(qrCode);
    if (!certificate) {
      throw AppError.notFound("Certificado no encontrado");
    }

    const hash = hashCertificate(certificate.payload);
    const hashValid = hash === certificate.hash;
    const signatureValid =
      hashValid && verifyCertificateSignature(hash, certificate.signature, this.signer);

    await this.audit.record({
      action: AUDIT_ACTIONS.CERTIFICATE_VERIFIED,
      entity: "certificate",
      entityId: certificate.id,
      metadata: { qrCode, hashValid, signatureValid },
      ip
    });

    businessMetrics.certificatesVerified.inc();
    return this.present(certificate, hashValid, signatureValid);
  }

  async revoke(actor: AuthUser, certificateId: string, reason: string): Promise<CertificateView> {
    if (actor.role !== "Administrador") {
      throw AppError.forbidden("Solo un administrador puede revocar certificados");
    }
    const existing = await this.certificates.findById(certificateId);
    if (!existing) {
      throw AppError.notFound("Certificado no encontrado");
    }
    if (existing.status === "Revocado") {
      return this.present(existing);
    }

    const updated = await this.certificates.revoke(certificateId, reason);
    if (!updated) {
      throw AppError.conflict("No se pudo revocar el certificado");
    }
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.CERTIFICATE_REVOKED,
      entity: "certificate",
      entityId: certificateId,
      metadata: { reason }
    });
    businessMetrics.certificatesRevoked.inc();
    return this.present(updated);
  }

  async listTalent(actor: AuthUser, query: TalentQuery) {
    if (actor.role !== "Reclutador" && actor.role !== "Administrador") {
      throw AppError.forbidden("Solo reclutadores y administradores pueden consultar el talento");
    }
    if (actor.role === "Reclutador") {
      const user = await this.users.getProfileById(actor.id);
      const profile = user?.profile as RecruiterProfile | null;
      if (profile?.verificationStatus !== "Verificado") {
        throw AppError.forbidden("Tu cuenta de reclutador debe estar verificada para ver el catálogo de talento");
      }
    }
    const { items, total } = await this.certificates.listTalent(query);
    return {
      items: items.map((certificate) => this.present(certificate)),
      meta: paginationMeta(query.page, query.limit, total)
    };
  }

  async listAll(query: TalentQuery) {
    const { items, total } = await this.certificates.listTalent({ ...query, includeRevoked: true });
    return {
      items: items.map((certificate) => this.present(certificate)),
      meta: paginationMeta(query.page, query.limit, total)
    };
  }

  async listMine(actor: AuthUser) {
    if (actor.role !== "Estudiante") {
      throw AppError.forbidden("Solo un estudiante tiene certificados");
    }
    const items = await this.certificates.listByStudent(actor.id);
    return items.map((certificate) => this.present(certificate));
  }

  async download(qrCode: string, formato: "pdf" | "json") {
    const certificate = await this.certificates.findByQrCode(qrCode);
    if (!certificate) {
      throw AppError.notFound("Certificado no encontrado");
    }
    return CertificadoFactory.crear(formato).generar(this.present(certificate));
  }

  async commits(qrCode: string) {
    const certificate = await this.certificates.findByQrCode(qrCode);
    if (!certificate) {
      throw AppError.notFound("Certificado no encontrado");
    }
    return this.github.obtenerCommits(certificate.repositoryUrl);
  }

  verificationUrl(qrCode: string): string {
    const base = this.config.CERT_PUBLIC_BASE_URL;
    return base.endsWith("=") ? `${base}${qrCode}` : `${base.replace(/\/$/, "")}/${qrCode}`;
  }

  present(
    certificate: CertificateRecord,
    hashValid?: boolean,
    signatureValid?: boolean
  ): CertificateView {
    const computedHash = hashCertificate(certificate.payload);
    const computedHashValid = hashValid ?? computedHash === certificate.hash;
    const computedSignatureValid =
      signatureValid ??
      (computedHashValid &&
        verifyCertificateSignature(computedHash, certificate.signature, this.signer));

    return {
      id: certificate.id,
      projectId: certificate.projectId,
      projectTitle: certificate.projectTitle,
      studentId: certificate.studentId,
      studentName: certificate.studentName,
      studentUniversity: certificate.studentUniversity,
      role: certificate.role,
      repositoryUrl: certificate.repositoryUrl,
      deploymentUrl: certificate.deploymentUrl,
      experienceMonths: certificate.experienceMonths,
      evaluationScore: certificate.evaluationScore,
      evaluationComment: certificate.evaluationComment,
      organizationId: certificate.organizationId,
      organizationName: certificate.organizationName,
      technologies: certificate.technologies,
      studentSkills: certificate.studentSkills,
      qrCode: certificate.qrCode,
      hash: certificate.hash,
      signature: certificate.signature,
      status: certificate.status,
      issuedAt: certificate.issuedAt,
      revokedAt: certificate.revokedAt,
      revocationReason: certificate.revocationReason,
      verificationUrl: this.verificationUrl(certificate.qrCode),
      hashValid: computedHashValid,
      signatureValid: computedSignatureValid
    };
  }
}
