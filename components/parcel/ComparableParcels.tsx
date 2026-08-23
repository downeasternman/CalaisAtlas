"use client";

import { useEffect, useState } from "react";
import type { ComparablePeersResult } from "@/lib/analytics/comparable-peers";
import { MIN_PEER_N } from "@/lib/analytics/robust";

type ComparableParcelsProps = {
  parcelId: string;
};

function formatCurrency(value: number | null): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDistanceMeters(m: number | null): string {
  if (m == null) return "—";
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(2)} km`;
}

function formatVariance(ratio: number | null): string | null {
  if (ratio == null) return null;
  const pct = ratio * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}% vs median`;
}

export function ComparableAssessmentsContent({ data }: { data: ComparablePeersResult }) {
  if (data.unavailableReason) return null;
  if (data.peers.length === 0 && data.peerMedianLandPerAcre == null) return null;

  const cohortLabel = data.cohort === "improved" ? "Improved" : "Unimproved";
  const varianceLabel = formatVariance(data.varianceFromMedian);

  return (
    <div className="comparable-assessments-section mt-3 border-t border-[var(--color-border)] pt-3">
      <h3 className="text-xs font-medium text-[var(--color-text-primary)]">
        Comparable Assessments
      </h3>
      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
        {cohortLabel} · {data.acreageBandLabel} band · n={data.peerPoolN}
      </p>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[var(--color-text-secondary)]">
              <th className="pb-1 pr-2 font-medium">Parcel</th>
              <th className="pb-1 pr-2 font-medium">Land / GIS acre</th>
              <th className="pb-1 font-medium">Distance</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-[var(--color-border)]">
              <td className="py-1.5 pr-2 font-medium text-[var(--color-text-primary)]">
                This parcel
              </td>
              <td
                className={`py-1.5 pr-2 font-medium ${
                  data.varianceHigh
                    ? "rounded bg-amber-50 text-amber-900"
                    : "text-[var(--color-text-primary)]"
                }`}
              >
                {formatCurrency(data.targetLandPerAcre)}
                {varianceLabel ? (
                  <span className="ml-1 font-normal text-[var(--color-text-secondary)]">
                    ({varianceLabel})
                  </span>
                ) : null}
              </td>
              <td className="py-1.5 text-[var(--color-text-secondary)]">—</td>
            </tr>
            <tr className="border-t border-[var(--color-border)]">
              <td className="py-1.5 pr-2 text-[var(--color-text-secondary)]">Peer median</td>
              <td className="py-1.5 pr-2 text-[var(--color-text-primary)]">
                {formatCurrency(data.peerMedianLandPerAcre)}
              </td>
              <td className="py-1.5 text-[var(--color-text-secondary)]">—</td>
            </tr>
            {data.peers.map((peer) => (
              <tr key={peer.parcelId} className="border-t border-[var(--color-border)]">
                <td className="py-1.5 pr-2 font-mono text-[10px] text-[var(--color-text-secondary)]">
                  {peer.mapLot ?? peer.parcelId.replace(/^org-calais-29070-/, "")}
                </td>
                <td className="py-1.5 pr-2 text-[var(--color-text-primary)]">
                  {formatCurrency(peer.landPerAcre)}
                </td>
                <td className="py-1.5 text-[var(--color-text-secondary)]">
                  {formatDistanceMeters(peer.distanceM)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
        Comparison to similar parcels by acreage band and building cohort; not a finding of
        error or wrongdoing.
      </p>
      {data.underpowered ? (
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Peer group has fewer than {MIN_PEER_N} parcels; comparison is low-confidence.
        </p>
      ) : null}
    </div>
  );
}

export function ComparableParcels({ parcelId }: ComparableParcelsProps) {
  const [data, setData] = useState<ComparablePeersResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    fetch(`/api/parcels/${encodeURIComponent(parcelId)}/comparables`)
      .then(async (res) => {
        if (res.status === 503) {
          return null;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? "Could not load comparable assessments");
        }
        return res.json() as Promise<ComparablePeersResult>;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load comparable assessments");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [parcelId]);

  if (loading) {
    return (
      <div className="parcel-comparables-loading mt-3 border-t border-[var(--color-border)] pt-3">
        <p className="text-xs text-[var(--color-text-secondary)]">Loading comparable assessments…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-3 border-t border-[var(--color-border)] pt-3">
        <p className="text-xs text-[var(--color-text-secondary)]">{error}</p>
      </div>
    );
  }

  if (!data || data.unavailableReason) {
    return null;
  }

  return <ComparableAssessmentsContent data={data} />;
}
