/**
 * Normalize organized-town owners, similar-name graph, concentration.
 */
import path from "node:path";
import type { ParcelFeature } from "@/lib/analytics/features";
import { buildOwnershipLayer } from "@/lib/analytics/ownership";
import type { SpatialNeighborRow } from "@/lib/analytics/spatial";
import type { ParcelSnapshot } from "@/lib/analytics/types";
import { MANIFEST_DIR, ensureDirs, readJson, writeJson } from "../paths";
import { requireTownArg } from "./cli";
import { ANALYTICS_DIR, organizedAnalyticsPaths } from "./paths";

async function main() {
  const townId = requireTownArg();
  const paths = organizedAnalyticsPaths(townId);
  await ensureDirs(ANALYTICS_DIR, MANIFEST_DIR);

  const snapshots = await readJson<ParcelSnapshot[]>(paths.parcelSnapshots);
  const features = await readJson<ParcelFeature[]>(paths.features);
  const neighbors = await readJson<SpatialNeighborRow[]>(paths.neighbors);

  const layer = buildOwnershipLayer({
    snapshots,
    features,
    neighbors: neighbors.map((n) => ({
      parcelId: n.parcelId,
      neighborId: n.neighborId,
      kind: n.kind,
    })),
  });

  const similar = layer.graph.edges.filter((e) => e.type === "similar_name");
  const localAcres = layer.concentration.filter(
    (r) => r.scope === townId && r.metric === "gis_acres",
  );

  await writeJson(paths.ownerEntities, layer.entities);
  await writeJson(paths.ownershipGraph, layer.graph);
  await writeJson(paths.ownershipClusters, layer.clusters);
  await writeJson(path.join(MANIFEST_DIR, `${townId}-ownership-summary.json`), {
    generatedAt: new Date().toISOString(),
    municipalityId: townId,
    entities: layer.entities.length,
    similarNameEdges: similar.length,
    clusters: layer.clusters.length,
    topGisAcres: localAcres.slice(0, 10),
  });

  console.log(`  owner entities:     ${layer.entities.length}`);
  console.log(`  similar-name edges: ${similar.length}`);
  console.log(`  clusters:           ${layer.clusters.length}`);
  console.log(`  wrote ${paths.ownerEntities}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
