import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ParcelDetailPanel } from "@/components/parcel/ParcelDetailPanel";
import type { ComparablePeersResult } from "@/lib/analytics/comparable-peers";
import type { PublicObservationView } from "@/lib/analytics/observation-display";
import type { ParcelWithSources } from "@/lib/types/parcel";

const ADVISORY =
  "Owner name pattern suggests a public/institutional entity, unconfirmed";

const SAVINGS_PREFIX = "This classification saves the owner an estimated";

function baseParcel(
  overrides: Partial<ParcelWithSources> = {},
): ParcelWithSources {
  return {
    id: "test-parcel",
    sourceParcelId: null,
    municipalityId: "calais",
    ownerName: "DOE, JOHN",
    ownerNameNormalized: "doe john",
    situsAddress: "123 Main St",
    mailAddress: null,
    assessedLandValue: null,
    assessedBuildingValue: null,
    assessedTotalValue: "100000",
    assessedExemptionValue: null,
    valuePct: null,
    valuePerAcre: null,
    cohort: 1,
    fullyExempt: false,
    bookFullyExempt: false,
    likelyPublicOwner: false,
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
    mapLot: "003-001-001",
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
    warnings: [],
    ...overrides,
  };
}

function renderPanel(
  parcel: ParcelWithSources,
  extras: {
    observations?: PublicObservationView[];
    comparablePeers?: ComparablePeersResult | null;
  } = {},
): string {
  return renderToStaticMarkup(
    <ParcelDetailPanel
      parcel={parcel}
      loading={false}
      error={null}
      observations={extras.observations}
      comparablePeers={extras.comparablePeers}
      onClose={() => {}}
    />,
  );
}

const sampleComparablePeers: ComparablePeersResult = {
  parcelId: "test-parcel",
  cohort: "improved",
  acreageBand: "lt2",
  acreageBandLabel: "<2 ac",
  targetLandPerAcre: 13000,
  peerMedianLandPerAcre: 10000,
  peerPoolN: 15,
  varianceFromMedian: 0.3,
  varianceHigh: true,
  underpowered: false,
  peers: [
    {
      parcelId: "peer-1",
      mapLot: "003-001-002",
      landPerAcre: 9500,
      distanceM: 120,
      gisAcreage: 1,
    },
  ],
  unavailableReason: null,
};

const sampleObservation: PublicObservationView = {
  id: "obs:test",
  observationType: "similar_name_adjacent",
  severity: "medium",
  bannerText: "Potential ownership relationship requiring review.",
  parcelIds: ["test-parcel"],
};

describe("ParcelDetailPanel public-owner advisory", () => {
  it("shows inline advisory for likely public owner", () => {
    const html = renderPanel(
      baseParcel({
        ownerName: "CITY OF CALAIS",
        likelyPublicOwner: true,
      }),
    );
    expect(html).toContain(ADVISORY);
  });

  it("omits advisory for private owner", () => {
    const html = renderPanel(
      baseParcel({
        ownerName: "DOE, JOHN",
        likelyPublicOwner: false,
      }),
    );
    expect(html).not.toContain(ADVISORY);
  });

  it("omits advisory when public owner is book fully exempt", () => {
    const html = renderPanel(
      baseParcel({
        ownerName: "CITY OF CALAIS",
        likelyPublicOwner: true,
        bookFullyExempt: true,
      }),
    );
    expect(html).not.toContain(ADVISORY);
  });
});

describe("ParcelDetailPanel classification tax savings", () => {
  it("shows estimated savings for exemption value", () => {
    const html = renderPanel(
      baseParcel({
        assessedExemptionValue: "25000",
        homestead: true,
      }),
    );
    expect(html).toContain(SAVINGS_PREFIX);
    expect(html).toContain("$362.50");
  });

  it("shows estimated savings for tree growth enrollment values", () => {
    const html = renderPanel(
      baseParcel({
        hasTreeGrowth: true,
        attrsRaw: {
          forestEnrollment: {
            softAcres: 26,
            mixedAcres: 106,
            hardAcres: 52,
            softValue: 2782,
            mixedValue: 16324,
            hardValue: 9932,
          },
        },
      }),
    );
    expect(html).toContain(SAVINGS_PREFIX);
    expect(html).toContain("$421.05");
  });

  it("omits savings estimate when no exemption or tree growth classification value", () => {
    const html = renderPanel(baseParcel());
    expect(html).not.toContain(SAVINGS_PREFIX);
  });
});

describe("ParcelDetailPanel print report", () => {
  it("includes print action and print header markup when parcel is loaded", () => {
    const html = renderPanel(baseParcel());
    expect(html).toContain("Print / Export Report");
    expect(html).toContain("aria-label=\"Print or export parcel report\"");
    expect(html).toContain("parcel-print-header");
    expect(html).toContain("Calais Atlas — Parcel Report");
  });

  it("includes comparable assessments and investigator flags when provided", () => {
    const html = renderPanel(baseParcel(), {
      comparablePeers: sampleComparablePeers,
      observations: [sampleObservation],
    });
    expect(html).toContain("Comparable Assessments");
    expect(html).toContain("Research observation");
    expect(html).toContain("Potential ownership relationship requiring review.");
  });

  it("omits comparables and flags when not provided", () => {
    const html = renderPanel(baseParcel());
    expect(html).not.toContain("Comparable Assessments");
    expect(html).not.toContain("Research observation");
  });
});
