import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildCertificatePayload,
  canonicalizeCertificate,
  hashCertificate,
  signCertificateHash,
  verifyCertificateSignature,
  type CertificateSignerConfig
} from "../../src/domain/certificate";

const payload = buildCertificatePayload({
  projectId: "11111111-1111-4111-8111-111111111111",
  studentId: "22222222-2222-4222-8222-222222222222",
  role: "Desarrolladora Full Stack",
  repositoryUrl: "https://github.com/org/repo",
  deploymentUrl: "https://app.example.com",
  experienceMonths: 4
});

describe("certificado digital", () => {
  const hmac: CertificateSignerConfig = { mode: "hmac", secret: "test-secret" };

  it("produce un hash SHA-256 determinista", () => {
    expect(hashCertificate(payload)).toBe(hashCertificate({ ...payload }));
    expect(hashCertificate(payload)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("cambia el hash si se altera el rol", () => {
    expect(hashCertificate({ ...payload, role: "Otra" })).not.toBe(hashCertificate(payload));
  });

  it("firma y verifica con HMAC", () => {
    const hash = hashCertificate(payload);
    const signature = signCertificateHash(hash, hmac);
    expect(verifyCertificateSignature(hash, signature, hmac)).toBe(true);
    expect(verifyCertificateSignature(hash, `${signature}x`, hmac)).toBe(false);
  });

  it("detecta un payload alterado", () => {
    const hash = hashCertificate(payload);
    const signature = signCertificateHash(hash, hmac);
    const tampered = hashCertificate({ ...payload, experienceMonths: 99 });
    expect(verifyCertificateSignature(tampered, signature, hmac)).toBe(false);
  });

  it("firma y verifica con RSA", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });
    const rsa: CertificateSignerConfig = {
      mode: "rsa",
      privateKey,
      publicKey
    };
    const hash = hashCertificate(payload);
    const signature = signCertificateHash(hash, rsa);
    expect(verifyCertificateSignature(hash, signature, rsa)).toBe(true);
    expect(
      verifyCertificateSignature(hash, signature, { ...rsa, publicKey: undefined })
    ).toBe(false);
  });

  it("usa una serialización canónica con orden fijo", () => {
    const canonical = canonicalizeCertificate(payload);
    expect(canonical.indexOf("projectId")).toBeLessThan(canonical.indexOf("studentId"));
    expect(canonical).toContain('"deploymentUrl":"https://app.example.com"');
  });
});
