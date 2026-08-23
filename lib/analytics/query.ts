import type { MetricScore, ParcelValuationScore } from "./peers";
import type { Observation } from "./observations";
import type { ObservationRuleId } from "./observation-config";

const ARTIFACT_OBSERVATION_TYPES = new Set<ObservationRuleId>([
  "township_join_gap",
  "unjoined_plat_hole",
  "unjoined_tax_records",
  "copied_multilot_acre_spread",
]);

export function indexValuationScores(
  scores: ParcelValuationScore[],
): Map<string, ParcelValuationScore> {
  return new Map(scores.map((score) => [score.parcelId, score]));
}

export function indexObservations(
  observations: Observation[],
): Map<string, Observation[]> {
  const byParcel = new Map<string, Observation[]>();
  for (const observation of observations) {
    for (const parcelId of observation.parcelIds) {
      const list = byParcel.get(parcelId) ?? [];
      list.push(observation);
      byParcel.set(parcelId, list);
    }
  }
  return byParcel;
}

export function getBestPoweredTaxableMetric(
  score: ParcelValuationScore | null | undefined,
): MetricScore | null {
  if (!score?.scored) return null;
  const metric =
    score.taxableBand && !score.taxableBand.peer.underpowered
      ? score.taxableBand
      : score.taxableTownship && !score.taxableTownship.peer.underpowered
        ? score.taxableTownship
        : score.taxableKnn && !score.taxableKnn.peer.underpowered
          ? score.taxableKnn
          : null;
  return metric;
}

export function getPeerMetricsForParcel(
  parcelId: string,
  scoresByParcel: Map<string, ParcelValuationScore>,
): {
  parcelId: string;
  score: ParcelValuationScore | null;
  bestTaxableMetric: MetricScore | null;
} {
  const score = scoresByParcel.get(parcelId) ?? null;
  return {
    parcelId,
    score,
    bestTaxableMetric: getBestPoweredTaxableMetric(score),
  };
}

export function filterPublicObservations(observations: Observation[]): Observation[] {
  return observations.filter((observation) => {
    if (observation.priority === "suppressed") return false;
    if (ARTIFACT_OBSERVATION_TYPES.has(observation.observationType as ObservationRuleId)) {
      return false;
    }
    return true;
  });
}

export function observationsForParcel(
  parcelId: string,
  observations: Observation[],
  publicOnly = true,
): Observation[] {
  const hits = observations.filter((observation) => observation.parcelIds.includes(parcelId));
  return publicOnly ? filterPublicObservations(hits) : hits;
}
