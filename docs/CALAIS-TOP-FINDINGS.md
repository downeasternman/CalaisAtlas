# City of Calais — top findings for review

**As of:** 2026-08-23  
**Scope:** City of Calais only. 2025 real estate commitment book + Maine GeoLibrary organized-town parcel geometry.  
**How to read this:** These are observations from the deterministic F1–F6 pipeline and cite-only F7 packets. They are **not** findings of error, fraud, or wrongdoing. Unusual means “unlike the stated peer group” or “a data-quality class.” Institutional timber, utilities, conservation, and join gaps are expected classes unless a follow-up shows otherwise.

Every number below is copied from `data/manifest/coverage.json`, `calais-valuation-catalogue.json`, `calais-ownership-summary.json`, `calais-spatial-summary.json`, or `calais-observation-catalogue.json`. If a field is not in those files, it is not invented here.

Sources: City of Calais 2025 real estate commitment; Maine GeoLibrary organized-town parcels (`megis-organized-parcels`).

---

## 1. What the extract actually contains

| Count | What |
|------:|------|
| 2,771 | GIS polygons (Calais) |
| 2,241 | Parsed 2025 tax records (commitment book) |
| 2,030 | Parcels scored against peers (joined, not copied) |
| 741 | Polygons with **no** tax join (unjoined) |
| 353 | Tax records with **no** GIS polygon |
| 583 | Vacant parcels (building = 0, with assessment) |
| 0 | Copied full-assessment multi-lot groups (`valuationAllocation`) |
| 1,387 | Distinct analytical-normalized owner strings |
| 1,712 | Contiguous same-owner clusters |
| 28 | F6 observations |
| 106 | Similar-name graph edges (not auto-merged) |

**Single-municipality peer context:** Calais has one municipality peer group (`calais`). Township-level peer residuals compare a parcel to all Calais parcels in the same vacant/improved cohort. Acreage-band and k-nearest-neighbor peers remain the primary comparison dimensions for lot-level review.

Join rate from coverage manifest: **2,030 / 2,771** geometry parcels with tax assessment join (~73.3% parse/join rate on geometry count).

---

## 2. Join gaps: land without tax, tax without land

**741** parcel snapshots are unjoined (`joinMethod` unjoined or no assessment). They are not scored as valuation cold spots.

**353** tax-record snapshots have `joinedToGeometry: false`. F6 labels this once (`obs:unjoined_tax_records:calais-2025`), as an **absence**: records without land, not cheap land. They stay in `calais-tax-record-snapshots.json` on purpose.

**Follow-up:** Pull the commitment PDF line and map lot for unjoined holes before treating them as ownerless or low-value on the map.

---

## 3. Taxable value versus peers (catalogue, not a witch hunt)

F3 scores **2,030** joined lots against municipality / acreage-band / kNN peers (vacant vs improved never mixed; n < 12 underpowered). Residual = observed − peer median. Catalogue size is 25 high and 25 low.

**High residuals (sample from catalogue):**

| Parcel | Taxable | Peer median | Residual | Peer group |
|--------|--------:|------------:|---------:|------------|
| `org-calais-29070-012-008-003` | $3,169,800 | $199,400 (n=136) | $2,970,400 | improved, 2–10 ac band |
| `org-calais-29070-010-001-026` | $2,356,200 | $199,400 (n=136) | $2,156,800 | improved, 2–10 ac band |
| `org-calais-29070-007-003-021` | $2,139,000 | $14,350 (n=394) | $2,124,650 | vacant, <2 ac band |
| `org-calais-29070-009-002-001-a` | $2,135,700 | $199,400 (n=136) | $1,936,300 | improved, 2–10 ac band |
| `org-calais-29070-013-002-001-002` | $1,885,000 | $109,600 (n=1220) | $1,775,400 | improved, <2 ac band |

Large industrial, utility, or institutional lots next to residential medians are **unlike peer median**, not confirmed errors.

**Low residuals (sample from catalogue):**

| Parcel | Taxable | Peer median | Residual | Peer group |
|--------|--------:|------------:|---------:|------------|
| `org-calais-29070-033-122` | $11,200 | $199,400 (n=136) | −$188,200 | improved, 2–10 ac band |
| `org-calais-29070-030-164` | $15,000 | $199,400 (n=136) | −$184,400 | improved, 2–10 ac band |
| `org-calais-29070-035-073` | $20,300 | $199,400 (n=136) | −$179,100 | improved, 2–10 ac band |

Low taxable next to improved band medians may reflect exemption, Tree Growth, partial assessment, or parse gaps — check the PDF block before treating as a valuation story.

---

## 4. F6 observation clusters

**28** observations across **3** types on this run:

| Type | Count |
|------|------:|
| `similar_name_adjacent` | 26 |
| `unjoined_tax_records` | 1 |
| `land_building_vs_taxable_exemption_null` | 1 |

