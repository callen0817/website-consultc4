# Phase 5C — Recovery Intelligence (Revised)

## Goal
Add official, free federal disaster and recovery feeds as **Event signals** inside the existing entity architecture (Property, Project, Company, Contact, Event, Signal). Events are triggers and context, not leads or opportunities by themselves. They create Signals that later help C4 decide where to focus outbound effort when combined with independent evidence.

## Corrections applied from approval
1. **No Property from place names/jurisdictions.** Counties, cities, wildfire areas, “3 miles west of X,” storm-report locations, and earthquake place descriptions describe event geography, not physical properties. `intel_properties` only when source evidence identifies a real parcel/address.
2. **No automatic Project from disaster declarations.** A FEMA declaration establishes an event/recovery area, not a construction project. `intel_projects` only when a later source identifies actual work (repair permit, reconstruction solicitation, restoration scope, etc.).
3. **Preserve official source geometry.** Do not reduce geometry to a human-readable note. Preserve Point, LineString, Polygon, MultiPolygon, and jurisdiction/FIPS references when the official source publishes them. Store geometry type, official geometry or bounded representation, source coordinate system, geometry provenance, and a human-readable note. Do not geocode missing geometry or manufacture coordinates.
4. **Separate run log.** Create `recovery_sync_runs`; do not overload `permit_sync_runs`.
5. **Bounded raw source retention.** Retain normalized payload plus a bounded raw-source snapshot: source ID/URL, normalized fields, useful raw properties, geometry reference/hash where appropriate, and enough provenance to reproduce/explain the signal. Do not dump enormous GIS payloads into every signal.
6. **Federal sources only.** No Cal OES, Florida DEM, or other state/local feeds in 5C.
7. **Source order:** SPC → USGS → NHC → FEMA → NIFC.

## Sources (official / free only, in order)
1. **NOAA Storm Prediction Center (SPC)** — tornado, wind, hail outlooks and storm reports. First because hail/wind/tornado is highly relevant to C4 roof, facade, insurance/restoration and damage-documentation services.
2. **USGS** — earthquake notifications via official GeoJSON feed (programmatic interface, explicit coordinates).
3. **NOAA National Hurricane Center (NHC)** — tropical cyclone forecasts, advisories, storm-track geometry.
4. **FEMA** — disaster declarations, incident reporting (open data sets / GIS layers).
5. **NIFC** — National Interagency Fire Center wildfire incident data, including perimeters.

## Architecture

### 1. New source row: `recovery-intelligence`
- `opportunity_sources.slug = "recovery-intelligence"`
- `category = "recovery"`, `provider_kind = "official-feed"`, `status = "AVAILABLE"`
- Config JSON listing enabled adapters, default request budget, freshness windows.

### 2. New edge function: `recovery-sync`
- Auth: `x-c4-ingest-token` or staff JWT (same as `permit-sync` / `sam-sync`).
- Body: `{ adapter?: "spc|usgs|nhc|fema|nifc", windowDays?: number, dryRun?: boolean, limit?: number }`.
- Fetches only documented public endpoints; no scraping.
- Returns summary + preview; writes only when `dryRun: false`.
- Bounded requests per run; no recurring scheduling inside the function.

### 3. Adapter modules: `supabase/functions/_shared/recovery-adapters.ts`
One adapter per source. Responsibilities:
- Fetch raw events from the official feed.
- Normalize to a common `RecoveryEvent` shape:
  - `source_event_id`
  - `event_type` (`tornado`, `hurricane`, `flood`, `wildfire`, `earthquake`, `severe_storm`, `wind`, `hail`)
  - `official_name`
  - `source_url`
  - `starts_at` / `ends_at` (when published)
  - `affected_jurisdictions` (`{ name, state, county?, fips? }[]`)
  - `geometry` — `{ type, coordinates, crs?, source_note? }` when the source publishes it; otherwise absent
  - `severity`, `magnitude` when explicitly provided
  - `declaration_status` (`declared`, `active`, `watch`, `warning`, `post-event`)
  - `source_updated_at` when provided
- Extract place names conservatively; **never geocode or invent coordinates**.
- Retain bounded raw properties needed for provenance and normalization explanation.

