import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { InvestigatorFlagsBanner } from "@/components/parcel/InvestigatorFlagsBanner";
import type { PublicObservationView } from "@/lib/analytics/observation-display";

const sampleObservation: PublicObservationView = {
  id: "obs:test",
  observationType: "similar_name_adjacent",
  severity: "medium",
  bannerText: "Potential ownership relationship requiring review.",
  parcelIds: ["org-calais-1"],
};

describe("InvestigatorFlagsBanner", () => {
  it("renders cite-only research observation banner", () => {
    const html = renderToStaticMarkup(
      <InvestigatorFlagsBanner observations={[sampleObservation]} />,
    );

    expect(html).toContain("Research observation");
    expect(html).toContain("similar name adjacent");
    expect(html).toContain("Potential ownership relationship requiring review.");
    expect(html).toContain("not a finding of error or wrongdoing");
  });

  it("returns nothing when observations are empty", () => {
    const html = renderToStaticMarkup(<InvestigatorFlagsBanner observations={[]} />);
    expect(html).toBe("");
  });
});
