/**
 * Project organized-town parcels to EPSG:26919; spatial neighbors and lag.
 */
import { writeFile } from "node:fs/promises";
import type { ParcelFeature } from "@/lib/analytics/features";
import {
  buildSpatialLayer,
  type SpatialParcelInput,
} from "@/lib/analytics/spatial";
import { MANIFEST_DIR, ensureDirs, readJson, writeJson } from "../paths";
import { requireTownArg } from "./cli";
import {
  ANALYTICS_DIR,
  ORGANIZED_PARCELS_GEOJSON,
  organizedAnalyticsPaths,
  organizedSpatialSummaryManifest,
} from "./paths";

const ISOLATION_TOP_N = 25;

async function main() {
  const townId = requireTownArg();
  const paths = organizedAnalyticsPaths(townId);
  await ensureDirs(ANALYTICS_DIR, MANIFEST_DIR);

  const features = await readJson<ParcelFeature[]>(paths.features);
  const geo = await readJson<GeoJSON.FeatureCollection>(ORGANIZED_PARCELS_GEOJSON);
  const featureById = new Map(features.map((f) => [f.parcelId, f] as const));

  const inputs: SpatialParcelInput[] = geo.features
    .filter((f) => String(f.properties?.municipalityId ?? "") === townId)
    .map((f) => {
      const parcelId = String(f.properties?.id ?? "");
      return {
        parcelId,
        geometry: f.geometry,
        feature: featureById.get(parcelId) ?? null,
      };
    });

  const layer = buildSpatialLayer(inputs);
  const withGeom = layer.features.filter((f) => f.areaM2 != null);
  const withTouch = layer.features.filter((f) => f.touchCount > 0).length;
  const isolated = [...layer.features]
    .filter((f) => f.nnDistanceM != null)
    .sort((a, b) => (b.nnDistanceM ?? 0) - (a.nnDistanceM ?? 0))
    .slice(0, ISOLATION_TOP_N)
    .map((f) => ({
      parcelId: f.parcelId,
      nnDistanceM: f.nnDistanceM,
      touchCount: f.touchCount,
      compactness: f.compactness,
      lagSkipReason: f.lagSkipReason,
    }));

  await writeJson(paths.spatial, layer.features);
  await writeFile(paths.neighbors, JSON.stringify(layer.neighbors), "utf8");
  await writeJson(organizedSpatialSummaryManifest(townId), {
    generatedAt: new Date().toISOString(),
    municipalityId: townId,
    crs: "EPSG:26919",
    snapM: 2,
    knnK: 25,
    parcels: layer.features.length,
    withGeometry: withGeom.length,
    withTouches: withTouch,
    neighborRows: layer.neighbors.length,
    knnRows: layer.neighbors.filter((n) => n.kind === "knn").length,
    touchRows: layer.neighbors.filter((n) => n.kind === "touch").length,
    lagTaxableKnnSet: layer.features.filter((f) => f.lagTaxableKnn != null).length,
    lagResidualKnnSet: layer.features.filter((f) => f.lagResidualTaxableKnn != null).length,
    unjoinedNotScoredAsColdSpots: layer.features.filter((f) => f.lagSkipReason === "unjoined")
      .length,
    mostIsolated: isolated,
  });

  console.log(`  spatial parcels:    ${layer.features.length} (${withGeom.length} with geometry)`);
  console.log(`  with touches:       ${withTouch}`);
  console.log(`  neighbor rows:      ${layer.neighbors.length}`);
  console.log(`  wrote ${paths.spatial}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
