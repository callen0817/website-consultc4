# Phase 5C — Recovery Intelligence

## Goal
Add official, free disaster and recovery feeds as **Event signals** inside the existing entity architecture (Property, Project, Company, Contact, Event, Signal). Events are triggers and context, not leads or opportunities by themselves. They create Signals that can link to Places, Projects, Companies, and eventually help C4 decide where to focus outbound effort.

## Scope
- **In scope:** ingest, normalize, classify, and link recovery-related events from U.S. federal and state sources.
- **Out of scope (for 5C):** SAM.gov work (5B, on hold), permit expansion (5D), marketplace enrichment, automatic outbound, binding proposals, website changes, paid data providers, scraped or unofficial sources.

## Sources to evaluate (official / free only)
1. **NOAA Storm Prediction Center (SPC)** — tornado, wind, hail outlooks and storm reports.
2. **NOAA National Hurricane Center (NHC)** — tropical cyclone forecasts, advisories, storm track geometry.
3. **FEMA** — disaster declarations, incident reporting (open data sets).
4. **NIFC** — National Interagency Fire Center wildfire incident data.
5. **USGS** — earthquake notifications, event feed.
6. **State / local equivalents** if a clear, stable, no-cost API exists (e.g., Cal OES, Florida DEM) — only after federal sources are working.

## What we already have
- `intel_events` table with event_type, official_name, source, source_event_id, source_url, starts_at/ends_at, affected_jurisdictions, geometry_note, severity, magnitude, declaration_status.
- `intel_signal_links` table linking `opportunity_signals` to Property/Project/Company via `OCCURS_AT`, `EVIDENCE_FOR`, `NAMES_COMPANY`.
- Staff-only admin views: Entities list, entity detail, signal history.
- Source adapter pattern from permit sync and SAM sync.

## Proposed implementation

### 1. New source row: `recovery-intelligence`
- `opportunity_sources.slug = "recovery-intelligence"`
- `category = "recovery"`, `provider_kind = "official-feed"`, `status = "AVAILABLE"`
- Config JSON listing enabled adapters, default request budget, and freshness windows.

### 2. New edge function: `recovery-sync`
- Auth: `x-c4-ingest-token` or staff JWT (same as `permit-sync` / `sam-sync`).
- Body options: `{ adapter?: "spc|nhc|fema|nifc|usgs", windowDays?: number, dryRun?: boolean, limit?: number }`.
- Fetches only documented public endpoints; no scraping.
- Returns summary + preview; writes only when `dryRun: false`.
- Bounded requests per run; no recurring scheduling inside the function.

### 3. Adapter modules: `supabase/functions/_shared/recovery-adapters.ts`
One adapter per source family. Responsibilities:
- Fetch raw events from the official feed.
- Normalize to a common `RecoveryEvent` shape:
  - `source_event_id`
  - `event_type` (e.g., `tornado`, `hurricane`, `flood`, `wildfire`, `earthquake`, `severe_storm`)
  - `official_name`
  - `source_url`
  - `starts_at` / `ends_at` (when published)
  - `affected_jurisdictions` (array of `{ name, state, county?, fips? }`)
  - `geometry_note` (human summary; no fabricated coordinates)
  - `severity` and `magnitude` when explicitly provided
  - `declaration_status` (e.g., `declared`, `active`, `watch`, `warning`, `post-event`)
- Extract place names conservatively; **never geocode or invent coordinates**.

### 4. Entity creation rules
- **Event** (`intel_events`): one row per normalized official event, keyed by `source_event_id`.
- **Property** (`intel_properties`): only when a real address, place name, or jurisdiction is supplied by the source. Normalize address text; leave coordinates blank unless the source explicitly publishes them.
- **Project** (`intel_projects`): only for declared disasters with a clear reconstruction/facilities scope, marked `project_type = "recovery"`. Never invent construction value or size.
- **Company/Contact**: not created from event feeds unless the source explicitly names an owner, agency contact, or contractor.
- **Signal** (`opportunity_signals`):
  - `source = "recovery-intelligence"`
  - `trigger` = event type / adapter name
  - `trigger_slug` = event_type
  - `signal_type` = `EVENT`
  - `intent_strength` = `EVENT_SIGNAL` (per your taxonomy)
  - `summary` = concise human-readable event summary
  - `metadata` = raw normalized fields
- **Signal links** (`intel_signal_links`):
  - `OCCURS_AT` → Property (when place exists)
  - `EVIDENCE_FOR` → Project (when declared recovery project exists)

### 5. Classification / prioritization
- Events do not receive a HIGH/STRONG priority automatically.
- A recovery event becomes useful context when combined with:
  - a known C4 account or property,
  - a concurrent permit or federal notice,
  - a declared disaster with reconstruction funding.
- The existing `opportunities` table can reference an `intel_event_id` if a human later promotes the signal.

### 6. Freshness and provenance
- Store `retrieved_at` on every signal.
- Track source health in `permit_sync_runs` (reuse table for sync runs, or add a dedicated run log if preferred).
- Deduplicate by `source_event_id` + adapter; update severity/status on re-sync.

### 7. Admin views
- Add **Recovery** tab to `/admin` shell nav between **Federal** and **Entities**.
- New page `/admin/recovery` showing:
  - adapter cards (SPC, NHC, FEMA, NIFC, USGS) with last sync, status, event counts,
  - run/preview buttons per adapter (bounded),
  - event list: type, name, jurisdictions, severity, declaration status, linked properties/projects, signal count,
  - link to `/admin/entities` to see linked places.

### 8. Acceptance criteria
- At least two adapters fetch real events and normalize correctly.
- Events are deduplicated and updated on re-sync.
- Zero fabricated properties, projects, companies, contacts, sizes, or values.
- Staff-only access; no public pages or automatic outbound.
- All existing tests (pricing 10/10, opportunity tests, SAM classifier 37/37) still pass.
- $0 recurring cost.

## Suggested first adapters
Start with **SPC storm reports** and **USGS earthquakes** because they are small, stable JSON feeds with clear event IDs and place names. Add NHC and FEMA next. NIFC last (larger seasonal data, more complex geometry).

## What I need from you before building
1. Confirm the scope and source priority above.
2. Confirm we should reuse `permit_sync_runs` for recovery sync run logs, or create a new `recovery_sync_runs` table.
3. Confirm whether to store raw source payload in signal metadata (yes/no).
4. Any specific state/local feeds you want included now, or stick to federal sources first?
