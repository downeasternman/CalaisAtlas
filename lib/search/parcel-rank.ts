import { normalizePlaceName } from "@/lib/geo/normalize";
import type { Parcel } from "@/lib/types/parcel";

export interface SearchableParcel {
  id: string;
  label: string;
  subtitle: string;
  ownerNameNormalized: string | null;
  situsNormalized: string | null;
  mapLotNormalized: string | null;
  accountNormalized: string | null;
  municipalityId: string;
  mapLot: string | null;
  ownerName: string | null;
  situsAddress: string | null;
  accountNumber: string | null;
  rank: number;
}

export interface RankedParcel extends SearchableParcel {
  score: number;
}

function normalizeField(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = normalizePlaceName(value);
  return normalized || null;
}

function normalizeMapLot(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.replace(/\s+/g, "").toUpperCase();
}

function normalizeAccount(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.replace(/\s+/g, "").toUpperCase();
}

export function buildParcelSearchIndex(parcels: Parcel[]): SearchableParcel[] {
  const index: SearchableParcel[] = [];

  for (const parcel of parcels) {
    const ownerNorm = normalizeField(parcel.ownerNameNormalized ?? parcel.ownerName);
    const situsNorm = normalizeField(parcel.situsAddress);
    const mapLotNorm = normalizeMapLot(parcel.mapLot);
    const accountNorm = normalizeAccount(parcel.accountNumber);

    if (!ownerNorm && !situsNorm && !mapLotNorm && !accountNorm) continue;

    const label =
      parcel.situsAddress?.trim() ||
      parcel.ownerName?.trim() ||
      parcel.mapLot?.trim() ||
      parcel.id;

    const subtitleParts = [
      parcel.mapLot,
      parcel.ownerName && parcel.ownerName !== label ? parcel.ownerName : null,
      parcel.accountNumber,
    ].filter(Boolean);

    index.push({
      id: parcel.id,
      label,
      subtitle: subtitleParts.join(" · "),
      ownerNameNormalized: ownerNorm,
      situsNormalized: situsNorm,
      mapLotNormalized: mapLotNorm,
      accountNormalized: accountNorm,
      municipalityId: parcel.municipalityId ?? "calais",
      mapLot: parcel.mapLot,
      ownerName: parcel.ownerName,
      situsAddress: parcel.situsAddress,
      accountNumber: parcel.accountNumber,
      rank: 0,
    });
  }

  return index;
}

export function scoreParcel(
  queryNormalized: string,
  queryMapLot: string | null,
  queryAccount: string | null,
  parcel: SearchableParcel,
): number {
  if (!queryNormalized) return 0;

  if (queryAccount && parcel.accountNormalized === queryAccount) {
    return 100 + parcel.rank;
  }

  if (queryMapLot && parcel.mapLotNormalized === queryMapLot) {
    return 95 + parcel.rank;
  }

  if (queryMapLot && parcel.mapLotNormalized?.startsWith(queryMapLot)) {
    return 85 + parcel.rank;
  }

  if (parcel.situsNormalized === queryNormalized) {
    return 75 + parcel.rank;
  }

  if (parcel.ownerNameNormalized === queryNormalized) {
    return 80 + parcel.rank;
  }

  if (parcel.situsNormalized?.includes(queryNormalized)) {
    return 55 + parcel.rank;
  }

  if (parcel.ownerNameNormalized?.includes(queryNormalized)) {
    return 60 + parcel.rank;
  }

  if (parcel.mapLotNormalized?.includes(queryMapLot ?? queryNormalized)) {
    return 50 + parcel.rank;
  }

  const tokens = queryNormalized.split(" ").filter(Boolean);
  if (tokens.length > 1) {
    const haystacks = [parcel.ownerNameNormalized, parcel.situsNormalized].filter(Boolean);
    for (const haystack of haystacks) {
      if (tokens.every((token) => haystack!.includes(token))) {
        return 40 + parcel.rank;
      }
    }
  }

  return 0;
}

const FUZZY_BASE_SCORE = 30;
const FUZZY_MIN_SCORE = 15;

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const rows = a.length + 1;
  const cols = b.length + 1;
  const matrix: number[] = new Array(cols);

  for (let j = 0; j < cols; j++) matrix[j] = j;

  for (let i = 1; i < rows; i++) {
    let prev = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const next = Math.min(
        matrix[j]! + 1,
        prev + 1,
        matrix[j - 1]! + cost,
      );
      matrix[j - 1] = prev;
      prev = next;
    }
    matrix[cols - 1] = prev;
  }

  return matrix[cols - 1]!;
}

function maxEditDistance(queryLength: number): number {
  if (queryLength <= 3) return 0;
  if (queryLength <= 6) return 1;
  return Math.min(3, Math.floor(queryLength / 4));
}

function minFieldEditDistance(queryNormalized: string, parcel: SearchableParcel): number | null {
  const cap = maxEditDistance(queryNormalized.length);
  if (cap === 0) return null;

  let best: number | null = null;
  for (const field of [parcel.situsNormalized, parcel.ownerNameNormalized]) {
    if (!field) continue;
    const distance = levenshtein(queryNormalized, field);
    if (distance <= cap) {
      best = best === null ? distance : Math.min(best, distance);
    }
  }
  return best;
}

export function scoreParcelFuzzy(queryNormalized: string, parcel: SearchableParcel): number {
  if (!queryNormalized) return 0;

  const distance = minFieldEditDistance(queryNormalized, parcel);
  if (distance === null) return 0;

  return Math.max(FUZZY_MIN_SCORE, FUZZY_BASE_SCORE - distance + parcel.rank);
}

export function searchParcels(
  parcels: SearchableParcel[],
  query: string,
  options?: { limit?: number },
): RankedParcel[] {
  const q = normalizePlaceName(query);
  if (q.length < 2) return [];

  const mapLotQuery = normalizeMapLot(query);
  const accountQuery = normalizeAccount(query);
  const limit = options?.limit ?? 10;
  const results: RankedParcel[] = [];

  for (const parcel of parcels) {
    const score = scoreParcel(q, mapLotQuery, accountQuery, parcel);
    if (score > 0) {
      results.push({ ...parcel, score });
    }
  }

  if (results.length === 0) {
    for (const parcel of parcels) {
      const score = scoreParcelFuzzy(q, parcel);
      if (score > 0) {
        results.push({ ...parcel, score });
      }
    }
  }

  return results
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .slice(0, limit);
}
