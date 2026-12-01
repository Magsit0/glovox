import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { parseFilters } from "./filters";
import { buildReport } from "./model";
import { loadClubSnapshot } from "./source";
import type { SearchParams } from "./types";

export async function requireClubSession() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessPath(session.user.permissions, "/club")) redirect("/?unauthorized=1");
  return session;
}
export async function getClubReport(params: SearchParams, eventId?: string, paginate = true) {
  const session = await requireClubSession();
  const filters = parseFilters(eventId ? { ...params, event: eventId } : params, session.user.country);
  const loaded = await loadClubSnapshot();
  return buildReport(loaded.data, filters, loaded.source, loaded.sourceError, paginate);
}
