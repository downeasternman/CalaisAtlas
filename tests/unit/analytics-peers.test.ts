import { describe, expect, it } from "vitest";
import { buildParcelFeature } from "@/lib/analytics/features";
import { MIN_PEER_N } from "@/lib/analytics/robust";
import { buildValuationScores, type PeerParcelInput } from "@/lib/analytics/peers";
import type { ParcelSnapshot } from "@/lib/analytics/types";

function makeSnapshot(
  parcelId: string,
  opts: {
    building?: number;
    taxable?: number;
    gisAcreage?: number;
    joinMethod?: string;
    valuationAllocation?: string;
  } = {},
): ParcelSnapshot {
  const building = opts.building ?? 50000;
  const taxable = opts.taxable ?? 100000;
  const gisAcreage = opts.gisAcreage ?? 1;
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
    ownerNameRaw: "SMITH JOHN",
    mailAddressRaw: null,
    assessedLandValueSource: String(taxable - building),
    assessedLandValueNumeric: taxable - building,
    assessedBuildingValueSource: String(building),
    assessedBuildingValueNumeric: building,
    assessedTotalValueSource: String(taxable),
    assessedTotalValueNumeric: taxable,
    assessedExemptionValueSource: null,
    assessedExemptionValueNumeric: null,
    assessedPersonalPropertyValueSource: null,
    assessedPersonalPropertyValueNumeric: null,
    taxAmountSource: null,
    taxAmountNumeric: null,
    percentOwnershipSource: null,
    gisAcreageSource: String(gisAcreage),
    gisAcreageNumeric: gisAcreage,
    taxAcreageSource: null,
    taxAcreageNumeric: null,
    acreageDiscrepancy: null,
    joinMethod: opts.joinMethod ?? "account_map_lot",
    joinConfidence: 1,
    hasAssessment: true,
    taxRecordId: null,
    taxSourceId: "org-calais-commitment-2025",
    geometrySourceId: "megis-organized-parcels",
    attrsRaw: opts.valuationAllocation
      ? { valuationAllocation: opts.valuationAllocation }
      : null,
  };
}

function peerInput(snapshot: ParcelSnapshot, lon: number, lat: number): PeerParcelInput {
  return {
    feature: buildParcelFeature(snapshot),
    municipalityId: snapshot.municipalityId,
    centroid: { lon, lat },
  };
}

describe("analytics peers", () => {
  it("scores joined Calais-like parcels and skips unjoined and copied", () => {
    const joined = Array.from({ length: 16 }, (_, i) =>
      makeSnapshot(`org-calais-p-${i}`, {
        building: 40000,
        taxable: 80000 + i * 5000,
        gisAcreage: 0.5 + i * 0.2,
      }),
    );
    const unjoined = makeSnapshot("org-calais-unjoined", { joinMethod: "unjoined" });
    const copied = makeSnapshot("org-calais-copied", {
      valuationAllocation: "copied_full_assessment",
    });

    const inputs = [
      ...joined.map((s, i) => peerInput(s, -67.2 + i * 0.001, 45.2 + i * 0.001)),
      peerInput(unjoined, -67.19, 45.19),
      peerInput(copied, -67.18, 45.18),
    ];

    const scores = buildValuationScores(inputs);
    const scored = scores.filter((s) => s.scored);
    expect(scored.length).toBe(16);
    expect(scores.find((s) => s.parcelId === "org-calais-unjoined")?.skipReason).toBe(
      "unjoined",
    );
    expect(scores.find((s) => s.parcelId === "org-calais-copied")?.skipReason).toBe(
      "copied_full_assessment",
    );
    expect(scored[0]?.taxableTownship?.peer.n).toBeGreaterThanOrEqual(MIN_PEER_N);
  });

  it("marks underpowered peer groups when n < MIN_PEER_N", () => {
    const small = Array.from({ length: 5 }, (_, i) =>
      peerInput(
        makeSnapshot(`org-calais-small-${i}`, { taxable: 50000 + i * 1000 }),
        -67.2 + i * 0.01,
        45.2,
      ),
    );
    const scores = buildValuationScores(small);
    const scored = scores.filter((s) => s.scored);
    expect(scored.length).toBe(5);
    for (const score of scored) {
      expect(score.taxableTownship?.peer.underpowered).toBe(true);
      expect(score.taxableTownship?.percentile).toBeNull();
    }
  });
});
