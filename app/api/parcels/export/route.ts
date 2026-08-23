import { NextResponse } from "next/server";
import { getObservationsPayload } from "@/lib/data/analytics";
import { readProcessedJson } from "@/lib/data/reader";
import { getParcelsLoadStatus } from "@/lib/data/parcels";
import {
  filterParcelsForExport,
  parcelsToCsv,
  parcelsToGeoJson,
  type ParcelExportCohort,
} from "@/lib/export/parcel-export";
import type { Parcel } from "@/lib/types/parcel";

function parseCohort(value: string | null): ParcelExportCohort {
  if (value === "improved" || value === "unimproved") return value;
  return "both";
}

function parseFlaggedOnly(value: string | null): boolean {
  return value === "true" || value === "1";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format");
  const cohort = parseCohort(searchParams.get("cohort"));
  const flaggedOnly = parseFlaggedOnly(searchParams.get("flaggedOnly"));
  const municipalityId = searchParams.get("municipalityId") ?? "calais";

  if (format !== "csv" && format !== "geojson") {
    return NextResponse.json(
      { error: "format must be csv or geojson" },
      { status: 400 },
    );
  }

  const parcelStatus = await getParcelsLoadStatus();
  if (parcelStatus.state !== "ok") {
    return NextResponse.json(
      { error: "Parcel data unavailable", hint: "Run pnpm phase:calais." },
      { status: 503 },
    );
  }

  let flaggedParcelIds: Set<string> | undefined;
  if (flaggedOnly) {
    const { status, flaggedParcelIds: ids } = await getObservationsPayload(municipalityId);
    if (status.state !== "ok") {
      return NextResponse.json(
        {
          error: "Observations data unavailable",
          hint: "Run pnpm phase:calais:analytics after phase:calais.",
        },
        { status: 503 },
      );
    }
    flaggedParcelIds = new Set(ids);
  }

  const parcels = await readProcessedJson<Parcel[]>("parcels.json");
  const filtered = filterParcelsForExport(parcels, {
    municipalityId,
    cohort,
    flaggedOnly,
    flaggedParcelIds,
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const cohortLabel = flaggedOnly ? "flagged" : cohort;
  const filename = `${municipalityId}-parcels-${cohortLabel}-${dateStamp}.${format === "csv" ? "csv" : "geojson"}`;

  if (format === "csv") {
    const csv = parcelsToCsv(filtered);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const geojson = await readProcessedJson<GeoJSON.FeatureCollection>(
    "tax/organized-parcels.geojson",
  );
  const collection = parcelsToGeoJson(filtered, geojson.features ?? []);
  return new NextResponse(JSON.stringify(collection), {
    headers: {
      "Content-Type": "application/geo+json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
