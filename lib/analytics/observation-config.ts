import type { AnalyticsTerritoryType } from "./types";

export const OBSERVATION_RULE_IDS = [
  "similar_name_adjacent",
  "high_local_share_low_vpa",
  "unjoined_plat_hole",
  "township_join_gap",
  "copied_multilot_acre_spread",
  "mail_organized_peer_deviant",
  "land_building_vs_taxable_exemption_null",
  "unjoined_tax_records",
  "vacant_tract_among_improved",
] as const;

export type ObservationRuleId = (typeof OBSERVATION_RULE_IDS)[number];

export interface ObservationTerritoryConfig {
  territoryType: AnalyticsTerritoryType;
  scopeDefault: string;
  geometrySourceId: string;
  taxSourceId: string;
  enabledRules: Set<ObservationRuleId>;
  coastalMunicipalityIds?: Set<string>;
  organizedMunicipalityIds: string[];
}

const ALL_RULES = new Set<ObservationRuleId>(OBSERVATION_RULE_IDS);

const CALAIS_RULES = new Set<ObservationRuleId>([
  "similar_name_adjacent",
  "high_local_share_low_vpa",
  "copied_multilot_acre_spread",
  "land_building_vs_taxable_exemption_null",
  "unjoined_tax_records",
  "vacant_tract_among_improved",
]);

export const UT_OBSERVATION_CONFIG: ObservationTerritoryConfig = {
  territoryType: "ut",
  scopeDefault: "ut",
  geometrySourceId: "mrs-ut-parcels",
  taxSourceId: "mrs-ut-valuation-2025",
  enabledRules: ALL_RULES,
  coastalMunicipalityIds: new Set(["trescott-twp"]),
  organizedMunicipalityIds: [],
};

export function calaisObservationConfig(
  organizedMunicipalityIds: string[] = [],
): ObservationTerritoryConfig {
  return {
    territoryType: "organized",
    scopeDefault: "calais",
    geometrySourceId: "megis-organized-parcels",
    taxSourceId: "org-calais-commitment-2025",
    enabledRules: CALAIS_RULES,
    organizedMunicipalityIds,
  };
}

export function organizedObservationConfig(
  municipalityId: string,
  taxSourceId: string,
): ObservationTerritoryConfig {
  return {
    territoryType: "organized",
    scopeDefault: municipalityId,
    geometrySourceId: "megis-organized-parcels",
    taxSourceId,
    enabledRules: CALAIS_RULES,
    organizedMunicipalityIds: [],
  };
}
