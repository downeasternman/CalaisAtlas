import { describe, expect, it } from "vitest";
import {
  buildComparablePeers,
  COMPARABLE_PEER_MAX,
  VARIANCE_HIGHLIGHT_THRESHOLD,
  type ComparablePeersContext,
} from "@/lib/analytics/comparable-peers";
import type { ParcelFeature, ValuationAllocation } from "@/lib/analytics/features";
import { MIN_PEER_N } from "@/lib/analytics/robust";

function makeFeature(
  parcelId: string,
  opts: {
    gisAcreage?: number;
    landPerGisAcre?: number | null;
    vacant?: boolean;
    unjoined?: boolean;
    allocation?: ValuationAllocation;
  } = {},
): ParcelFeature {
  const vacant = opts.vacant ?? false;
  return {
    id: `${parcelId}|features`,
    snapshotId: `${parcelId}|2025|2025-01-01`,
    runId: "test",
    parcelId,
    taxYear: 2025,
    geometryAsOf: "2025-01-01",
    gisAcreage: opts.gisAcreage ?? 1,
    taxAcreage: null,
    land: null,
    building: vacant ? 0 : 50000,
    taxable: null,
    exemption: null,
    landPlusBuilding: null,
    taxableMinusLandBuilding: null,
    valuePerGisAcre: null,
    landPerGisAcre: opts.landPerGisAcre ?? 10000,
    buildingPerGisAcre: null,
    buildingLandRatio: null,
    vacantFlag: vacant,
    unjoinedFlag: opts.unjoined ?? false,
    tplFamily: null,
    multiLotGroupId: null,
    lotCountInGroup: null,
    valuationAllocation: opts.allocation ?? null,
  };
}

function makeCtx(
  features: ParcelFeature[],
  centroids: Record<string, { lon: number; lat: number }> = {},
  mapLots: Record<string, string> = {},
): ComparablePeersContext {
  const centroidsByParcelId = new Map(
    Object.entries(centroids).map(([id, c]) => [id, c] as const),
  );
  const mapLotByParcelId = new Map(
    Object.entries(mapLots).map(([id, lot]) => [id, lot] as const),
  );
  return { features, centroidsByParcelId, mapLotByParcelId };
}

