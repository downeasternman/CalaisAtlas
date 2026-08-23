import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ComparableAssessmentsContent } from "@/components/parcel/ComparableParcels";
import type { ComparablePeersResult } from "@/lib/analytics/comparable-peers";

function makeResult(
  overrides: Partial<ComparablePeersResult> = {},
): ComparablePeersResult {
  return {
    parcelId: "org-calais-29070-037-256",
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
        parcelId: "org-calais-peer-1",
        mapLot: "003-001-002",
        landPerAcre: 9500,
        distanceM: 120,
        gisAcreage: 1,
      },
      {
        parcelId: "org-calais-peer-2",
        mapLot: "003-001-003",
        landPerAcre: 10200,
        distanceM: 250,
        gisAcreage: 1.2,
      },
    ],
    unavailableReason: null,
    ...overrides,
  };
}

describe("ComparableAssessmentsContent", () => {
  it("renders comparable assessments table with peer rows", () => {
    const html = renderToStaticMarkup(<ComparableAssessmentsContent data={makeResult()} />);

    expect(html).toContain("Comparable Assessments");
    expect(html).toContain("Improved");
    expect(html).toContain("2 ac band");
    expect(html).toContain("n=15");
    expect(html).toContain("This parcel");
    expect(html).toContain("Peer median");
    expect(html).toContain("003-001-002");
    expect(html).toContain("003-001-003");
    expect(html).toContain(
      "Comparison to similar parcels by acreage band and building cohort; not a finding of",
    );
  });

  it("highlights target land per acre when variance exceeds threshold", () => {
    const html = renderToStaticMarkup(
      <ComparableAssessmentsContent data={makeResult({ varianceHigh: true })} />,
    );

    expect(html).toContain("bg-amber-50");
    expect(html).toContain("text-amber-900");
    expect(html).toContain("+30.0% vs median");
  });

  it("shows underpowered caveat when peer pool is small", () => {
    const html = renderToStaticMarkup(
      <ComparableAssessmentsContent
        data={makeResult({ underpowered: true, peerPoolN: 5 })}
      />,
    );

    expect(html).toContain("Peer group has fewer than");
    expect(html).toContain("low-confidence");
  });

  it("returns nothing when unavailable", () => {
    const html = renderToStaticMarkup(
      <ComparableAssessmentsContent
        data={makeResult({
          unavailableReason: "Parcel has no tax join; peer comparison unavailable.",
          peers: [],
        })}
      />,
    );

    expect(html).toBe("");
  });
});
