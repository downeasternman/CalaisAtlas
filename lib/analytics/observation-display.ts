import type { FilterSpecification } from "maplibre-gl";
import type { Observation, ObservationSeverity } from "./observations";
import type { ObservationRuleId } from "./observation-config";

export interface PublicObservationView {
  id: string;
  observationType: string;
  severity: ObservationSeverity;
  bannerText: string;
  parcelIds: string[];
}

export interface ObservationFeedRow {
  parcelId: string;
  mapLot: string | null;
  ownerName: string | null;
  situsAddress: string | null;
  maxSeverity: ObservationSeverity;
  observationTypes: string[];
  summaries: string[];
}

export interface ObservationParcelIndexRow {
  id: string;
  mapLot: string | null;
  ownerName: string | null;
  situsAddress: string | null;
}

const TYPE_LABELS: Partial<Record<ObservationRuleId, string>> = {
  similar_name_adjacent:
    "Potentially related owner names on adjacent parcels; warrants review.",
  high_local_share_low_vpa:
    "Unusual vacant land value per acre for a large local share; warrants review.",
  land_building_vs_taxable_exemption_null:
    "Land plus building much larger than taxable with exemption not extracted; warrants review.",
  mail_organized_peer_deviant:
    "Mail city and GIS township disagree with extreme taxable percentile; warrants review.",
  vacant_tract_among_improved:
    "Large vacant tract among improved neighbors; warrants review.",
};

function severityRank(severity: ObservationSeverity): number {
  return severity === "medium" ? 2 : 1;
}

export function observationBannerText(observation: Observation): string {
  const hypothesis = observation.hypotheses[0]?.text?.trim();
  if (hypothesis) return hypothesis;
  const fallback = TYPE_LABELS[observation.observationType as ObservationRuleId];
  if (fallback) return fallback;
  return "Unusual pattern in property records; warrants review.";
}

export function toPublicObservationView(observation: Observation): PublicObservationView {
  return {
    id: observation.id,
    observationType: observation.observationType,
    severity: observation.severity,
    bannerText: observationBannerText(observation),
    parcelIds: [...observation.parcelIds],
  };
}

export function getFlaggedParcelIds(observations: Observation[]): string[] {
  const ids = new Set<string>();
  for (const observation of observations) {
    for (const parcelId of observation.parcelIds) {
      ids.add(parcelId);
    }
  }
  return [...ids].sort();
}

export function buildObservationFeedRows(
  observations: Observation[],
  parcelIndex: ObservationParcelIndexRow[],
): ObservationFeedRow[] {
  const parcelById = new Map(parcelIndex.map((row) => [row.id, row] as const));
  const byParcel = new Map<string, ObservationFeedRow>();

  for (const observation of observations) {
    const summary = observationBannerText(observation);
    for (const parcelId of observation.parcelIds) {
      const parcel = parcelById.get(parcelId);
      const existing = byParcel.get(parcelId);
      if (!existing) {
        byParcel.set(parcelId, {
          parcelId,
          mapLot: parcel?.mapLot ?? null,
          ownerName: parcel?.ownerName ?? null,
          situsAddress: parcel?.situsAddress ?? null,
          maxSeverity: observation.severity,
          observationTypes: [observation.observationType],
          summaries: [summary],
        });
        continue;
      }

      if (severityRank(observation.severity) > severityRank(existing.maxSeverity)) {
        existing.maxSeverity = observation.severity;
      }
      if (!existing.observationTypes.includes(observation.observationType)) {
        existing.observationTypes.push(observation.observationType);
      }
      if (!existing.summaries.includes(summary)) {
        existing.summaries.push(summary);
      }
      if (!existing.mapLot && parcel?.mapLot) existing.mapLot = parcel.mapLot;
      if (!existing.ownerName && parcel?.ownerName) existing.ownerName = parcel.ownerName;
      if (!existing.situsAddress && parcel?.situsAddress) {
        existing.situsAddress = parcel.situsAddress;
      }
    }
  }

  return [...byParcel.values()].sort((a, b) => {
    const lotA = a.mapLot ?? a.parcelId;
    const lotB = b.mapLot ?? b.parcelId;
    return lotA.localeCompare(lotB);
  });
}

export function observationFlaggedParcelFilter(
  flaggedParcelIds: string[],
): FilterSpecification {
  if (flaggedParcelIds.length === 0) {
    return ["==", ["get", "id"], ""];
  }
  return ["in", ["get", "id"], ["literal", flaggedParcelIds]];
}

export function observationTypeLabel(observationType: string): string {
  return observationType.replace(/_/g, " ");
}

export function filterObservationFeedRows(
  rows: ObservationFeedRow[],
  filters: {
    typeFilter?: string;
    severityFilter?: "all" | "low" | "medium";
    search?: string;
  } = {},
): ObservationFeedRow[] {
  const typeFilter = filters.typeFilter ?? "all";
  const severityFilter = filters.severityFilter ?? "all";
  const needle = filters.search?.trim().toLowerCase() ?? "";

  return rows.filter((row) => {
    if (typeFilter !== "all" && !row.observationTypes.includes(typeFilter)) return false;
    if (severityFilter !== "all" && row.maxSeverity !== severityFilter) return false;
    if (!needle) return true;
    const haystack = [
      row.mapLot ?? "",
      row.ownerName ?? "",
      row.situsAddress ?? "",
      row.parcelId,
      row.summaries.join(" "),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}
