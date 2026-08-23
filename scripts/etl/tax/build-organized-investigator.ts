/**
 * Build cite-only investigator packets for organized-town observations.
 */
import type { ParcelFeature } from "@/lib/analytics/features";
import {
  buildInvestigatorPacket,
  citeOnlyInvestigate,
  validateHypothesis,
} from "@/lib/analytics/investigator";
import type { Observation } from "@/lib/analytics/observations";
import type { OwnerEntity } from "@/lib/analytics/ownership";
import type { ParcelSnapshot } from "@/lib/analytics/types";
import { MANIFEST_DIR, ensureDirs, readJson, writeJson } from "../paths";
import { requireTownArg } from "./cli";
import {
  ANALYTICS_DIR,
  organizedAnalyticsPaths,
  organizedInvestigatorSummaryManifest,
} from "./paths";

async function main() {
  const townId = requireTownArg();
  const paths = organizedAnalyticsPaths(townId);
  await ensureDirs(ANALYTICS_DIR, MANIFEST_DIR);

  const observations = await readJson<Observation[]>(paths.observations);
  const snapshots = await readJson<ParcelSnapshot[]>(paths.parcelSnapshots);
  const features = await readJson<ParcelFeature[]>(paths.features);
  const entities = await readJson<OwnerEntity[]>(paths.ownerEntities);

  const ctx = { snapshots, features, entities, graphEdges: [] };
  const packets = observations.map((o) => buildInvestigatorPacket(o, ctx));
  const hypotheses = packets.map((packet) => {
    const hypothesis = citeOnlyInvestigate(packet);
    const check = validateHypothesis(packet, hypothesis);
    if (!check.ok) {
      throw new Error(
        `Hypothesis failed cite-only validation for ${hypothesis.observationId}: ${check.errors.join("; ")}`,
      );
    }
    return hypothesis;
  });

  const byClass: Record<string, number> = {};
  for (const h of hypotheses) {
    byClass[h.classification] = (byClass[h.classification] ?? 0) + 1;
  }

  await writeJson(paths.investigatorPackets, packets);
  await writeJson(paths.investigatorHypotheses, hypotheses);
  await writeJson(organizedInvestigatorSummaryManifest(townId), {
    generatedAt: new Date().toISOString(),
    taxYear: snapshots[0]?.taxYear ?? 2025,
    municipalityId: townId,
    packets: packets.length,
    hypotheses: hypotheses.length,
    byClass,
    note: "Cite-only investigator. No new statistics. Not findings of error or wrongdoing.",
  });

  console.log(`  packets:     ${packets.length}`);
  console.log(`  hypotheses:  ${hypotheses.length}`);
  console.log(`  by class:    ${JSON.stringify(byClass)}`);
  console.log(`  wrote ${paths.investigatorHypotheses}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
