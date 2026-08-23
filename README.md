# Calais Atlas

An interactive map and parcel research tool for the **City of Calais, Maine**. Public parcel geometry from Maine GeoLibrary is joined to the city’s 2025 real estate commitment book so anyone can explore the city, search by address or owner, and inspect tax and ownership fields with full source provenance.

> **Working title.** Branding is provisional.

**Repository:** [downeasternman/CalaisAtlas](https://github.com/downeasternman/CalaisAtlas) · **License:** [MIT](./LICENSE) · **Changelog:** [CHANGELOG.md](./CHANGELOG.md)

![Calais Atlas map overview — assessed value per acre choropleth with legend](./docs/screenshots/map-overview.png)

---

## What you can do

- **Explore** Calais on a full-bleed map with OSM roads, place labels, and parcel boundaries.
- **Search** by address, owner name, map/lot, account number, or place name (typo-tolerant fallback when strict match fails).
- **Inspect** a parcel panel with tax billed, assessed land/building/total, exemptions, tree growth, acreage, and source citations.
- **Share** a direct link (`?parcel=org-calais-…`) or copy the URL from the panel.
- **Filter** the choropleth by improved vs unimproved cohort.
- **Print** a one-page parcel report from the detail panel (browser print layout).
- **Review data quality** via the Data status modal (coverage, sources, as-of dates).

Parcel fills show **assessed total ÷ GIS acreage** percentile **within** improved (building > $0) or unimproved (building $0) cohorts: **lowest blue → highest red**. Fully tax-exempt parcels (per commitment book) use a distinct **purple** fill. Homestead exemptions show a **★** on the map. Parcels missing a valid total or GIS acres stay **gray**.

---

## Screenshots

### Property search

Search unifies places and parcels. Selecting a result flies the map and opens the detail panel.

![Property search with owner results](./docs/screenshots/search-results.png)

### Parcel detail

Tax billed, assessed values, exemption/tree-growth savings estimates (Calais 2025 mill rate), acreage, warnings, sources, and print/export.

![Parcel detail panel with tax and ownership fields](./docs/screenshots/parcel-detail.png)

### Cohort filter

Toggle improved, unimproved, or both to change which parcels appear in the choropleth comparison set.

![Improved cohort filter on the valuation legend](./docs/screenshots/cohort-filter.png)

### Mobile

The parcel panel becomes a bottom sheet; shareable URLs work on small screens.

![Mobile parcel detail bottom sheet](./docs/screenshots/mobile-parcel.png)

---

## Data sources

| Layer | Source | Notes |
|-------|--------|--------|
| Parcel geometry | Maine GeoLibrary organized towns (`megis-organized-parcels`) | Calais GEOCODE `29070` |
| Tax / ownership | City of Calais 2025–26 Real Estate Tax Commitment PDF | Primary assessment |
| Owner backup | 2023 City property cards | Owner only when commitment join left parcel ownerless; never overwrites |
| Basemap | OpenStreetMap (clipped to Calais METWP) | Road names on map |
| Places | Normalized OSM / boundary features | Place-name search |

**Policy**

- Public, no-cost sources only.
- Every displayed value carries **source name** and **as-of date** where available.
- Parsed tax values are never invented — gaps show as missing.
- Percentile ranks use assessed total per GIS acre within cohort; fully exempt parcels are excluded from ranking.
- Public-owner name patterns produce **advisory** panel warnings only; they do not change map fill.

**Coverage (typical full ETL run):** ~2,771 GIS parcels; ~73% with commitment join on geometry count. See `data/manifest/coverage.json` after `pnpm phase:calais`.

---

## Analytics pipeline (optional)

After the main Calais ETL, run peer scoring and deterministic observations for research workflows (Phases M/N UI not wired yet):

```bash
pnpm phase:calais:analytics
```

Outputs land in `data/processed/analytics/calais-*.json` with manifests in `data/manifest/`. Human review note: [docs/CALAIS-TOP-FINDINGS.md](./docs/CALAIS-TOP-FINDINGS.md).

---

## Getting started

### Prerequisites

- Node.js 20+
- pnpm 10+
- PostgreSQL 16 + PostGIS 3 (optional; v1 uses file-backed runtime data)

### Quick start (fixtures — no ETL)

Committed fixtures let you run the app immediately:

```bash
pnpm install
cp .env.example .env   # if present; optional for local tiles
pnpm dev:bootstrap
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Full Calais data rebuild

Requires raw PDFs and geometry in `data/raw/` (gitignored). See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

```bash
pnpm phase:calais              # geometry, parse, join, tiles, search index, release manifest
pnpm phase:calais:analytics  # optional: peer residuals + observations
```

### Regenerating README screenshots

```bash
pnpm exec playwright test tests/e2e/readme-screenshots.spec.ts
```

Writes PNGs to `docs/screenshots/`.

---

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Development server (Turbopack) |
| `pnpm build` | Production build |
| `pnpm start` | Serve production build |
| `pnpm lint` | ESLint |
| `pnpm test:ci` | Unit tests (single worker, CI-safe) |
| `pnpm test:e2e` | Playwright end-to-end tests |
| `pnpm typecheck:scripts` | Typecheck ETL scripts |
| `pnpm dev:bootstrap` | Copy committed fixtures into `data/processed` and `public/tiles` |
| `pnpm release:package` | Write `data/manifest/release.json` with checksums |
| `pnpm phase:b` | Calais boundary + OSM + basemap/boundary tiles |
| `pnpm phase:c` | Place-name search index |
| `pnpm phase:calais` | Full Calais commitment → join → merge → parcel tiles |
| `pnpm phase:calais:analytics` | F1–F7 analytics (peers, observations, investigator JSON) |

---

## Stack

- **App:** Next.js (App Router), TypeScript, React, Tailwind CSS v4
- **Map:** MapLibre GL v5, react-map-gl, PMTiles vector tiles
- **Data:** JSON runtime files + ETL scripts (`scripts/etl/`)
- **Tests:** Vitest (unit), Playwright (e2e)
- **Database:** Drizzle schema stubs (PostGIS-ready; not required for local map)

---

## Project layout

```
app/                 Next.js routes and API (search, parcels, meta)
components/          Map, search, parcel panel, chrome
lib/                 Tax parsing, map valuation, analytics, types
scripts/etl/         Download, parse, join, tile build
scripts/tiles/       PMTiles generation
data/manifest/       Coverage, sources, release metadata (committed)
data/processed/      Runtime parcels JSON, tiles input (gitignored; fixtures via bootstrap)
docs/                Deployment, findings, screenshots
tests/               Unit and e2e tests
```

---

## Development status

Core map product phases **A–F** are complete (basemap, search, join, choropleth). Launch-readiness work (G0–G2, G3–G4, print export, analytics Phase I) is in **[Unreleased]** in [CHANGELOG.md](./CHANGELOG.md).

**In scope for v1:** Calais only, current-state assessments, cite-only anomaly vocabulary.

**Out of scope for v1:** Ownership history timelines, multi-parcel compare, other Washington County towns, user accounts, final branding.

---

## Contributing & CI

GitHub Actions runs lint, `pnpm test:ci`, script typecheck, fixture bootstrap, and production build on push/PR.

---

## License

MIT — see [LICENSE](./LICENSE).
