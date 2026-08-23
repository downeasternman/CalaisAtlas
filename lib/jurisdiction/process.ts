import { readFile } from "node:fs/promises";
import path from "node:path";
import type { JurisdictionProcess, JurisdictionSource } from "./types";

export type { JurisdictionProcess, JurisdictionSource };

const cache = new Map<string, JurisdictionProcess>();

export async function getJurisdictionProcess(
  municipalityId: string,
): Promise<JurisdictionProcess | null> {
  const cached = cache.get(municipalityId);
  if (cached) return cached;

  try {
    const filePath = path.join(
      process.cwd(),
      "data",
      "manifest",
      `${municipalityId}-jurisdiction.json`,
    );
    const raw = await readFile(filePath, "utf8");
    const data = JSON.parse(raw) as JurisdictionProcess;
    cache.set(municipalityId, data);
    return data;
  } catch {
    return null;
  }
}

export function clearJurisdictionCache() {
  cache.clear();
}