**No hits** on this run for: `high_local_share_low_vpa`, `copied_multilot_acre_spread`, `vacant_tract_among_improved`.

**Similar-name adjacent (26):** Name-order, initials, JR, and spelling variants among neighbors. Examples from the catalogue:

- `CITY OF CALAIS` / `CITY OF CALAIS LIBRARY` / `CITY OF CALAIS RED` (86 parcels) — municipal entity variants, not auto-merged.
- `CHAMBERS JOHN` / `CHAMBERS JOHN SR` / `CHAMBERS JOHN V SR` (20 parcels) — household / generational naming.
- `MOTIV8ER PRODUCTIONS` / `MOTIV8R PRODUCTIONS` — spelling variant.

These are **potential relationships requiring review**; exact normalized strings differ, so they are not the same entity in the graph.

**Land+building ≫ taxable, exemption null (1):** Five parcels in one pattern observation. Null exemption means not extracted, not zero. Re-check PDF blocks if reviewing specific lots.

**Suppressed institutional packets:** None on this run (`high_local_share_low_vpa` and `vacant_tract_among_improved` did not fire).

---

## 5. Spatial context (F4)

All **2,771** polygons projected to EPSG:26919 (NAD83 / UTM 19N). **2,751** have at least one 2 m snap-touch (95,947 touch edges; 69,275 centroid kNN edges). Spatial lag of residual used the eligible 2,029-neighbor scored set. **741** unjoined polygons are not scored as cold spots.

Most isolated centroids (distance to nearest centroid):

| Parcel | nn (m) | Touches | Lag skip |
|--------|------:|--------:|----------|
| `org-calais-29070-031-053` | 853 | 4 | none |
| `org-calais-29070-031-051` | 819 | 5 | none |
| `org-calais-29070-034-040` | 735 | 2 | none |
| `org-calais-29070-029-171` | 583 | 7 | unjoined |
| `org-calais-29070-029-010` | 461 | 0 | unjoined |

Isolation ≠ island. Unjoined rows can still have many touches (`lagSkipReason: unjoined`).

---

## 6. What did *not* fire (also a finding)

- **`mail_organized_peer_deviant`** — not applicable (organized town; rule disabled for Calais).
- **`township_join_gap`** / **`unjoined_plat_hole`** — not applicable (no UT plat TPL families; rule disabled for Calais).
- **`copied_multilot_acre_spread`** — zero hits (no `copied_full_assessment` rows in Calais parse).
- **`high_local_share_low_vpa`** — zero hits on this run.
- **`vacant_tract_among_improved`** — zero hits on this run.
- **Moran's I** — not computed (out of F4 scope).
- Owner identity was never fuzzy-merged. Agency and municipal variants stay separate entities.

Zero hits on those combination scans is a result. It means the extract did not meet those parameter thresholds, not that the patterns are uninteresting city-wide.

---

## 7. F7 investigator (cite-only)

Each of the **28** F6 observations has:

1. A **packet** — observation JSON + up to 25 member parcels + owner slice + source ids (`org-calais-commitment-2025`, `megis-organized-parcels`).
2. A **hypothesis JSON** — what / how unusual / comparison population / classification / alternatives / falsifiers / next data.

The investigator **must not compute new statistics**. Vocabulary is limited to unusual / inconsistent / potentially related / warrants review / possible data artifact.

Classification on this run (28 hypotheses): **27 unexplained**, **1 artifact** (`unjoined_tax_records`).

Outputs: `data/processed/analytics/calais-investigator-packets.json`, `calais-investigator-hypotheses.json`, `data/manifest/calais-investigator-summary.json`.

Map overlay (public flag layer) remains gated. Hide artifact-class and suppressed observations before any public “research observations” layer.

---

## 8. Suggested review order

1. **High residual industrial/utility lots** in the 2–10 ac improved band — confirm land use on the commitment PDF before treating as residential outliers.
2. **Unjoined tax records (353)** — commitment lines with no geometry match; not missing owners on the map.
3. **Unjoined polygons (741)** — especially isolated unjoined rows with touches (`029-171`, `029-010`).
4. **Similar-name adjacent clusters** with municipal variants (`CITY OF CALAIS` family) — entity labeling, not fraud.
5. **Low improved-band residuals** — confirm exemption / Tree Growth / partial assessment on PDF before treating as under-assessment.
6. **Land+building ≫ taxable pattern (5 parcels)** — exemption parse gap vs current-use treatment.

---

## 9. What this document is not

It is not an audit of the City of Calais, not a list of under-assessed owners, and not a map layer. It is a review note so a person can open the commitment book and GIS map lot on the rows that most warrant a look. Null stays null. Unusual stays unusual.
