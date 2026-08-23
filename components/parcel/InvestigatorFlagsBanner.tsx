import type { PublicObservationView } from "@/lib/analytics/observation-display";
import { observationTypeLabel } from "@/lib/analytics/observation-display";

type InvestigatorFlagsBannerProps = {
  observations: PublicObservationView[];
};

export function InvestigatorFlagsBanner({ observations }: InvestigatorFlagsBannerProps) {
  if (observations.length === 0) return null;

  return (
    <div className="investigator-flags-banner mt-3 space-y-2">
      {observations.map((observation) => (
        <div
          key={observation.id}
          className="rounded border border-amber-300 bg-amber-50 px-3 py-2"
        >
          <p className="text-xs font-medium text-amber-950">
            Research observation
            <span className="ml-1 font-normal text-amber-800">
              ({observationTypeLabel(observation.observationType)})
            </span>
          </p>
          <p className="mt-1 text-xs text-amber-900">{observation.bannerText}</p>
          <p className="mt-1 text-[10px] text-amber-800">
            Research observation; not a finding of error or wrongdoing.
          </p>
        </div>
      ))}
    </div>
  );
}
