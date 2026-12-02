
export function normalizeSkill(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function calculateMatchingScore(
  studentSkills: readonly string[],
  requiredTechnologies: readonly string[]
): number {
  const required = Array.from(
    new Set(requiredTechnologies.map(normalizeSkill).filter(Boolean))
  );
  if (required.length === 0) {
    return 0;
  }

  const skills = new Set(studentSkills.map(normalizeSkill).filter(Boolean));
  const matched = required.filter((technology) => skills.has(technology)).length;
  return Math.round((matched / required.length) * 10_000) / 100;
}

export interface MatchingCandidate {
  skills: readonly string[];
  availabilityHours: number;
}

// Patrón GoF Strategy (comportamiento): algoritmos de emparejamiento intercambiables
export interface MatchingStrategy {
  readonly nombre: string;
  calcular(candidate: MatchingCandidate, requiredTechnologies: readonly string[]): number;
}

export class MatchingPorHabilidadesStrategy implements MatchingStrategy {
  readonly nombre = "habilidades";

  calcular(candidate: MatchingCandidate, requiredTechnologies: readonly string[]): number {
    return calculateMatchingScore(candidate.skills, requiredTechnologies);
  }
}

export class MatchingPorDisponibilidadStrategy implements MatchingStrategy {
  readonly nombre = "disponibilidad";

  calcular(candidate: MatchingCandidate, requiredTechnologies: readonly string[]): number {
    const skillsScore = calculateMatchingScore(candidate.skills, requiredTechnologies);
    const availabilityScore = Math.min(candidate.availabilityHours / 20, 1) * 100;
    return Math.round((skillsScore * 0.7 + availabilityScore * 0.3) * 100) / 100;
  }
}

export function getMatchingStrategy(nombre?: string): MatchingStrategy {
  return nombre === "disponibilidad"
    ? new MatchingPorDisponibilidadStrategy()
    : new MatchingPorHabilidadesStrategy();
}

export function sortCandidates<T extends { matchingScore: number; availabilityHours: number; name: string }>(
  candidates: T[]
): T[] {
  return [...candidates].sort(
    (a, b) =>
      b.matchingScore - a.matchingScore ||
      b.availabilityHours - a.availabilityHours ||
      a.name.localeCompare(b.name)
  );
}
