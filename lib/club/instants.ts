/** Prisma's legacy timestamp-without-zone columns store UTC, not server-local time. */
export function sourceInstant(value: unknown): string {
  const raw = value && typeof value === "object" && "value" in value ? value.value : value;
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})?$/.test(raw)) throw new Error("Invalid source timestamp");
  return new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(raw) ? raw : `${raw}Z`).toISOString();
}
