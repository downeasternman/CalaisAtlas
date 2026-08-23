import type { Parcel } from "@/lib/types/parcel";
import {
  COHORT_IMPROVED,
  COHORT_NONE,
  COHORT_UNIMPROVED,
} from "@/lib/map/parcel-valuation";

export type ParcelExportCohort = "both" | "improved" | "unimproved";

const CSV_COLUMNS = [
  "id",
  "mapLot",
  "ownerName",
  "situsAddress",
  "assessedTotalValue",
  "assessedLandValue",
  "assessedBuildingValue",
  "taxAmount",
  "gisAcreage",
  "taxAcreage",
  "valuePerAcre",
  "cohort",
  "homestead",
  "taxYear",
] as const;

function isBookFullyExempt(parcel: Parcel): boolean {
  return parcel.bookFullyExempt === true || parcel.fullyExempt === true;
}

function matchesCohortFilter(parcel: Parcel, cohort: ParcelExportCohort): boolean {
  if (cohort === "both") return true;
  if (isBookFullyExempt(parcel)) return true;
  if (parcel.cohort === COHORT_NONE) return true;
  if (cohort === "improved") return parcel.cohort === COHORT_IMPROVED;
  return parcel.cohort === COHORT_UNIMPROVED;
}

export function filterParcelsForExport(
  parcels: Parcel[],
  opts: {
    municipalityId?: string;
    cohort?: ParcelExportCohort;
    flaggedParcelIds?: Set<string>;
    flaggedOnly?: boolean;
  } = {},
): Parcel[] {
  const municipalityId = opts.municipalityId ?? "calais";
  const cohort = opts.cohort ?? "both";
  const flaggedOnly = opts.flaggedOnly ?? false;

  return parcels.filter((parcel) => {
    if (parcel.municipalityId && parcel.municipalityId !== municipalityId) return false;
    if (!matchesCohortFilter(parcel, cohort)) return false;
    if (flaggedOnly && opts.flaggedParcelIds && !opts.flaggedParcelIds.has(parcel.id)) {
      return false;
    }
    return true;
  });
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value == null) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parcelsToCsv(parcels: Parcel[]): string {
  const header = CSV_COLUMNS.join(",");
  const rows = parcels.map((parcel) =>
    CSV_COLUMNS
      .map((column) => {
        const value = parcel[column as keyof Parcel];
        if (typeof value === "boolean") return csvEscape(value);
        return csvEscape(value as string | number | null | undefined);
      })
      .join(","),
  );
  return [header, ...rows].join("\n");
}

function parcelExportProperties(parcel: Parcel): Record<string, unknown> {
  return {
    id: parcel.id,
    mapLot: parcel.mapLot,
    ownerName: parcel.ownerName,
    situsAddress: parcel.situsAddress,
    assessedTotalValue: parcel.assessedTotalValue,
    assessedLandValue: parcel.assessedLandValue,
    assessedBuildingValue: parcel.assessedBuildingValue,
    taxAmount: parcel.taxAmount,
    gisAcreage: parcel.gisAcreage,
    taxAcreage: parcel.taxAcreage,
    valuePerAcre: parcel.valuePerAcre,
    cohort: parcel.cohort,
    homestead: parcel.homestead,
    taxYear: parcel.taxYear,
  };
}

export function parcelsToGeoJson(
  parcels: Parcel[],
  features: GeoJSON.Feature[],
): GeoJSON.FeatureCollection {
  const parcelById = new Map(parcels.map((parcel) => [parcel.id, parcel] as const));

  const exportedFeatures: GeoJSON.Feature[] = [];
  for (const feature of features) {
    const id = String(feature.properties?.id ?? feature.id ?? "");
    const parcel = parcelById.get(id);
    if (!parcel) continue;
    exportedFeatures.push({
      type: "Feature",
      id: parcel.id,
      geometry: feature.geometry,
      properties: {
        ...feature.properties,
        ...parcelExportProperties(parcel),
      },
    });
  }

  return {
    type: "FeatureCollection",
    features: exportedFeatures,
  };
}

export function observationFeedRowsToCsv(
  rows: Array<{
    parcelId: string;
    mapLot: string | null;
    ownerName: string | null;
    situsAddress: string | null;
    maxSeverity: string;
    observationTypes: string[];
    summaries: string[];
  }>,
): string {
  const header = ["parcelId", "mapLot", "ownerName", "situsAddress", "maxSeverity", "observationTypes", "summary"];
  const body = rows.map((row) =>
    [
      csvEscape(row.parcelId),
      csvEscape(row.mapLot),
      csvEscape(row.ownerName),
      csvEscape(row.situsAddress),
      csvEscape(row.maxSeverity),
      csvEscape(row.observationTypes.join("; ")),
      csvEscape(row.summaries.join(" | ")),
    ].join(","),
  );
  return [header.join(","), ...body].join("\n");
}
