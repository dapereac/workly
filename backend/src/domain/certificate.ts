import { createHash, createHmac, sign, timingSafeEqual, verify } from "node:crypto";

export interface CertificatePayload {
  projectId: string;
  studentId: string;
  role: string;
  repositoryUrl: string;
  deploymentUrl: string | null;
  experienceMonths: number;
}

export interface CertificateSignerConfig {
  mode: "hmac" | "rsa";
  secret?: string;
  privateKey?: string;
  publicKey?: string;
}

export function buildCertificatePayload(input: {
  projectId: string;
  studentId: string;
  role: string;
  repositoryUrl: string;
  deploymentUrl?: string | null;
  experienceMonths: number;
}): CertificatePayload {
  return {
    projectId: input.projectId,
    studentId: input.studentId,
    role: input.role.trim(),
    repositoryUrl: input.repositoryUrl.trim(),
    deploymentUrl: input.deploymentUrl?.trim() || null,
    experienceMonths: input.experienceMonths
  };
}

export function canonicalizeCertificate(payload: CertificatePayload): string {
  return JSON.stringify({
    projectId: payload.projectId,
    studentId: payload.studentId,
    role: payload.role,
    repositoryUrl: payload.repositoryUrl,
    deploymentUrl: payload.deploymentUrl,
    experienceMonths: payload.experienceMonths
  });
}

export function hashCertificate(payload: CertificatePayload): string {
  return createHash("sha256").update(canonicalizeCertificate(payload)).digest("hex");
}

export function signCertificateHash(
  hash: string,
  config: CertificateSignerConfig
): string {
  if (config.mode === "rsa") {
    if (!config.privateKey) {
      throw new Error("CERT_PRIVATE_KEY no configurada para firma RSA");
    }
    return sign("sha256", Buffer.from(hash, "utf8"), config.privateKey).toString("base64");
  }

  if (!config.secret) {
    throw new Error("CERT_SIGNING_SECRET no configurado para firma HMAC");
  }
  return createHmac("sha256", config.secret).update(hash).digest("base64");
}

export function verifyCertificateSignature(
  hash: string,
  signature: string,
  config: CertificateSignerConfig
): boolean {
  try {
    if (config.mode === "rsa") {
      if (!config.publicKey) {
        return false;
      }
      return verify(
        "sha256",
        Buffer.from(hash, "utf8"),
        config.publicKey,
        Buffer.from(signature, "base64")
      );
    }

    if (!config.secret) {
      return false;
    }
    const expected = createHmac("sha256", config.secret).update(hash).digest("base64");
    if (signature.length !== expected.length) {
      return false;
    }
    const expectedBuffer = Buffer.from(expected, "base64");
    const receivedBuffer = Buffer.from(signature, "base64");
    return (
      expectedBuffer.length === receivedBuffer.length &&
      timingSafeEqual(expectedBuffer, receivedBuffer)
    );
  } catch {
    return false;
  }
}
