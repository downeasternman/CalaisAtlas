/**
 * Freeze organized-town joined parcels and tax records as dated snapshots.
 */
import path from "node:path";
import { buildSnapshots, type JoinedParcelInput, type TaxRecordInput } from "@/lib/analytics/snapshots";
import { formatGisAcreage, gisAcresFromGeometry } from "@/lib/geo/gis-acreage";
import { getOrganizedTown } from "@/lib/tax/organized-municipalities";
import { MANIFEST_DIR, ensureDirs, readJson, writeJson } from "../paths";
import { requireTownArg } from "./cli";
import {
  ANALYTICS_DIR,
  ORGANIZED_PARCELS_GEOJSON,
  ORGANIZED_PARCELS_JOINED_JSON,
  TAX_SOURCES_MANIFEST,
  organizedAnalyticsPaths,
  organizedBatchesJson,
  organizedTaxRecordsJson,
} from "./paths";

type SourcesManifest = {
  sources: Array<{ id: string; asOfDate?: string | null }>;
};

type TaxSourcesManifest = {
  organized: Array<{ id: string; municipalityId: string; asOfDate?: string | null }>;
};

type JoinedOrganizedRow = {
  id: string;
  municipalityId: string;
  taxMunicipalityId: string | null;
  tpl: string | null;
  mapLot: string | null;
  propertyId: string | null;
  accountNumber: string | null;
  ownerName: string | null;
  mailAddress: string | null;
  assessedLandValue: string | null;
  assessedBuildingValue: string | null;
  assessedTotalValue: string | null;
  assessedExemptionValue: string | null;
  assessedPersonalPropertyValue: string | null;
  taxAmount: string | null;
  percentOwnership: string | null;
  gisAcreage: string | null;
  taxAcreage: string | null;
  acreageDiscrepancy: boolean | null;
  joinMethod: string | null;
  joinConfidence: number | null;
  taxYear: number | null;
  taxSourceId: string | null;
  geometrySourceId: string | null;
  attrsRaw: Record<string, unknown> | null;
};

type TaxRecordJson = {
  id: string;
  mapJoinKey: string;
  mapLot: string;
  accountNumber: string;
  ownerName: string | null;
  mailAddress: string | null;
  assessedLandValue: string | null;
  assessedBuildingValue: string | null;
  assessedTotalValue: string | null;
  assessedExemptionValue: string | null;
  taxAmount: string | null;
  taxAcreage: string | null;
  taxYear: number | null;
  attrsRaw: Record<string, unknown>;
};

async function sourceAsOf(id: string, fallback: string): Promise<string> {
  try {
    const sources = await readJson<SourcesManifest>(path.join(MANIFEST_DIR, "sources.json"));
    const hit = sources.sources.find((s) => s.id === id);
    if (hit?.asOfDate) return hit.asOfDate;
  } catch {
    // fall through
  }
  return fallback;
}

async function taxSourceForTown(townId: string): Promise<{ id: string; asOfDate: string }> {
  try {
    const taxSources = await readJson<TaxSourcesManifest>(TAX_SOURCES_MANIFEST);
    const hit = taxSources.organized.find(
      (s) => s.municipalityId === townId && s.id.includes("commitment"),
    );
    if (hit) {
      return { id: hit.id, asOfDate: hit.asOfDate ?? "2025-01-01" };
    }
  } catch {
    // fall through
  }
  return { id: `org-${townId}-commitment-2025`, asOfDate: "2025-01-01" };
}

