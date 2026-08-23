import { describe, expect, it } from "vitest";
import { buildParcelFeature } from "@/lib/analytics/features";
import { FORBIDDEN_VOCABULARY } from "@/lib/analytics/investigator";
import {
  organizedObservationConfig,
  UT_OBSERVATION_CONFIG,
} from "@/lib/analytics/observation-config";
import { buildObservations } from "@/lib/analytics/observations";
import type { ParcelValuationScore } from "@/lib/analytics/peers";
import type { GraphEdge, OwnerEntity } from "@/lib/analytics/ownership";
import type { ParcelSnapshot } from "@/lib/analytics/types";

function baseSnapshot(parcelId: string, owner: string, overrides: Partial<ParcelSnapshot> = {}): ParcelSnapshot {
  return {
    id: `${parcelId}|2025|2025-01-01`,
    runId: "test-run",
    parcelId,
    taxYear: 2025,
    geometryAsOf: "2025-01-01",
    territoryType: "organized",
    municipalityId: "calais",
    taxMunicipalityId: "calais",
    tpl: null,
    mapLot: "001-001",
    propertyId: null,
    accountNumber: "100",
    ownerNameRaw: owner,
    mailAddressRaw: null,
    assessedLandValueSource: "50000",
    assessedLandValueNumeric: 50000,
    assessedBuildingValueSource: "0",
    assessedBuildingValueNumeric: 0,
    assessedTotalValueSource: "50000",
    assessedTotalValueNumeric: 50000,
    assessedExemptionValueSource: null,
    assessedExemptionValueNumeric: null,
    assessedPersonalPropertyValueSource: null,
    assessedPersonalPropertyValueNumeric: null,
    taxAmountSource: null,
    taxAmountNumeric: null,
    percentOwnershipSource: null,
    gisAcreageSource: "100",
    gisAcreageNumeric: 100,
    taxAcreageSource: null,
    taxAcreageNumeric: null,
    acreageDiscrepancy: null,
    joinMethod: "account_map_lot",
    joinConfidence: 1,
    hasAssessment: true,
    taxRecordId: null,
    taxSourceId: "org-calais-commitment-2025",
    geometrySourceId: "megis-organized-parcels",
    attrsRaw: null,
    ...overrides,
  };
}

function emptyScore(parcelId: string): ParcelValuationScore {
  return {
    id: `${parcelId}|valuation`,
    featureId: `${parcelId}|2025|2025-01-01|features`,
    parcelId,
    taxYear: 2025,
    municipalityId: "calais",
    vacantFlag: true,
    scored: false,
    skipReason: "unjoined",
    taxableTownship: null,
    taxableBand: null,
    taxableKnn: null,
    valuePerAcreTownship: null,
    valuePerAcreBand: null,
    valuePerAcreKnn: null,
  };
}

