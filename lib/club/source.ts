import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getBigQueryClient } from "@/lib/bigquery";
import { snapshotSchema, type Snapshot } from "./types";
import { validateSnapshot } from "./model";
import { readClubWarehouse, warehouseConfig } from "./warehouse";
import { createSourceCache } from "./cache";

type Source = { data: Snapshot; source: "local" | "bigquery" };
const diagnostic = (code: string) => console.error(JSON.stringify({ component: "club_source", status: "refresh_failed", errorType: code }));
const warehouseCache = createSourceCache<Source>({ ttlMs: 60000, retryMs: 30000, onError: diagnostic });
const localCache = createSourceCache<Source>({ ttlMs: 5000, retryMs: 5000, onError: diagnostic });

export async function loadClubSnapshot(): Promise<Source & { sourceError: boolean }> {
  const local = process.env.CLUB_DATA_SOURCE === "local";
  if (local && (process.env.NODE_ENV !== "development" || process.env.VERCEL)) throw new Error("Local Club snapshots are disabled outside local development");
  const key = local ? "local" : `${process.env.BIGQUERY_PROJECT_ID}:${process.env.CLUB_CORE_DATASET ?? "club_core"}`;
  const result = await (local ? localCache : warehouseCache)(key, async () => {
    const data = local ? snapshotSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), ".cache/club-preview/current.json"), "utf8"))) : await readClubWarehouse(getBigQueryClient(), warehouseConfig(process.env.BIGQUERY_PROJECT_ID, process.env.CLUB_CORE_DATASET));
    validateSnapshot(data);
    return { data, source: local ? "local" : "bigquery" };
  });
  return { ...result.value, sourceError: result.sourceError };
}
