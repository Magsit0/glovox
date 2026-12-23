/**
 * Equipos internos de Glovox (columna `data.users.team`). Seguro de importar en
 * cliente: solo trae el tipo desde el schema.
 *
 * El orden es el que se muestra en los selects de /admin/users. Agregar un
 * equipo = sumarlo al enum `teamEnum` en db/schema.ts (migración) y aquí.
 */
import type { Team } from "@/db/schema";

export const TEAMS: readonly { value: Team; label: string }[] = [
  { value: "gerencia", label: "Gerencia" },
  { value: "produccion", label: "Producción" },
  { value: "admin_finanzas", label: "Admin y finanzas" },
  { value: "marketing", label: "Marketing" },
  { value: "data_tech", label: "Data y tech" },
  { value: "operaciones", label: "Operaciones" },
  { value: "creatividad", label: "Creatividad" },
  { value: "marcas", label: "Marcas" },
];

export const NO_TEAM_LABEL = "Sin equipo";

const TEAM_VALUES = new Set<string>(TEAMS.map((t) => t.value));

export function isTeam(v: unknown): v is Team {
  return typeof v === "string" && TEAM_VALUES.has(v);
}
