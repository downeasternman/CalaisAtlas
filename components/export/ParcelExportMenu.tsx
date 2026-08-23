"use client";

import { useState } from "react";
import type { CohortVisibility } from "@/components/map/ParcelValuationLegend";

type ParcelExportMenuProps = {
  cohortVisibility: CohortVisibility;
  flaggedCount: number;
};

function downloadExportUrl(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function ParcelExportMenu({
  cohortVisibility,
  flaggedCount,
}: ParcelExportMenuProps) {
  const [open, setOpen] = useState(false);

  const exportUrl = (format: "csv" | "geojson", flaggedOnly = false) => {
    const params = new URLSearchParams({
      format,
      cohort: cohortVisibility,
      municipalityId: "calais",
    });
    if (flaggedOnly) params.set("flaggedOnly", "true");
    return `/api/parcels/export?${params.toString()}`;
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-land-paper)]"
        aria-expanded={open}
      >
        Export data
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-1 min-w-[12rem] rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-1 shadow-sm">
          <button
            type="button"
            className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-[var(--color-land-paper)]"
            onClick={() => {
              downloadExportUrl(exportUrl("csv"));
              setOpen(false);
            }}
          >
            CSV ({cohortVisibility} cohort)
          </button>
          <button
            type="button"
            className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-[var(--color-land-paper)]"
            onClick={() => {
              downloadExportUrl(exportUrl("geojson"));
              setOpen(false);
            }}
          >
            GeoJSON ({cohortVisibility} cohort)
          </button>
          {flaggedCount > 0 ? (
            <button
              type="button"
              className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-[var(--color-land-paper)]"
              onClick={() => {
                downloadExportUrl(exportUrl("csv", true));
                setOpen(false);
              }}
            >
              Flagged parcels CSV ({flaggedCount})
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
