# Phase 5D — Permit Expansion + Cross-Signal Compounding

Approved with two amendments: (1) three-tier spatial eligibility preserving authoritative parcel/building identifiers, no geocoding; (2) deterministic compound evidence with categorical reasons — no arbitrary numerical weights.

## Objective

1. **Permit expansion** — NYC as a production-candidate source (official DOB NOW + legacy DOB filings datasets), LA re-attempt, Atlanta controlled investigation.
2. **Cross-signal compounding** — EVENT × PERMIT × PROPERTY × COMPANY → explainable compound facts that the existing HIGH/MEDIUM/LOW priority layer can cite. No new paid sources (ATTOM deferred).

## Part 1 — Permit source expansion

### NYC (production candidate, not a connectivity retry)

Official agency-owned Socrata datasets, daily updates, documented automated access:

- **DOB NOW: Build — Job Application Filings** (primary): address, Block/Lot, applicant/professional info, project attributes.
- **DOB Job Application Filings** (legacy, complementary): Block/Lot, BIN, total construction floor area, job type/status.
- Determine empirically how the two datasets split (filing system / time period) and document the adapter strategy; prefer agency-owned datasets over community views.
- **Preserve authoritative identifiers**: BIN, Block, Lot, job/filing number — stored on the Property/Project records (new provenance-safe identifier fields).
- **No duplicate Projects** when related records appear in both datasets: dedupe by job/filing number; cross-dataset same-building records link to one Project.

### LA

Re-attempt official source (previously HTTP 503); controlled sample exactly as with NYC.

### Atlanta

Controlled investigation. If no stable documented machine-access source exists, report **NO APPROVED CONNECTOR** — a documented negative result is an acceptable outcome. No portal scraping.

### Shared rules (all three)

- Official/free endpoints only, $0 recurring, no scraping.
- Same adapter contract as Miami/Houston: full provenance (`source`, `source_agency`, `source_dataset`, `source_record_id`, `source_url`, `permit_*`), conservative classification, no invented SF/participants/contacts.
- Entity flow unchanged: Property only from real addresses, Project only for actual work, Company links only from actual evidence.
- Controlled sample runs with `permit_sync_runs` records; per-source counts reported. No recurring sync.

## Part 2 — Cross-signal compounding

Deterministic, explainable derived layer. **Never modifies source facts.**

### Spatial eligibility (Amendment 1)

Each Property is classified and stored as:

- **SPATIAL_MATCH_READY** — has authoritative/source-provided coordinates or geometry; eligible for Event × Property intersection now.
- **SPATIAL_MATCH_PENDING** — no geometry yet, but holds a strong authoritative identifier (parcel/APN, NYC Block+Lot, NYC BIN, other official parcel/building ID). No intersection attempted; identifier preserved so official parcel geometry can attach later without rebuilding identity resolution.
- **SPATIAL_MATCH_UNAVAILABLE** — textual address only. Never geocoded, never guessed.

All three counts reported in the compounding report. No geocoding service in 5D.

### Compound evidence (Amendment 2 — facts before scores)

Derived compound records, `link_method = COMPOUND_DERIVED`, types including:

- `EVENT_INTERSECTS_PROPERTY`
- `EVENT_MATCHES_PERMIT_SCOPE`
- `RECENT_EVENT_PLUS_REPAIR_PERMIT`
- `REPEAT_COMPANY_IN_EVENT_AREA`
- `MULTIPLE_AFFECTED_PROJECTS_SAME_COMPANY`
- `EVENT_PLUS_PERMIT_PLUS_COMPANY`

Each record stores: compound type; Event ID; Event Signal ID; Permit Signal ID(s); Property ID; Project ID (where applicable); Company ID (where applicable); event date; permit date; elapsed days; event type; permit/project type; service-relevance match; geometry/intersection basis; plain-language reason; created/updated timestamps.

**Repeated company**: no hardcoded N threshold. Store `affected_project_count`, `affected_property_count`, `event_count`, time window, supporting Project IDs, supporting Signal IDs. Admin may surface patterns from N ≥ 2 for exploration; no automatic "high-value account" labeling from a count alone.

**Priority**: existing HIGH/MEDIUM/LOW may be raised by compound evidence, but every change carries a transparent categorical reason (e.g., MEDIUM → HIGH, reason: "Recent hail event intersects property + matching roof permit + named roofing company"). **No numerical weights (+20 hail, +15 freshness, etc.)** — architecture leaves room for calibrated scoring later from actual C4 win/loss outcomes.

**Idempotent**: re-runs update compound records in place, no duplicates. Deleting source events/permits removes derived compounds. Compound evidence never auto-creates Opportunities; outreach stays draft-only, C4-approved.

**Admin surface**: COMPOUND EVIDENCE section on entity detail pages listing derived records with reasons and source links (zero shown as zero); compounding run log with pairs examined, intersections, compounds by type, spatial-eligibility counts.

## Explicitly NOT in 5D

- No geocoding service; no ATTOM/property-sales; no enrichment; no outreach; no website changes
- No recurring syncs; no fuzzy cross-source event merging
- No FEMA GIS polygon hydration (deferred, on roadmap); no SAM changes (5B on hold)
- No numerical compound scoring

## Acceptance tests

- **M.** NYC adapter: real-data sample from DOB NOW (and legacy if complementary), BIN/Block/Lot/job numbers preserved, no cross-dataset duplicate Projects, provenance complete, dedupe clean on re-run. LA: same if reachable. Atlanta: sample or documented NO APPROVED CONNECTOR.
- **N.** Synthetic compounding fixture: known hail event + in-footprint roof permits + repeat company produces expected compound records with correct reasons; out-of-footprint and SPATIAL_MATCH_UNAVAILABLE permits correctly excluded; SPATIAL_MATCH_PENDING identifiers retained.
- **O.** Idempotency: re-run updates in place, no duplicates.
- **P.** Isolation: source deletion removes derived compounds; source facts never mutated.
- **Q.** All existing suites pass: pricing 10/10, opportunity tests, SAM 37/37, 220 permits + 108 events intact.

## Compounding report (stop-condition deliverable)

- SPATIAL_MATCH_READY / PENDING / UNAVAILABLE property counts
- Event × Property pairs examined; actual intersections
- Event + matching-scope permit compounds; repeat-company compounds; companies across ≥2 affected projects
- Compound evidence by type; priority changes caused by compound evidence
- **REAL-DATA ZERO RESULTS**: if current events don't intersect the permit universe, report zero. No loosening buffers, dates, matching rules, or geography to manufacture overlap. Fixture N proves the mechanism; real data decides whether compounds exist.

## Stop condition

Stop after: adapters sampled, compounding run on real data, tests M–Q pass, compounding report delivered. No scheduling, no ATTOM, no outreach, no numerical scoring until approved.
