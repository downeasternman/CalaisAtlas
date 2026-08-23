import { describe, expect, it } from "vitest";
import {
  filterParcelsForExport,
  observationFeedRowsToCsv,
  parcelsToCsv,
  parcelsToGeoJson,
} from "@/lib/export/parcel-export";
import type { Parcel } from "@/lib/types/parcel";

function makeParcel(id: string, overrides: Partial<Parcel> = {}): Parcel {
  return {
    id,
    sourceParcelId: null,
    municipalityId: "calais",
    ownerName: "DOE JOHN",
    ownerNameNormalized: "doe john",
    situsAddress: "1 Main St",
    mailAddress: null,
    assessedLandValue: "50000",
    assessedBuildingValue: "50000",
    assessedTotalValue: "100000",
    assessedExemptionValue: null,
    valuePct: 50,
    valuePerAcre: 100000,
    cohort: 1,
    fullyExempt: false,
    bookFullyExempt: false,
    likelyPublicOwner: false,
    homestead: false,
    hasTreeGrowth: false,
    taxYear: 2025,
    acreage: "1",
    gisAcreage: "1",
    taxAcreage: null,
    acreageDiscrepancy: false,
    assessedPersonalPropertyValue: null,
    taxAmount: "1450",
    percentOwnership: null,
    landUse: null,
    mapLot: "001-001",
    tpl: null,
    accountNumber: null,
    joinConfidence: 1,
    joinMethod: "map_lot",
    taxMunicipalityId: "calais",
    propertyId: null,
    taxSourceId: "org-calais-commitment-2025",
    geometrySourceId: "megis-organized-parcels",
    territoryType: "organized",
    sourceId: null,
    attrsRaw: null,
    updatedAt: null,
    ...overrides,
  };
}

describe("parcel export", () => {
  const parcels = [
    makeParcel("improved-1", { cohort: 1, mapLot: "001-001" }),
    makeParcel("unimproved-1", {
      id: "unimproved-1",
      cohort: 0,
      mapLot: "002-001",
      assessedBuildingValue: "0",
    }),
    makeParcel("exempt-1", {
      id: "exempt-1",
      cohort: 1,
      bookFullyExempt: true,
      mapLot: "003-001",
    }),
    makeParcel("other-town", {
      id: "other-town",
      municipalityId: "robbinston",
      mapLot: "999-001",
    }),
  ];

  it("filters by cohort while keeping exempt and unranked parcels visible", () => {
    const improved = filterParcelsForExport(parcels, { cohort: "improved" });
    expect(improved.map((p) => p.id)).toEqual(["improved-1", "exempt-1"]);

    const unimproved = filterParcelsForExport(parcels, { cohort: "unimproved" });
    expect(unimproved.map((p) => p.id)).toEqual(["unimproved-1", "exempt-1"]);
  });

  it("filters flagged-only parcels", () => {
    const flagged = filterParcelsForExport(parcels, {
      flaggedOnly: true,
      flaggedParcelIds: new Set(["improved-1"]),
    });
    expect(flagged.map((p) => p.id)).toEqual(["improved-1"]);
  });

  it("builds csv with expected columns", () => {
    const csv = parcelsToCsv(filterParcelsForExport(parcels, { cohort: "both" }));
    expect(csv.split("\n")[0]).toBe(
      "id,mapLot,ownerName,situsAddress,assessedTotalValue,assessedLandValue,assessedBuildingValue,taxAmount,gisAcreage,taxAcreage,valuePerAcre,cohort,homestead,taxYear",
    );
    expect(csv).toContain("improved-1");
    expect(csv).not.toContain("other-town");
  });

  it("merges parcel attributes into geojson features", () => {
    const filtered = filterParcelsForExport(parcels, { cohort: "both" });
    const collection = parcelsToGeoJson(filtered, [
      {
        type: "Feature",
        properties: { id: "improved-1" },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0],
            ],
          ],
        },
      },
    ]);
    expect(collection.features.length).toBe(1);
    expect(collection.features[0]?.properties?.mapLot).toBe("001-001");
    expect(collection.features[0]?.properties?.ownerName).toBe("DOE JOHN");
  });

  it("exports observation feed rows to csv", () => {
    const csv = observationFeedRowsToCsv([
      {
        parcelId: "org-calais-1",
        mapLot: "001-001",
        ownerName: "DOE JOHN",
        situsAddress: "1 Main St",
        maxSeverity: "medium",
        observationTypes: ["similar_name_adjacent"],
        summaries: ["Potential ownership relationship requiring review."],
      },
    ]);
    expect(csv).toContain("org-calais-1");
    expect(csv).toContain("similar_name_adjacent");
  });
});
