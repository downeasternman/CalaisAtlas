/**
 * Score organized-town parcels against municipality, acreage-band, and kNN peers.
 */
import path from "node:path";
import { polygonCentroid } from "@/lib/analytics/centroid";
import { buildValuationCatalogue } from "@/lib/analytics/catalogue";
import type { ParcelFeature } from "@/lib/analytics/features";
import { buildValuationScores, type PeerParcelInput } from "@/lib/analytics/peers";
import type { ParcelSnapshot } from "@/lib/analytics/types";
import { MANIFEST_DIR, ensureDirs, readJson, writeJson } from "../paths";
import { requireTownArg } from "./cli";
import {
  ANALYTICS_DIR,
  ORGANIZED_PARCELS_GEOJSON,
  organizedAnalyticsPaths,
  organizedValuationCatalogueManifest,
} from "./paths";

async function main() {
  const townId = requireTownArg();
  const paths = organizedAnalyticsPaths(townId);
  await ensureDirs(ANALYTICS_DIR, MANIFEST_DIR);

  const features = await readJson<ParcelFeature[]>(paths.features);
  const snapshots = await readJson<ParcelSnapshot[]>(paths.parcelSnapshots);
  const geo = await readJson<GeoJSON.FeatureCollection>(ORGANIZED_PARCELS_GEOJSON);

  const muniByParcel = new Map(snapshots.map((s) => [s.parcelId, s.municipalityId] as const));
  const centroidByParcel = new Map(
    geo.features
      .filter((f) => String(f.properties?.municipalityId ?? "") === townId)
      .map((f) => {
        const id = String(f.properties?.id ?? "");
        return [id, polygonCentroid(f.geometry)] as const;
      }),
  );

  const inputs: PeerParcelInput[] = features.map((feature) => ({
    feature,
    municipalityId: muniByParcel.get(feature.parcelId) ?? null,
    centroid: centroidByParcel.get(feature.parcelId) ?? null,
  }));

  const missingCentroid = inputs.filter((i) => i.centroid == null).length;
  const scores = buildValuationScores(inputs);
  const catalogue = buildValuationCatalogue(scores);
  const scored = scores.filter((s) => s.scored).length;
  const skippedCopied = scores.filter((s) => s.skipReason === "copied_full_assessment").length;
  const skippedUnjoined = scores.filter((s) => s.skipReason === "unjoined").length;

  await writeJson(paths.valuationScores, scores);
  await writeJson(paths.valuationCatalogue, {
    generatedAt: new Date().toISOString(),
    taxYear: snapshots[0]?.taxYear ?? 2025,
    municipalityId: townId,
    scoredParcels: scored,
    skipped: scores.length - scored,
    ...catalogue,
  });
  await writeJson(organizedValuationCatalogueManifest(townId), {
    generatedAt: new Date().toISOString(),
    taxYear: snapshots[0]?.taxYear ?? 2025,
    municipalityId: townId,
    scoredParcels: scored,
    skipped: scores.length - scored,
    highCount: catalogue.highTaxableResidual.length,
    lowCount: catalogue.lowTaxableResidual.length,
    highTaxableResidual: catalogue.highTaxableResidual,
    lowTaxableResidual: catalogue.lowTaxableResidual,
  });

  console.log(`  valuation scores: ${scores.length} (${scored} scored)`);
  console.log(`  skipped unjoined: ${skippedUnjoined}`);
  console.log(`  skipped copied:   ${skippedCopied}`);
  console.log(`  missing centroid: ${missingCentroid}`);
  console.log(`  catalogue high:   ${catalogue.highTaxableResidual.length}`);
  console.log(`  catalogue low:    ${catalogue.lowTaxableResidual.length}`);
  console.log(`  wrote ${paths.valuationScores}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
