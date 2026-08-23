import { describe, expect, it } from "vitest";
import {
  buildObservationFeedRows,
  filterObservationFeedRows,
  getFlaggedParcelIds,
  observationBannerText,
  observationFlaggedParcelFilter,
  toPublicObservationView,
} from "@/lib/analytics/observation-display";
import type { Observation } from "@/lib/analytics/observations";
import { filterPublicObservations } from "@/lib/analytics/query";

function makeObservation(
  overrides: Partial<Observation> & Pick<Observation, "id" | "observationType" | "parcelIds">,
): Observation {
  return {
    unit: "cluster",
    severity: "medium",
    confidence: 0.5,
    priority: "medium",
    dimensions: {},
    scope: "calais",
    ownerIds: [],
    clusterIds: [],
    peerGroup: null,
    observed: null,
    expected: null,
    residual: null,
    percentile: null,
    madScore: null,
    evidence: [],
    relationships: [],
    alternativeExplanations: [],
    dataQualityFlags: [],
    hypotheses: [
      {
        text: "Potential ownership relationship requiring review.",
        confidence: 0.5,
        strengthen: "Confirm in source PDFs.",
        falsify: "Different unrelated parties.",
      },
    ],
    recommendedFollowups: [],
    calculationProvenance: { runId: "test", gitSha: null, params: {} },
    createdAt: "2026-01-01T00:00:00.000Z",
    taxYear: 2025,
    ...overrides,
  };
}

describe("observation display", () => {
  it("uses hypothesis text for banner and public view", () => {
    const observation = makeObservation({
      id: "obs:test",
      observationType: "similar_name_adjacent",
      parcelIds: ["org-calais-1"],
    });
    expect(observationBannerText(observation)).toContain("review");
    expect(toPublicObservationView(observation).bannerText).toContain("review");
  });

  it("builds parcel feed rows and merges duplicate parcels", () => {
    const observations = [
      makeObservation({
        id: "obs:a",
        observationType: "similar_name_adjacent",
        parcelIds: ["org-calais-1", "org-calais-2"],
      }),
      makeObservation({
        id: "obs:b",
        observationType: "land_building_vs_taxable_exemption_null",
        severity: "low",
        parcelIds: ["org-calais-1"],
        hypotheses: [
          {
            text: "Land plus building much larger than taxable; warrants review.",
            confidence: 0.4,
            strengthen: "Check exemption column.",
            falsify: "Exemption parsed.",
          },
        ],
      }),
    ];

    const rows = buildObservationFeedRows(observations, [
      {
        id: "org-calais-1",
        mapLot: "003-001-001",
        ownerName: "DOE JOHN",
        situsAddress: "123 Main St",
      },
      {
        id: "org-calais-2",
        mapLot: "003-001-002",
        ownerName: "DOE JANE",
        situsAddress: "125 Main St",
      },
    ]);

    expect(rows.length).toBe(2);
    const first = rows.find((row) => row.parcelId === "org-calais-1");
    expect(first?.mapLot).toBe("003-001-001");
    expect(first?.observationTypes).toEqual([
      "similar_name_adjacent",
      "land_building_vs_taxable_exemption_null",
    ]);
    expect(first?.summaries.length).toBe(2);
    expect(getFlaggedParcelIds(observations)).toEqual([
      "org-calais-1",
      "org-calais-2",
    ]);
  });

  it("filters feed rows by type, severity, and search", () => {
    const rows = buildObservationFeedRows(
      [
        makeObservation({
          id: "obs:low",
          observationType: "land_building_vs_taxable_exemption_null",
          severity: "low",
          parcelIds: ["org-calais-low"],
        }),
        makeObservation({
          id: "obs:medium",
          observationType: "similar_name_adjacent",
          severity: "medium",
          parcelIds: ["org-calais-medium"],
        }),
      ],
      [
        {
          id: "org-calais-low",
          mapLot: "001-001",
          ownerName: "SMITH",
          situsAddress: "1 Oak Ave",
        },
        {
          id: "org-calais-medium",
          mapLot: "002-002",
          ownerName: "BELL ENTERPRISES",
          situsAddress: "9 Harbor Rd",
        },
      ],
    );

    expect(
      filterObservationFeedRows(rows, {
        typeFilter: "similar_name_adjacent",
      }).map((row) => row.parcelId),
    ).toEqual(["org-calais-medium"]);
    expect(
      filterObservationFeedRows(rows, { severityFilter: "low" }).map((row) => row.parcelId),
    ).toEqual(["org-calais-low"]);
    expect(
      filterObservationFeedRows(rows, { search: "bell" }).map((row) => row.parcelId),
    ).toEqual(["org-calais-medium"]);
  });

  it("excludes suppressed and artifact observations from public filter", () => {
    const observations = [
      makeObservation({
        id: "obs:public",
        observationType: "similar_name_adjacent",
        parcelIds: ["org-calais-public"],
      }),
      makeObservation({
        id: "obs:artifact",
        observationType: "unjoined_tax_records",
        parcelIds: ["org-calais-artifact"],
      }),
      makeObservation({
        id: "obs:suppressed",
        observationType: "high_local_share_low_vpa",
        priority: "suppressed",
        parcelIds: ["org-calais-suppressed"],
      }),
    ];

    const publicRows = filterPublicObservations(observations);
    expect(publicRows.map((row) => row.id)).toEqual(["obs:public"]);
    expect(buildObservationFeedRows(publicRows, []).map((row) => row.parcelId)).toEqual([
      "org-calais-public",
    ]);
  });

  it("builds flagged parcel map filter and hides layer when empty", () => {
    expect(observationFlaggedParcelFilter([])).toEqual(["==", ["get", "id"], ""]);
    expect(observationFlaggedParcelFilter(["org-calais-1"])).toEqual([
      "in",
      ["get", "id"],
      ["literal", ["org-calais-1"]],
    ]);
  });
});
