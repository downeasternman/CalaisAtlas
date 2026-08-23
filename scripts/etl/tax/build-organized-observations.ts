/**
 * Build deterministic organized-town observations from F2–F5 artifacts.
 */
import { organizedObservationConfig } from "@/lib/analytics/observation-config";
import { buildObservations } from "@/lib/analytics/observations";
import type { ParcelFeature } from "@/lib/analytics/features";
import type { GraphEdge, OwnerEntity } from "@/lib/analytics/ownership";
import type { ParcelValuationScore } from "@/lib/analytics/peers";
import type { ParcelSpatialFeature, SpatialNeighborRow } from "@/lib/analytics/spatial";
import type { ParcelSnapshot, TaxRecordSnapshot } from "@/lib/analytics/types";
import { loadOrganizedTownsManifest } from "@/lib/tax/organized-municipalities";
import { MANIFEST_DIR, ensureDirs, readJson, writeJson } from "../paths";
import { requireTownArg } from "./cli";
import {
  ANALYTICS_DIR,
  organizedAnalyticsPaths,
  organizedObservationCatalogueManifest,
} from "./paths";

async function main() {
  const townId = requireTownArg();
  const paths = organizedAnalyticsPaths(townId);
  await ensureDirs(ANALYTICS_DIR, MANIFEST_DIR);

  const [
    snapshots,
    features,
    scores,
    spatial,
    neighbors,
    entities,
    graph,
    taxRecordSnapshots,
    organized,
  ] = await Promise.all([
    readJson<ParcelSnapshot[]>(paths.parcelSnapshots),
    readJson<ParcelFeature[]>(paths.features),
    readJson<ParcelValuationScore[]>(paths.valuationScores),
    readJson<ParcelSpatialFeature[]>(paths.spatial),
    readJson<SpatialNeighborRow[]>(paths.neighbors),
    readJson<OwnerEntity[]>(paths.ownerEntities),
    readJson<{ edges: GraphEdge[] }>(paths.ownershipGraph),
    readJson<TaxRecordSnapshot[]>(paths.taxRecordSnapshots),
    loadOrganizedTownsManifest(),
  ]);

  const taxSourceId = snapshots[0]?.taxSourceId ?? `org-${townId}-commitment-2025`;
  const territory = organizedObservationConfig(townId, taxSourceId);

  const observations = buildObservations({
    runId: `${townId}-obs-2025`,
    taxYear: snapshots[0]?.taxYear ?? 2025,
    createdAt: new Date().toISOString(),
    gitSha: process.env.GIT_SHA ?? null,
    territory,
    snapshots,
    features,
    scores,
    spatial,
    neighbors,
    entities,
    graphEdges: graph.edges,
    taxRecordSnapshots,
    organizedMunicipalityIds: organized.towns.map((t) => t.id),
  });

  const byType: Record<string, number> = {};
  for (const o of observations) {
    byType[o.observationType] = (byType[o.observationType] ?? 0) + 1;
  }

  await writeJson(paths.observations, observations);
  await writeJson(organizedObservationCatalogueManifest(townId), {
    generatedAt: new Date().toISOString(),
    taxYear: snapshots[0]?.taxYear ?? 2025,
    municipalityId: townId,
    count: observations.length,
    byType,
    note: "Deterministic combination scans. Not findings of error or wrongdoing.",
    catalogue: observations.map((o) => ({
      id: o.id,
      observationType: o.observationType,
      unit: o.unit,
      scope: o.scope,
      priority: o.priority,
      parcelCount: o.parcelIds.length,
      ownerIds: o.ownerIds,
      hypothesis: o.hypotheses[0]?.text ?? null,
    })),
  });

  console.log(`  observations: ${observations.length}`);
  for (const [type, n] of Object.entries(byType).sort()) {
    console.log(`    ${type}: ${n}`);
  }
  console.log(`  wrote ${paths.observations}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
