import { describe, expect, it } from "vitest";
import { calculateMatchingScore, normalizeSkill } from "../../src/domain/matching";

describe("matching", () => {
  it("calcula 75 cuando coinciden 3 de 4 tecnologías", () => {
    expect(
      calculateMatchingScore(
        ["React", "Node.js", "PostgreSQL", "Git"],
        ["React", "Node.js", "PostgreSQL", "Docker"]
      )
    ).toBe(75);
  });

  it("ignora mayúsculas, espacios y tildes", () => {
    expect(normalizeSkill("  Node.js ")).toBe("node.js");
    expect(calculateMatchingScore(["REACT", "node.js"], ["react", "Node.js"])).toBe(100);
  });

  it("no cuenta tecnologías duplicadas", () => {
    expect(calculateMatchingScore(["React"], ["React", "react", "REACT"])).toBe(100);
  });

  it("devuelve 0 si no hay tecnologías requeridas", () => {
    expect(calculateMatchingScore(["React"], [])).toBe(0);
  });

  it("devuelve 0 cuando no hay coincidencias", () => {
    expect(calculateMatchingScore(["React"], ["Docker", "Kubernetes"])).toBe(0);
  });
});
