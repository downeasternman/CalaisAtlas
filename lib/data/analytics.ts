import type { LonLat } from "@/lib/analytics/centroid";
import {
  buildComparablePeers,
  type ComparablePeersResult,
} from "@/lib/analytics/comparable-peers";
import type { ParcelFeature } from "@/lib/analytics/features";
import {
  buildObservationFeedRows,
  getFlaggedParcelIds,
  toPublicObservationView,
  type ObservationFeedRow,
  type ObservationParcelIndexRow,
  type PublicObservationView,
} from "@/lib/analytics/observation-display";
import type { Observation } from "@/lib/analytics/observations";
import {
  filterPublicObservations,
  observationsForParcel,
} from "@/lib/analytics/query";
import { getParcelById, getParcelsLoadStatus } from "./parcels";
import type { DatasetStatus } from "./load-state";
import { readProcessedJson } from "./reader";

const analyticsFeaturesCache = new Map<string, ParcelFeature[]>();
const analyticsLoadState = new Map<string, DatasetStatus["state"]>();
const analyticsLoadError = new Map<string, string | null>();

const observationsCache = new Map<string, Observation[]>();
const observationsLoadState = new Map<string, DatasetStatus["state"]>();
const observationsLoadError = new Map<string, string | null>();

function analyticsFeaturesPath(municipalityId: string): string {
  return `analytics/${municipalityId}-parcel-features.json`;
}

function observationsPath(municipalityId: string): string {
  return `analytics/${municipalityId}-observations.json`;
}

export async function getAnalyticsLoadStatus(
  municipalityId = "calais",
): Promise<DatasetStatus> {
  await loadParcelFeatures(municipalityId);
  return {
    state: analyticsLoadState.get(municipalityId) ?? "missing",
    count: analyticsFeaturesCache.get(municipalityId)?.length ?? 0,
    errorMessage: analyticsLoadError.get(municipalityId) ?? null,
  };
}

export async function getObservationsLoadStatus(
  municipalityId = "calais",
): Promise<DatasetStatus> {
  await loadObservations(municipalityId);
  return {
    state: observationsLoadState.get(municipalityId) ?? "missing",
    count: observationsCache.get(municipalityId)?.length ?? 0,
    errorMessage: observationsLoadError.get(municipalityId) ?? null,
  };
}

export async function loadParcelFeatures(municipalityId = "calais"): Promise<ParcelFeature[]> {
  const cached = analyticsFeaturesCache.get(municipalityId);
  if (cached) return cached;

  try {
    const features = await readProcessedJson<ParcelFeature[]>(
      analyticsFeaturesPath(municipalityId),
    );
    analyticsFeaturesCache.set(municipalityId, features);
    analyticsLoadState.set(municipalityId, "ok");
    analyticsLoadError.set(municipalityId, null);
    return features;
  } catch (err) {
    const missing =
      err instanceof Error && "code" in err && err.code === "ENOENT";
    analyticsLoadState.set(municipalityId, missing ? "missing" : "error");
    analyticsLoadError.set(
      municipalityId,
      err instanceof Error ? err.message : "Unknown error",
    );
    analyticsFeaturesCache.set(municipalityId, []);
    return [];
  }
}

export async function loadObservations(municipalityId = "calais"): Promise<Observation[]> {
  const cached = observationsCache.get(municipalityId);
  if (cached) return cached;

  try {
    const observations = await readProcessedJson<Observation[]>(
      observationsPath(municipalityId),
    );
    observationsCache.set(municipalityId, observations);
    observationsLoadState.set(municipalityId, "ok");
    observationsLoadError.set(municipalityId, null);
    return observations;
  } catch (err) {
    const missing =
      err instanceof Error && "code" in err && err.code === "ENOENT";
    observationsLoadState.set(municipalityId, missing ? "missing" : "error");
    observationsLoadError.set(
      municipalityId,
      err instanceof Error ? err.message : "Unknown error",
    );
    observationsCache.set(municipalityId, []);
    return [];
  }
}

export async function getPublicObservations(
  municipalityId = "calais",
): Promise<Observation[]> {
  const observations = await loadObservations(municipalityId);
  return filterPublicObservations(observations);
}