async function main() {
  const townId = requireTownArg();
  const town = await getOrganizedTown(townId);
  if (!town) throw new Error(`Unknown organized town: ${townId}`);

  const paths = organizedAnalyticsPaths(townId);
  await ensureDirs(ANALYTICS_DIR);

  const joinedAll = await readJson<JoinedOrganizedRow[]>(ORGANIZED_PARCELS_JOINED_JSON);
  const townParcels = joinedAll.filter((p) => p.municipalityId === townId);
  const taxRecords = await readJson<TaxRecordJson[]>(organizedTaxRecordsJson(townId));

  const geo = await readJson<GeoJSON.FeatureCollection>(ORGANIZED_PARCELS_GEOJSON);
  const gisById = new Map<string, string>();
  for (const feature of geo.features) {
    if (String(feature.properties?.municipalityId ?? "") !== townId) continue;
    const id = String(feature.properties?.id ?? "");
    if (!id) continue;
    const acres = gisAcresFromGeometry(feature.geometry);
    const formatted = formatGisAcreage(acres);
    if (formatted) gisById.set(id, formatted);
  }

  const joinedKeyToParcelId = new Map<string, string>();
  for (const parcel of townParcels) {
    if (parcel.joinMethod === "unjoined") continue;
    if (!parcel.accountNumber || !parcel.mapLot) continue;
    joinedKeyToParcelId.set(`${parcel.accountNumber}|${parcel.mapLot}`, parcel.id);
  }

  const parcels: JoinedParcelInput[] = townParcels.map((parcel) => ({
    id: parcel.id,
    municipalityId: parcel.municipalityId,
    taxMunicipalityId: parcel.taxMunicipalityId,
    tpl: parcel.tpl,
    mapLot: parcel.mapLot,
    propertyId: parcel.propertyId,
    accountNumber: parcel.accountNumber,
    ownerName: parcel.ownerName,
    mailAddress: parcel.mailAddress,
    assessedLandValue: parcel.assessedLandValue,
    assessedBuildingValue: parcel.assessedBuildingValue,
    assessedTotalValue: parcel.assessedTotalValue,
    assessedExemptionValue: parcel.assessedExemptionValue,
    assessedPersonalPropertyValue: parcel.assessedPersonalPropertyValue,
    taxAmount: parcel.taxAmount,
    percentOwnership: parcel.percentOwnership,
    gisAcreage: parcel.gisAcreage ?? gisById.get(parcel.id) ?? null,
    taxAcreage: parcel.taxAcreage,
    acreageDiscrepancy: parcel.acreageDiscrepancy,
    joinMethod: parcel.joinMethod,
    joinConfidence: parcel.joinConfidence,
    taxYear: parcel.taxYear,
    taxSourceId: parcel.taxSourceId,
    geometrySourceId: parcel.geometrySourceId ?? "megis-organized-parcels",
    attrsRaw: parcel.attrsRaw,
  }));

  const taxRecordInputs: TaxRecordInput[] = taxRecords.map((record) => ({
    id: record.id,
    mapJoinKey: record.mapJoinKey,
    mapLot: record.mapLot,
    propertyId: null,
    accountNumber: record.accountNumber,
    ownerName: record.ownerName,
    mailAddress: record.mailAddress,
    assessedLandValue: record.assessedLandValue,
    assessedBuildingValue: record.assessedBuildingValue,
    assessedTotalValue: record.assessedTotalValue,
    assessedExemptionValue: record.assessedExemptionValue,
    assessedPersonalPropertyValue: null,
    taxAmount: record.taxAmount,
    percentOwnership: null,
    taxAcreage: record.taxAcreage,
    taxYear: record.taxYear,
    geomParcelId:
      joinedKeyToParcelId.get(`${record.accountNumber}|${record.mapLot}`) ?? null,
    attrsRaw: record.attrsRaw,
  }));

  const geometryAsOf = await sourceAsOf("megis-organized-parcels", "2026-01-01");
  const taxSource = await taxSourceForTown(townId);
  const taxYear = town.taxYear ?? 2025;

  let ingestBatchId: string | null = null;
  try {
    const batches = await readJson<Array<{ id: string }>>(organizedBatchesJson(townId));
    ingestBatchId = batches[0]?.id ?? null;
  } catch {
    // optional
  }

  const createdAt = new Date().toISOString();
  const runId = `${townId}-snap-${taxYear}-${geometryAsOf}`;

  const { run, parcelSnapshots, taxRecordSnapshots } = buildSnapshots(
    {
      runId,
      taxYear,
      geometryAsOf,
      valuationAsOf: taxSource.asOfDate,
      geometrySourceId: "megis-organized-parcels",
      taxSourceId: taxSource.id,
      ingestBatchId,
      createdAt,
      parcels,
      taxRecords: taxRecordInputs,
    },
    "organized",
  );

  await writeJson(paths.parcelSnapshots, parcelSnapshots);
  await writeJson(paths.taxRecordSnapshots, taxRecordSnapshots);

  let runs: typeof run[] = [];
  try {
    runs = await readJson<typeof run[]>(paths.analyticsRuns);
  } catch {
    runs = [];
  }
  runs = runs.filter((r) => r.id !== run.id);
  runs.push(run);
  await writeJson(paths.analyticsRuns, runs);

  console.log(`  ${town.name}: ${parcelSnapshots.length} parcel snapshots`);
  console.log(`  tax records: ${taxRecordSnapshots.length} (${run.stats.taxRecordsJoined} joined)`);
  console.log(`  wrote ${paths.parcelSnapshots}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
