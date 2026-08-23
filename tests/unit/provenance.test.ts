import { describe, expect, it } from "vitest";
import { getParcelWarnings } from "@/lib/parcel/provenance";
import type { ParcelWithSources } from "@/lib/types/parcel";

function baseParcel(
  overrides: Partial<ParcelWithSources> = {},
): ParcelWithSources {
  return {
    id: "test-parcel",
    sourceParcelId: null,
    municipalityId: "calais",
    ownerName: "CITY OF CALAIS",
    ownerNameNormalized: "city of calais",
    situsAddress: null,
    mailAddress: null,
    assessedLandValue: null,
    assessedBuildingValue: null,
    assessedTotalValue: "200000",
    assessedExemptionValue: null,
    valuePct: null,
    valuePerAcre: null,
    cohort: 1,
    fullyExempt: false,
    bookFullyExempt: false,
    likelyPublicOwner: true,
    homestead: false,
    hasTreeGrowth: false,
    taxYear: 2025,
    acreage: null,
    gisAcreage: "1",
    taxAcreage: null,
    acreageDiscrepancy: false,
    assessedPersonalPropertyValue: null,
    taxAmount: null,
    percentOwnership: null,
    landUse: null,
    mapLot: "027-020",
    tpl: null,
    accountNumber: null,
    joinConfidence: 0.9,
    joinMethod: "map_lot",
    taxMunicipalityId: "calais",
    propertyId: null,
    taxSourceId: "org-calais-commitment-2025",
    geometrySourceId: "megis-organized-parcels",
    territoryType: "organized",
    sourceId: null,
    attrsRaw: null,
    updatedAt: null,
    taxSource: null,
    geometrySource: null,
    municipalityName: "Calais",
    taxMunicipalityName: "Calais",
    ...overrides,
  };
}

describe("getParcelWarnings", () => {
  it("does not emit likely_public_owner (shown inline on Owner field)", () => {
    const warnings = getParcelWarnings(baseParcel());
    expect(warnings.find((w) => w.code === "likely_public_owner")).toBeUndefined();
  });
});
