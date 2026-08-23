"use client";

import type { PlaceSearchResult } from "@/lib/types/explorer";
import { PropertySearch } from "@/components/search/PropertySearch";
import { DataStatusLink } from "@/components/meta/DataStatusLink";
import { ParcelExportMenu } from "@/components/export/ParcelExportMenu";
import type { CohortVisibility } from "@/components/map/ParcelValuationLegend";

type HeaderProps = {
  onPlaceSelect: (place: PlaceSearchResult) => void;
  onParcelSelect: (parcelId: string) => void;
  observationsCount?: number;
  onToggleObservationsFeed?: () => void;
  observationsFeedOpen?: boolean;
  cohortVisibility?: CohortVisibility;
  flaggedCount?: number;
};

export function Header({
  onPlaceSelect,
  onParcelSelect,
  observationsCount = 0,
  onToggleObservationsFeed,
  observationsFeedOpen = false,
  cohortVisibility = "both",
  flaggedCount = 0,
}: HeaderProps) {
  return (
    <header className="atlas-grain relative z-20 border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/90 backdrop-blur-sm">
      <div className="flex flex-col gap-3 px-4 py-3 md:px-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="shrink-0">
            <h1 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold tracking-tight text-[var(--color-ocean-deep)] md:text-2xl">
              Calais Atlas
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] md:text-sm">
              Calais, Maine
            </p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-end md:max-w-2xl">
            <PropertySearch
              onPlaceSelect={onPlaceSelect}
              onParcelSelect={onParcelSelect}
            />
            <div className="flex items-center gap-2">
              <ParcelExportMenu
                cohortVisibility={cohortVisibility}
                flaggedCount={flaggedCount}
              />
              {onToggleObservationsFeed && observationsCount > 0 ? (
                <button
                  type="button"
                  onClick={onToggleObservationsFeed}
                  aria-pressed={observationsFeedOpen}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium ${
                    observationsFeedOpen
                      ? "border-[#c47a00] bg-[#c47a00] text-white"
                      : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:bg-[var(--color-land-paper)]"
                  }`}
                >
                  Research observations
                  <span className="ml-1 rounded bg-black/10 px-1.5 py-0.5 text-[10px]">
                    {observationsCount}
                  </span>
                </button>
              ) : null}
              <DataStatusLink />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
