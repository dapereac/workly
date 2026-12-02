import { describe, expect, it } from "vitest";
import { isGitHubUrl, isHttpsUrl } from "../../src/domain/url";

describe("validación de URLs", () => {
  it("acepta repositorios, ramas y pull requests de GitHub", () => {
    expect(isGitHubUrl("https://github.com/org/repo")).toBe(true);
    expect(isGitHubUrl("https://github.com/org/repo/tree/main")).toBe(true);
    expect(isGitHubUrl("https://github.com/org/repo/pull/12")).toBe(true);
  });

  it("rechaza HTTP, otros dominios y rutas incompletas", () => {
    expect(isGitHubUrl("http://github.com/org/repo")).toBe(false);
    expect(isGitHubUrl("https://gitlab.com/org/repo")).toBe(false);
    expect(isGitHubUrl("https://github.com/org")).toBe(false);
    expect(isGitHubUrl("no-es-una-url")).toBe(false);
  });

  it("exige HTTPS para despliegues", () => {
    expect(isHttpsUrl("https://app.example.com")).toBe(true);
    expect(isHttpsUrl("http://app.example.com")).toBe(false);
  });
});
