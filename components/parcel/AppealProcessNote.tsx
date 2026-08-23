"use client";

import { useEffect, useState } from "react";
import type { JurisdictionProcess } from "@/lib/jurisdiction/types";

type AppealProcessNoteProps = {
  municipalityId: string;
};

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function AppealProcessContent({ process }: { process: JurisdictionProcess }) {
  return (
    <div className="appeal-process-note mt-3 border-t border-[var(--color-border)] pt-3">
      <h3 className="text-xs font-medium text-[var(--color-text-primary)]">
        Assessment appeal process
      </h3>
      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
        {process.fiscalYearLabel}
        {process.appealDeadline
          ? ` · Appeal deadline ${formatDate(process.appealDeadline)}`
          : null}
      </p>
      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{process.processSummary}</p>
      <p className="mt-1 text-xs">
        <a
          href={process.assessorPageUrl}
          className="text-[var(--color-ocean-deep)] underline"
          target="_blank"
          rel="noreferrer"
        >
          City Assessor
        </a>
        {" · "}
        <a
          href={process.stateAbatementBulletinUrl}
          className="text-[var(--color-ocean-deep)] underline"
          target="_blank"
          rel="noreferrer"
        >
          Maine abatement bulletin
        </a>
      </p>
    </div>
  );
}

export function AppealProcessNote({ municipalityId }: AppealProcessNoteProps) {
  const [process, setProcess] = useState<JurisdictionProcess | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/jurisdiction/${encodeURIComponent(municipalityId)}/process`)
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as JurisdictionProcess;
      })
      .then((data) => {
        if (!cancelled) setProcess(data);
      })
      .catch(() => {
        if (!cancelled) setProcess(null);
      });
    return () => {
      cancelled = true;
    };
  }, [municipalityId]);

  if (!process) return null;

  return <AppealProcessContent process={process} />;
}
