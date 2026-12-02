import { describe, expect, it } from "vitest";
import {
  MatchingPorDisponibilidadStrategy,
  MatchingPorHabilidadesStrategy,
  getMatchingStrategy,
  sortCandidates
} from "../../src/domain/matching";
import { GitHubFacade } from "../../src/integrations/githubFacade";
import { CertificadoFactory } from "../../src/integrations/certificadoFactory";
import type { CertificateView } from "../../src/services/certificateService";

describe("Strategy de matching", () => {
  it("PU-07: 4 tecnologías requeridas y 3 coincidentes dan 75", () => {
    const strategy = new MatchingPorHabilidadesStrategy();
    const score = strategy.calcular(
      { skills: ["React", "Node.js", "PostgreSQL"], availabilityHours: 10 },
      ["React", "Node.js", "PostgreSQL", "Docker"]
    );
    expect(score).toBe(75);
  });

  it("desempata por disponibilidad cuando el puntaje es igual", () => {
    const ordered = sortCandidates([
      { name: "Ana", matchingScore: 75, availabilityHours: 8 },
      { name: "Luis", matchingScore: 75, availabilityHours: 20 },
      { name: "Eva", matchingScore: 100, availabilityHours: 5 }
    ]);
    expect(ordered.map((c) => c.name)).toEqual(["Eva", "Luis", "Ana"]);
  });

  it("la estrategia por disponibilidad premia a quien tiene más horas", () => {
    const strategy = getMatchingStrategy("disponibilidad");
    expect(strategy).toBeInstanceOf(MatchingPorDisponibilidadStrategy);
    const pocas = strategy.calcular({ skills: ["React"], availabilityHours: 5 }, ["React"]);
    const muchas = strategy.calcular({ skills: ["React"], availabilityHours: 20 }, ["React"]);
    expect(muchas).toBeGreaterThan(pocas);
    expect(muchas).toBe(100);
  });
});

describe("Facade de GitHub", () => {
  const github = new GitHubFacade(false);

  it("entiende enlaces de repositorio, rama y pull request", () => {
    expect(github.parse("https://github.com/org/repo")).toEqual({ owner: "org", repo: "repo" });
    expect(github.parse("https://github.com/org/repo/tree/develop")).toMatchObject({ branch: "develop" });
    expect(github.parse("https://github.com/org/repo/pull/12")).toMatchObject({ pullNumber: "12" });
  });

  it("si la validación está apagada acepta el repositorio y no consulta commits", async () => {
    expect(await github.validarRepositorio("https://github.com/org/repo")).toBe("existe");
    expect(await github.obtenerCommits("https://github.com/org/repo")).toEqual([]);
  });
});

describe("Factory de certificados", () => {
  const certificate = {
    qrCode: "cert_prueba",
    studentName: "Ana Restrepo",
    studentUniversity: "UdeA",
    role: "Desarrolladora Frontend",
    projectTitle: "Inventario",
    organizationName: "Fundación Semilla",
    experienceMonths: 6,
    evaluationScore: 5,
    repositoryUrl: "https://github.com/org/repo",
    deploymentUrl: null,
    status: "Vigente",
    issuedAt: new Date("2026-06-15T00:00:00Z"),
    hash: "a".repeat(64),
    signature: "firma",
    verificationUrl: "http://localhost:3000/verificar.html?codigo=cert_prueba"
  } as unknown as CertificateView;

  it("crea la versión JSON con los datos del certificado", async () => {
    const file = await CertificadoFactory.crear("json").generar(certificate);
    expect(file.contentType).toBe("application/json");
    expect(JSON.parse(file.content.toString()).codigo).toBe("cert_prueba");
  });

  it("crea la versión PDF", async () => {
    const file = await CertificadoFactory.crear("pdf").generar(certificate);
    expect(file.contentType).toBe("application/pdf");
    expect(file.content.subarray(0, 4).toString()).toBe("%PDF");
  });
});
