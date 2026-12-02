import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildCertificatePayload,
  hashCertificate,
  signCertificateHash,
  verifyCertificateSignature
} from "../../src/domain/certificate";
import { calculateMatchingScore, normalizeSkill } from "../../src/domain/matching";

const skill = fc.string({ minLength: 1, maxLength: 30 });

describe("propiedades de dominio", () => {
  it("el matching siempre está entre 0 y 100 y es simétrico ante duplicados", () => {
    fc.assert(
      fc.property(
        fc.array(skill, { maxLength: 20 }),
        fc.array(skill, { minLength: 1, maxLength: 20 }),
        (studentSkills, required) => {
          const score = calculateMatchingScore(studentSkills, required);
          expect(score).toBeGreaterThanOrEqual(0);
          expect(score).toBeLessThanOrEqual(100);

          const duplicated = [...required, ...required];
          expect(calculateMatchingScore(studentSkills, duplicated)).toBe(score);
        }
      ),
      { numRuns: 200 }
    );
  });

  it("normalizar una habilidad es idempotente", () => {
    fc.assert(
      fc.property(skill, (value) => {
        const once = normalizeSkill(value);
        expect(normalizeSkill(once)).toBe(once);
      }),
      { numRuns: 100 }
    );
  });

  it("cualquier payload produce un hash SHA-256 y una firma verificable", () => {
    const signer = { mode: "hmac" as const, secret: "property-test-secret" };
    fc.assert(
      fc.property(
        fc.uuid(),
        fc.uuid(),
        fc.string({ minLength: 1, maxLength: 80 }),
        fc.string({ minLength: 10, maxLength: 200 }),
        fc.integer({ min: 0, max: 120 }),
        (projectId, studentId, role, repositoryUrl, experienceMonths) => {
          const payload = buildCertificatePayload({
            projectId,
            studentId,
            role,
            repositoryUrl,
            experienceMonths
          });
          const hash = hashCertificate(payload);
          expect(hash).toMatch(/^[a-f0-9]{64}$/);
          const signature = signCertificateHash(hash, signer);
          expect(verifyCertificateSignature(hash, signature, signer)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