### 4. Entity creation rules
- **Event** (`intel_events`): one row per normalized official event, keyed by `adapter + source_event_id`.
- **Property** (`intel_properties`): only when the source identifies a real address/parcel. Never create from a city, county, jurisdiction, place name, or offset description (“3 miles west of Miami”).
- **Project** (`intel_projects`): only when another retained source provides evidence of actual work (repair permit, reconstruction permit, procurement notice, restoration scope). Never from a disaster declaration alone.
- **Company/Contact**: not created from event feeds unless the source explicitly names an owner, agency contact, or contractor.
- **Signal** (`opportunity_signals`):
  - `source = "recovery-intelligence"`
  - `trigger` = adapter name
  - `trigger_slug` = event_type
  - `signal_type` = `EVENT_SIGNAL`
  - `intent_strength` = `EVENT_SIGNAL`
  - `summary` = concise human-readable event summary
  - `metadata` = normalized fields + bounded raw snapshot + geometry reference
- **Signal links** (`intel_signal_links`):
  - `OCCURS_AT` → Property (only when a real property exists)
  - `EVIDENCE_FOR` → Project (only when real project evidence exists)

### 5. Recovery run log: `recovery_sync_runs`
Columns:
- `id`
- `adapter`
- `started_at`
- `completed_at`
- `status`
- `window_days`
- `request_count`
- `records_fetched`
- `records_created`
- `records_updated`
- `records_skipped`
- `errors`
- `dry_run`
- `created_at`

### 6. Freshness, provenance, and updates
- Store `retrieved_at` on every signal.
- Deduplicate by `adapter + source_event_id`.
- When the official source updates severity, magnitude, geometry, containment, declaration status, affected jurisdiction, end time, or other meaningful status, update the existing Event and Signal; do not create duplicates.
- Retain change provenance (what changed, when, from which source timestamp).

### 7. Business relevance classification
Each event gets an explainable C4 relevance classification without becoming a lead:
- hail → drone roof documentation / insurance documentation
- high wind → roof/facade/drone documentation
- tornado → damage documentation / drone / LiDAR / reconstruction capture
- hurricane → drone / LiDAR / Matterport / existing conditions / reconstruction BIM
- flood → documentation / Matterport / LiDAR / reconstruction BIM
- wildfire → aerial/site documentation / reconstruction capture
- earthquake → structural/existing-condition documentation / LiDAR / drone / reconstruction capture

These are possible C4 service matches, not claims that a particular customer needs the service.

### 8. Admin views
- Add **Recovery** tab to `/admin` shell nav between **Federal** and **Entities**.
- New page `/admin/recovery` showing:
  - adapter cards (SPC, USGS, NHC, FEMA, NIFC) with last sync, status, event counts,
  - run/preview buttons per adapter (bounded),
  - event list: type, name, jurisdictions, severity, declaration status, geometry presence, linked properties/projects, signal count,
  - event detail page distinguishing:
    - EVENT FACTS
    - AFFECTED GEOGRAPHY
    - POTENTIAL C4 SERVICE RELEVANCE
    - LINKED PROPERTIES
    - LINKED PROJECTS
    - LINKED COMPANIES
    - LINKED OPPORTUNITIES
  - For 5C it is acceptable for the last four categories to contain zero records.

## Acceptance criteria
- All five adapters fetch real events and normalize correctly.
- Events are deduplicated and updated on re-sync; no duplicate events for ordinary updates.
- Official geometry is preserved when published; no geocoding or fabricated coordinates.
- Zero fabricated properties, projects, companies, contacts, sizes, or values.
- Staff-only access; no public pages or automatic outbound.
- All existing tests (pricing 10/10, opportunity tests, SAM classifier 37/37) still pass.
- $0 recurring cost.

## Acceptance test additions
- **H. County-level FEMA declaration:** Event created, affected jurisdiction retained, NO fake Property, NO fake Project, NO Opportunity.
- **I. SPC report with published coordinates:** Event/source signal retains official coordinates, NO reverse-geocoded/fabricated property.
- **J. USGS earthquake:** official point geometry retained, magnitude retained, place description retained, NO Property created merely from place description.
- **K. NIFC wildfire perimeter:** official polygon/perimeter retained or safely referenced, NO individual properties manufactured.
- **L. Event update:** same Event updated from authoritative source ID, no duplicate Event, change provenance retained.

## Stop condition
After the five federal adapters are implemented and controlled real-data samples are run, STOP and report:
- events fetched by adapter
- events retained
- event types
- geographic coverage
- geometry coverage
- updates/deduplication
- potential C4 service relevance distribution
- Properties created
- Projects created
- Companies created
- Contacts created
- Opportunities created

For event-only feeds, zero for those entity/opportunity counts may be the correct result.

Also report:
- false-positive/noise patterns
- API/feed reliability
- recommended sync cadence per adapter
- request/data volume
- acceptance-test results
- regression results
- new recurring cost

Do not proceed to state/local recovery feeds, parcel intersection, permit expansion, enrichment, or outreach until approved.
