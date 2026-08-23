import { acreageBand, acreageBandLabel, type AcreageBand } from "./acreage-band";
import { distanceMeters, type LonLat } from "./centroid";
import type { ParcelFeature } from "./features";
import { MIN_PEER_N, median } from "./robust";

export const COMPARABLE_PEER_MAX = 5;
export const COMPARABLE_PEER_MIN = 3;
export const VARIANCE_HIGHLIGHT_THRESHOLD = 0.15;

export interface ComparablePeerRow {
  parcelId: string;
  mapLot: string | null;
  landPerAcre: number | null;
  distanceM: number | null;
  gisAcreage: number | null;
}

export interface ComparablePeersResult {
  parcelId: string;
  cohort: "improved" | "unimproved";
  acreageBand: AcreageBand;
  acreageBandLabel: string;
  targetLandPerAcre: number | null;
  peerMedianLandPerAcre: number | null;
  peerPoolN: number;
  varianceFromMedian: number | null;
  varianceHigh: boolean;
  underpowered: boolean;
  peers: ComparablePeerRow[];
  unavailableReason: string | null;
}

export interface ComparablePeersContext {
  features: ParcelFeature[];
  centroidsByParcelId: Map<string, LonLat>;
  mapLotByParcelId: Map<string, string | null>;
}

function eligibleForLandComparison(feature: ParcelFeature): boolean {
  if (feature.unjoinedFlag) return false;
  if (feature.valuationAllocation === "copied_full_assessment") return false;
  if (feature.landPerGisAcre == null) return false;
  if (feature.gisAcreage == null || feature.gisAcreage <= 0) return false;
  return acreageBand(feature.gisAcreage) != null;
}

function unavailable(
  parcelId: string,
  reason: string,
): ComparablePeersResult {
  return {
    parcelId,
    cohort: "improved",
    acreageBand: "lt2",
    acreageBandLabel: "",
    targetLandPerAcre: null,
    peerMedianLandPerAcre: null,
    peerPoolN: 0,
    varianceFromMedian: null,
    varianceHigh: false,
    underpowered: false,
    peers: [],
    unavailableReason: reason,
  };
}

export function buildComparablePeers(
  parcelId: string,
  ctx: ComparablePeersContext,
): ComparablePeersResult {
  const featureById = new Map(ctx.features.map((f) => [f.parcelId, f] as const));
  const target = featureById.get(parcelId);
  if (!target) {
    return unavailable(parcelId, "Parcel not in analytics feature set.");
  }

  if (target.unjoinedFlag) {
    return unavailable(parcelId, "Parcel has no tax join; peer comparison unavailable.");
  }
  if (target.valuationAllocation === "copied_full_assessment") {
    return unavailable(
      parcelId,
      "Copied full assessment; per-lot land value per acre is not defined.",
    );
  }
  if (target.landPerGisAcre == null) {
    return unavailable(parcelId, "Land value per GIS acre is not available.");
  }

  const band = acreageBand(target.gisAcreage);
  if (!band) {
    return unavailable(parcelId, "GIS acreage band is not available.");
  }

  const cohort: "improved" | "unimproved" = target.vacantFlag ? "unimproved" : "improved";
  const pool = ctx.features.filter(
    (f) =>
      f.vacantFlag === target.vacantFlag &&
      acreageBand(f.gisAcreage) === band &&
      eligibleForLandComparison(f),
  );

  const landValues = pool
    .map((f) => f.landPerGisAcre)
    .filter((v): v is number => v != null);
  const peerMedianLandPerAcre = median(landValues);
  const underpowered = pool.length < MIN_PEER_N;

  const targetCentroid = ctx.centroidsByParcelId.get(parcelId);
  const ranked = pool
    .filter((f) => f.parcelId !== parcelId)
    .map((f) => {
      const peerCentroid = ctx.centroidsByParcelId.get(f.parcelId);
      const distanceM =
        targetCentroid && peerCentroid
          ? distanceMeters(targetCentroid, peerCentroid)
          : null;
      return { feature: f, distanceM };
    })
    .sort((a, b) => {
      if (a.distanceM == null && b.distanceM == null) {
        return a.feature.parcelId.localeCompare(b.feature.parcelId);
      }
      if (a.distanceM == null) return 1;
      if (b.distanceM == null) return -1;
      return a.distanceM - b.distanceM;
    });

  const peerLimit = Math.min(COMPARABLE_PEER_MAX, ranked.length);
  const selected = ranked.slice(0, peerLimit);

  const peers: ComparablePeerRow[] = selected.map(({ feature, distanceM }) => ({
    parcelId: feature.parcelId,
    mapLot: ctx.mapLotByParcelId.get(feature.parcelId) ?? null,
    landPerAcre: feature.landPerGisAcre,
    distanceM,
    gisAcreage: feature.gisAcreage,
  }));

  const targetLandPerAcre = target.landPerGisAcre;
  let varianceFromMedian: number | null = null;
  let varianceHigh = false;
  if (
    targetLandPerAcre != null &&
    peerMedianLandPerAcre != null &&
    peerMedianLandPerAcre > 0
  ) {
    varianceFromMedian = (targetLandPerAcre - peerMedianLandPerAcre) / peerMedianLandPerAcre;
    varianceHigh = Math.abs(varianceFromMedian) > VARIANCE_HIGHLIGHT_THRESHOLD;
  }

  return {
    parcelId,
    cohort,
    acreageBand: band,
    acreageBandLabel: acreageBandLabel(band),
    targetLandPerAcre,
    peerMedianLandPerAcre,
    peerPoolN: pool.length,
    varianceFromMedian,
    varianceHigh,
    underpowered,
    peers,
    unavailableReason: null,
  };
}
