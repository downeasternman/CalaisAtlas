"use client";

import { useMemo, useState } from "react";
import type { ObservationFeedRow } from "@/lib/analytics/observation-display";
import {
  filterObservationFeedRows,
  observationTypeLabel,
} from "@/lib/analytics/observation-display";
import { observationFeedRowsToCsv } from "@/lib/export/parcel-export";

type ObservationsFeedProps = {
  rows: ObservationFeedRow[];
  loading: boolean;
  error: string | null;
  available: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onParcelSelect: (parcelId: string) => void;
};

function truncate(text: string, max = 120): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

export function ObservationsFeed({
  rows,
  loading,
  error,
  available,
  open,
  onOpenChange,
  onParcelSelect,
}: ObservationsFeedProps) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | "low" | "medium">("all");
  const [search, setSearch] = useState("");

  const observationTypes = useMemo(() => {
    const types = new Set<string>();
    for (const row of rows) {
      for (const type of row.observationTypes) types.add(type);
    }
    return [...types].sort();
  }, [rows]);

  const filteredRows = useMemo(
    () =>
      filterObservationFeedRows(rows, {
        typeFilter,
        severityFilter,
        search,
      }),
    [rows, typeFilter, severityFilter, search],
  );

  const exportFilteredCsv = () => {
    const csv = observationFeedRowsToCsv(filteredRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `calais-observations-filtered-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (!available) return null;

  if (!open) return null;

  return (
    <aside
      className="observations-feed motion-slide-up fixed inset-x-0 top-[4.5rem] z-20 max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-b-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)]/95 p-4 shadow-lg backdrop-blur-sm md:absolute md:inset-x-auto md:right-4 md:top-20 md:w-[min(100%,22rem)] md:rounded-lg"
      aria-label="Research observations"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-[var(--color-text-primary)]">
            Research observations
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {loading ? "Loading…" : `${filteredRows.length} flagged parcel${filteredRows.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          aria-label="Close research observations"
        >
          Close
        </button>
      </div>

      {error ? (
        <p className="mt-2 text-xs text-amber-800">{error}</p>
      ) : null}

      <div className="mt-3 space-y-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search map/lot, owner, address…"
          className="w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs text-[var(--color-text-primary)]"
        />
        <div className="flex gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="min-w-0 flex-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs text-[var(--color-text-primary)]"
            aria-label="Filter by observation type"
          >
            <option value="all">All types</option>
            {observationTypes.map((type) => (
              <option key={type} value={type}>
                {observationTypeLabel(type)}
              </option>
            ))}
          </select>
          <select
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as "all" | "low" | "medium")
            }
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs text-[var(--color-text-primary)]"
            aria-label="Filter by severity"
          >
            <option value="all">All severity</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        {filteredRows.length > 0 ? (
          <button
            type="button"
            onClick={exportFilteredCsv}
            className="w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-land-paper)]"
          >
            Export filtered list (CSV)
          </button>
        ) : null}
      </div>

      <ul className="mt-3 space-y-2">
        {loading ? (
          <li className="text-xs text-[var(--color-text-secondary)]">Loading observations…</li>
        ) : filteredRows.length === 0 ? (
          <li className="text-xs text-[var(--color-text-secondary)]">No matching parcels.</li>
        ) : (
          filteredRows.map((row) => (
            <li key={row.parcelId}>
              <button
                type="button"
                onClick={() => onParcelSelect(row.parcelId)}
                className="w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-left hover:bg-[var(--color-land-paper)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[var(--color-text-primary)]">
                    {row.mapLot ?? row.parcelId.replace(/^org-calais-29070-/, "")}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-medium uppercase ${
                      row.maxSeverity === "medium"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-[var(--color-land-paper)] text-[var(--color-text-secondary)]"
                    }`}
                  >
                    {row.maxSeverity}
                  </span>
                </div>
                {row.ownerName ? (
                  <p className="mt-1 text-xs text-[var(--color-text-primary)]">{row.ownerName}</p>
                ) : null}
                {row.situsAddress ? (
                  <p className="text-[10px] text-[var(--color-text-secondary)]">
                    {row.situsAddress}
                  </p>
                ) : null}
                <p className="mt-1 text-[10px] text-[var(--color-text-secondary)]">
                  {truncate(row.summaries[0] ?? "")}
                </p>
              </button>
            </li>
          ))
        )}
      </ul>

      <p className="mt-3 text-[10px] text-[var(--color-text-secondary)]">
        Research observations from deterministic scans; not findings of error or wrongdoing.
      </p>
    </aside>
  );
}