describe("comparable peers", () => {
  it("filters pool by acreage band and cohort and skips unjoined/copied peers", () => {
    const targetId = "org-calais-target";
    const sameBandPeers = Array.from({ length: MIN_PEER_N }, (_, i) =>
      makeFeature(`org-calais-peer-${i}`, { gisAcreage: 1, landPerGisAcre: 10000 }),
    );
    const otherBand = makeFeature("org-calais-big", {
      gisAcreage: 5,
      landPerGisAcre: 5000,
    });
    const otherCohort = makeFeature("org-calais-vacant", {
      vacant: true,
      landPerGisAcre: 3000,
    });
    const unjoined = makeFeature("org-calais-unjoined", { unjoined: true });
    const copied = makeFeature("org-calais-copied", {
      allocation: "copied_full_assessment",
      landPerGisAcre: 8000,
    });

    const target = makeFeature(targetId, { landPerGisAcre: 12000 });
    const features = [
      target,
      ...sameBandPeers,
      otherBand,
      otherCohort,
      unjoined,
      copied,
    ];

    const centroids: Record<string, { lon: number; lat: number }> = {
      [targetId]: { lon: -67.2, lat: 45.2 },
    };
    for (const f of sameBandPeers) {
      centroids[f.parcelId] = { lon: -67.2 + 0.01, lat: 45.2 };
    }

    const result = buildComparablePeers(targetId, makeCtx(features, centroids));

    expect(result.unavailableReason).toBeNull();
    expect(result.peerPoolN).toBe(MIN_PEER_N + 1);
    expect(result.peerMedianLandPerAcre).toBe(10000);
    expect(result.peers.length).toBeLessThanOrEqual(COMPARABLE_PEER_MAX);
    expect(result.peers.every((p) => p.parcelId !== otherBand.parcelId)).toBe(true);
    expect(result.peers.every((p) => p.parcelId !== otherCohort.parcelId)).toBe(true);
    expect(result.peers.every((p) => p.parcelId !== unjoined.parcelId)).toBe(true);
    expect(result.peers.every((p) => p.parcelId !== copied.parcelId)).toBe(true);
  });

  it("returns up to five nearest peers by centroid distance", () => {
    const targetId = "org-calais-center";
    const target = makeFeature(targetId, { landPerGisAcre: 10000 });
    const peers = Array.from({ length: 8 }, (_, i) =>
      makeFeature(`org-calais-near-${i}`, { landPerGisAcre: 10000 }),
    );

    const centroids: Record<string, { lon: number; lat: number }> = {
      [targetId]: { lon: 0, lat: 0 },
    };
    for (let i = 0; i < peers.length; i++) {
      const offset = (i + 1) * 0.001;
      centroids[peers[i].parcelId] = { lon: offset, lat: 0 };
    }

    const result = buildComparablePeers(
      targetId,
      makeCtx([target, ...peers], centroids),
    );

    expect(result.peers.length).toBe(COMPARABLE_PEER_MAX);
    const distances = result.peers.map((p) => p.distanceM);
    expect(distances.every((d) => d != null)).toBe(true);
    for (let i = 1; i < distances.length; i++) {
      expect(distances[i]!).toBeGreaterThanOrEqual(distances[i - 1]!);
    }
    expect(result.peers[0]?.parcelId).toBe("org-calais-near-0");
  });

  it("flags variance above 15% from peer median land per GIS acre", () => {
    const targetId = "org-calais-high";
    const target = makeFeature(targetId, { landPerGisAcre: 13000 });
    const peers = Array.from({ length: MIN_PEER_N }, (_, i) =>
      makeFeature(`org-calais-base-${i}`, { landPerGisAcre: 10000 }),
    );

    const result = buildComparablePeers(targetId, makeCtx([target, ...peers]));

    expect(result.peerMedianLandPerAcre).toBe(10000);
    expect(result.varianceFromMedian).toBe(0.3);
    expect(result.varianceHigh).toBe(true);
    expect(result.varianceFromMedian!).toBeGreaterThan(VARIANCE_HIGHLIGHT_THRESHOLD);
  });

  it("does not flag variance within 15% of peer median", () => {
    const targetId = "org-calais-close";
    const target = makeFeature(targetId, { landPerGisAcre: 11000 });
    const peers = Array.from({ length: MIN_PEER_N }, (_, i) =>
      makeFeature(`org-calais-base-${i}`, { landPerGisAcre: 10000 }),
    );

    const result = buildComparablePeers(targetId, makeCtx([target, ...peers]));

    expect(result.varianceFromMedian).toBe(0.1);
    expect(result.varianceHigh).toBe(false);
  });

  it("returns unavailable for unjoined target parcel", () => {
    const targetId = "org-calais-unjoined-target";
    const target = makeFeature(targetId, { unjoined: true });
    const result = buildComparablePeers(targetId, makeCtx([target]));

    expect(result.unavailableReason).toBe(
      "Parcel has no tax join; peer comparison unavailable.",
    );
    expect(result.peers).toHaveLength(0);
  });

  it("marks underpowered when peer pool is below MIN_PEER_N", () => {
    const targetId = "org-calais-small-pool";
    const target = makeFeature(targetId, { landPerGisAcre: 10000 });
    const peers = Array.from({ length: 4 }, (_, i) =>
      makeFeature(`org-calais-small-${i}`, { landPerGisAcre: 10000 }),
    );

    const result = buildComparablePeers(targetId, makeCtx([target, ...peers]));

    expect(result.peerPoolN).toBe(5);
    expect(result.underpowered).toBe(true);
    expect(result.peers.length).toBe(4);
  });
});
