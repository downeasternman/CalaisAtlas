export interface JurisdictionSource {
  name: string;
  url: string;
  asOfDate: string | null;
}

export interface JurisdictionProcess {
  municipalityId: string;
  taxYear: number;
  fiscalYearLabel: string;
  commitmentDate: string;
  appealDeadline: string;
  taxRate: number;
  assessorPageUrl: string;
  stateAbatementBulletinUrl: string;
  processSummary: string;
  sources: JurisdictionSource[];
}
