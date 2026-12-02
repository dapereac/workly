import { describe, expect, it } from "vitest";
import { assertProjectTransition, canTransitionProject } from "../../src/domain/stateMachine";

describe("máquina de estados del proyecto", () => {
  it("permite el flujo feliz", () => {
    expect(canTransitionProject("Borrador", "Publicado")).toBe(true);
    expect(canTransitionProject("Publicado", "En Proceso")).toBe(true);
    expect(canTransitionProject("En Proceso", "Finalizado")).toBe(true);
  });

  it("permite cancelar antes de finalizar", () => {
    expect(canTransitionProject("Borrador", "Cancelado")).toBe(true);
    expect(canTransitionProject("Publicado", "Cancelado")).toBe(true);
    expect(canTransitionProject("En Proceso", "Cancelado")).toBe(true);
  });

  it("bloquea transiciones inválidas", () => {
    expect(canTransitionProject("Borrador", "En Proceso")).toBe(false);
    expect(canTransitionProject("Finalizado", "Cancelado")).toBe(false);
    expect(() => assertProjectTransition("Finalizado", "Publicado")).toThrowError(
      /Transición de proyecto no permitida/
    );
  });
});