describe("analytics observations", () => {
  const baseInput = {
    runId: "test-obs",
    taxYear: 2025,
    createdAt: "2025-01-01T00:00:00.000Z",
    gitSha: null,
    spatial: [],
    neighbors: [],
    graphEdges: [] as GraphEdge[],
    entities: [] as OwnerEntity[],
    taxRecordSnapshots: [],
    organizedMunicipalityIds: ["calais"],
  };

  it("UT config keeps mail_organized rule but returns zero on benign organized-mail fixture", () => {
    const snap = baseSnapshot("ut-test-1", "OWNER A", {
      territoryType: "ut",
      municipalityId: "trescott-twp",
      taxMunicipalityId: "calais",
    });
    const observations = buildObservations({
      ...baseInput,
      territory: UT_OBSERVATION_CONFIG,
      snapshots: [snap],
      features: [buildParcelFeature(snap)],
      scores: [emptyScore("ut-test-1")],
    });
    expect(observations.some((o) => o.observationType === "mail_organized_peer_deviant")).toBe(
      false,
    );
  });

  it("Calais config never emits UT-only observation types", () => {
    const snap = baseSnapshot("org-calais-a", "OWNER A");
    const observations = buildObservations({
      ...baseInput,
      territory: organizedObservationConfig("calais", "org-calais-commitment-2025"),
      snapshots: [snap],
      features: [buildParcelFeature(snap)],
      scores: [emptyScore("org-calais-a")],
    });
    const types = new Set(observations.map((o) => o.observationType));
    expect(types.has("township_join_gap")).toBe(false);
    expect(types.has("unjoined_plat_hole")).toBe(false);
    expect(types.has("mail_organized_peer_deviant")).toBe(false);
  });

  it("suppresses institutional high_local_share_low_vpa on Calais", () => {
    const snap = baseSnapshot("org-calais-inst", "TYPHOON LLC");
    const feature = buildParcelFeature(snap);
    const entity: OwnerEntity = {
      id: "owner:TYPHOON LLC",
      nameNormalized: "TYPHOON LLC",
      entityType: "corporate",
      institutionalBaseline: true,
      rawExamples: ["TYPHOON LLC"],
      parcelCount: 1,
      gisAcres: 100,
      taxable: 50000,
      townshipCount: 1,
      townshipIds: ["calais"],
      townshipShares: [
        {
          municipalityId: "calais",
          parcelCount: 1,
          gisAcres: 100,
          taxable: 50000,
          acreShare: 0.25,
          taxableShare: 0.25,
        },
      ],
      maxTownshipAcreShare: 0.25,
      utAcreShare: null,
      utTaxableShare: null,
      contiguousComponentCount: 1,
      maxContiguousGisAcres: 100,
      maxKnnNeighborhoodAcreShare: null,
    };
    const score: ParcelValuationScore = {
      id: "score",
      featureId: feature.id,
      parcelId: snap.parcelId,
      taxYear: 2025,
      municipalityId: "calais",
      vacantFlag: true,
      scored: true,
      skipReason: null,
      taxableTownship: null,
      taxableBand: null,
      taxableKnn: null,
      valuePerAcreTownship: {
        observed: 10,
        expected: 500,
        residual: -490,
        percentile: 0.02,
        madLog: null,
        repeatedValueClass: false,
        peer: {
          kind: "township",
          id: "calais|v",
          n: 20,
          underpowered: false,
          vacant: true,
          band: null,
        },
      },
      valuePerAcreBand: null,
      valuePerAcreKnn: null,
    };

    const observations = buildObservations({
      ...baseInput,
      territory: organizedObservationConfig("calais", "org-calais-commitment-2025"),
      snapshots: [snap],
      features: [feature],
      scores: [score],
      entities: [entity],
    });

    const hit = observations.find((o) => o.observationType === "high_local_share_low_vpa");
    expect(hit).toBeDefined();
    expect(hit?.priority).toBe("suppressed");
  });

  it("uses cite-only vocabulary in observation hypotheses", () => {
    const a = baseSnapshot("org-calais-1", "CAMPBELL JANET M & LLEWELLYN C");
    const b = baseSnapshot("org-calais-2", "CAMPBELL LLEWELLYN C & JANET M", {
      mapLot: "001-002",
    });
    const edge: GraphEdge = {
      id: "edge-1",
      source: "owner:CAMPBELL JANET M & LLEWELLYN C",
      target: "owner:CAMPBELL LLEWELLYN C & JANET M",
      type: "similar_name",
      score: 1,
      evidence: { adjacent: true },
    };
    const observations = buildObservations({
      ...baseInput,
      territory: organizedObservationConfig("calais", "org-calais-commitment-2025"),
      snapshots: [a, b],
      features: [buildParcelFeature(a), buildParcelFeature(b)],
      scores: [emptyScore(a.parcelId), emptyScore(b.parcelId)],
      graphEdges: [edge],
      neighbors: [
        {
          id: "touch-1",
          parcelId: a.parcelId,
          neighborId: b.parcelId,
          kind: "touch",
          distanceM: 0,
        },
      ],
    });
    const similar = observations.find((o) => o.observationType === "similar_name_adjacent");
    expect(similar).toBeDefined();
    const blob = similar!.hypotheses.map((h) => h.text).join(" ");
    expect(FORBIDDEN_VOCABULARY.test(blob)).toBe(false);
    expect(blob.toLowerCase()).toContain("review");
  });
});
