import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ObservationsFeed } from "@/components/explorer/ObservationsFeed";
import type { ObservationFeedRow } from "@/lib/analytics/observation-display";

const rows: ObservationFeedRow[] = [
  {
    parcelId: "org-calais-1",
    mapLot: "003-001-001",
    ownerName: "DOE JOHN",
    situsAddress: "123 Main St",
    maxSeverity: "medium",
    observationTypes: ["similar_name_adjacent"],
    summaries: ["Potential ownership relationship requiring review."],
  },
  {
    parcelId: "org-calais-2",
    mapLot: "004-002-003",
    ownerName: "SMITH JANE",
    situsAddress: "9 Oak Ave",
    maxSeverity: "low",
    observationTypes: ["land_building_vs_taxable_exemption_null"],
    summaries: ["Land plus building much larger than taxable; warrants review."],
  },
];

describe("ObservationsFeed", () => {
  it("renders flagged parcel list when open", () => {
    const html = renderToStaticMarkup(
      <ObservationsFeed
        rows={rows}
        loading={false}
        error={null}
        available={true}
        open={true}
        onOpenChange={() => {}}
        onParcelSelect={() => {}}
      />,
    );

    expect(html).toContain("Research observations");
    expect(html).toContain("003-001-001");
    expect(html).toContain("DOE JOHN");
    expect(html).toContain("004-002-003");
    expect(html).toContain("not findings of error or wrongdoing");
  });

  it("returns null when observations are unavailable", () => {
    const html = renderToStaticMarkup(
      <ObservationsFeed
        rows={[]}
        loading={false}
        error={null}
        available={false}
        open={true}
        onOpenChange={() => {}}
        onParcelSelect={() => {}}
      />,
    );
    expect(html).toBe("");
  });
});
