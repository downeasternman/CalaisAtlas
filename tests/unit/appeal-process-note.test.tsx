import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppealProcessContent } from "@/components/parcel/AppealProcessNote";
import type { JurisdictionProcess } from "@/lib/jurisdiction/types";

const sampleProcess: JurisdictionProcess = {
  municipalityId: "calais",
  taxYear: 2025,
  fiscalYearLabel: "July 1, 2025 – June 30, 2026",
  commitmentDate: "2025-09-09",
  appealDeadline: "2026-03-13",
  taxRate: 14.5,
  assessorPageUrl: "https://calaismaine.org/departments/assessing/",
  stateAbatementBulletinUrl:
    "https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/bull10.pdf",
  processSummary: "Request an abatement from the City Assessor within the posted appeal deadline.",
  sources: [],
};

describe("AppealProcessContent", () => {
  it("renders appeal deadline and assessor link", () => {
    const html = renderToStaticMarkup(<AppealProcessContent process={sampleProcess} />);

    expect(html).toContain("Assessment appeal process");
    expect(html).toContain("July 1, 2025 – June 30, 2026");
    expect(html).toContain("March 13, 2026");
    expect(html).toContain("https://calaismaine.org/departments/assessing/");
    expect(html).toContain("Maine abatement bulletin");
  });
});