async function loadObservationParcelIndex(
  municipalityId: string,
): Promise<ObservationParcelIndexRow[]> {
  const parcels = await readProcessedJson<
    Array<{
      id: string;
      municipalityId: string | null;
      mapLot: string | null;
      ownerName: string | null;
      situsAddress: string | null;
    }>
  >("parcels.json");

  return parcels
    .filter((row) => !row.municipalityId || row.municipalityId === municipalityId)
    .map((row) => ({
      id: row.id,
      mapLot: row.mapLot ?? null,
      ownerName: row.ownerName ?? null,
      situsAddress: row.situsAddress ?? null,
    }));
}

export async function getObservationsPayload(
  municipalityId = "calais",
): Promise<{
  status: DatasetStatus;
  observations: PublicObservationView[];
  feed: ObservationFeedRow[];
  flaggedParcelIds: string[];
}> {
  const status = await getObservationsLoadStatus(municipalityId);
  if (status.state !== "ok") {
    return {
      status,
      observations: [],
      feed: [],
      flaggedParcelIds: [],
    };
  }

  const publicObservations = await getPublicObservations(municipalityId);
  const parcelIndex = await loadObservationParcelIndex(municipalityId);
  const observations = publicObservations.map(toPublicObservationView);
  const feed = buildObservationFeedRows(publicObservations, parcelIndex);
  const flaggedParcelIds = getFlaggedParcelIds(publicObservations);

  return {
    status,
    observations,
    feed,
    flaggedParcelIds,
  };
}

export async function getObservationsForParcel(
  parcelId: string,
): Promise<{
  status: DatasetStatus;
  observations: PublicObservationView[];
}> {
  const parcelStatus = await getParcelsLoadStatus();
  if (parcelStatus.state !== "ok") {
    return { status: parcelStatus, observations: [] };
  }

  const parcel = await getParcelById(parcelId);
  if (!parcel) {
    return { status: parcelStatus, observations: [] };
  }

  const municipalityId = parcel.municipalityId ?? "calais";
  const status = await getObservationsLoadStatus(municipalityId);
  if (status.state !== "ok") {
    return { status, observations: [] };
  }

  const allObservations = await loadObservations(municipalityId);
  const hits = observationsForParcel(parcelId, allObservations, true);
  return {
    status,
    observations: hits.map(toPublicObservationView),
  };
}

export async function getComparablePeersForParcel(
  parcelId: string,
): Promise<{ status: DatasetStatus; result: ComparablePeersResult | null }> {
  const parcelStatus = await getParcelsLoadStatus();
  if (parcelStatus.state !== "ok") {
    return { status: parcelStatus, result: null };
  }

  const parcel = await getParcelById(parcelId);
  if (!parcel) {
    return { status: parcelStatus, result: null };
  }

  const municipalityId = parcel.municipalityId ?? "calais";
  const analyticsStatus = await getAnalyticsLoadStatus(municipalityId);
  if (analyticsStatus.state !== "ok") {
    return { status: analyticsStatus, result: null };
  }

  const features = await loadParcelFeatures(municipalityId);
  const parcels = await readProcessedJson<
    Array<{
      id: string;
      municipalityId: string | null;
      mapLot: string | null;
      centroid?: [number, number] | null;
    }>
  >("parcels.json");

  const centroidsByParcelId = new Map<string, LonLat>();
  const mapLotByParcelId = new Map<string, string | null>();
  for (const row of parcels) {
    if (row.municipalityId && row.municipalityId !== municipalityId) continue;
    mapLotByParcelId.set(row.id, row.mapLot ?? null);
    if (row.centroid && row.centroid.length === 2) {
      centroidsByParcelId.set(row.id, { lon: row.centroid[0], lat: row.centroid[1] });
    }
  }

  const result = buildComparablePeers(parcelId, {
    features,
    centroidsByParcelId,
    mapLotByParcelId,
  });

  return { status: analyticsStatus, result };
}

export function clearAnalyticsCache() {
  analyticsFeaturesCache.clear();
  analyticsLoadState.clear();
  analyticsLoadError.clear();
  observationsCache.clear();
  observationsLoadState.clear();
  observationsLoadError.clear();
}
