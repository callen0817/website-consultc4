# Phase 5D — Permit Expansion + Cross-Signal Compounding

## Objective

Not "fix NYC/LA connectors." Two coupled goals:

1. **Permit expansion** — bring NYC and LA (and re-attempt Atlanta) permit/public-record sources into the entity layer, same discipline as Miami/Houston.
2. **Cross-signal compounding** — make the free datasets we already own interact: EVENT × PERMIT × PROPERTY × COMPANY → explainable compound evidence that raises PROJECT / ACCOUNT priority. No new paid sources (ATTOM deferred until after 5D).

## Current state (inputs)

- 220 real permit Opportunities (177 Miami, 43 Houston) + 337 signals
- 220 Properties, 220 Projects, 166 Companies, 166 aliases, 178 company–project links
- 108 recovery Events with official geometry (USGS 50, SPC 32, NIFC 20 perimeters, FEMA 5 jurisdiction-only, NHC 1)
- 373 SAM notices held (5B on hold, untouched)
- Vocabulary: `OCCURS_AT` (signal→property), `EVIDENCE_FOR` (signal→project), `NAMES_COMPANY` (signal→company); `event_signal_links` mirrors this for events

## Part 1 — Permit source expansion

- Re-attempt **NYC** (previously HTTP 503) and **LA** (previously 503); investigate **Atlanta** (no live API found last time — re-verify, document outcome either way).
- Official/free public endpoints only; no scraping, no paid providers, $0 recurring.
- Same adapter contract as Miami/Houston: provenance fields (`source`, `source_agency`, `source_dataset`, `source_record_id`, `source_url`, `permit_*`), conservative classification, value ranges, no invented SF/participants/contacts.
- New permits flow through the existing entity path: Property (real address only), Project (actual work only), Company links from actual evidence.
- Each adapter gets a controlled real-data sample run with a `permit_sync_runs` record; report per-source counts before any scheduling. No automatic recurring sync.

## Part 2 — Cross-signal compounding

New deterministic, explainable layer. It **never modifies source facts** — it derives separate compound evidence from them.

**Compound rule set (initial, all transparent with reasons stored):**

1. **Event ∩ Permit geography** — a fresh permit whose Property point falls inside (or within a stated buffer of) a recent recovery Event's official geometry, where the permit category matches the event's service relevance (e.g., roof permit inside hail swath; structural permit inside earthquake radius). Uses only stored official geometry + geocoded coordinates already on real permit Properties. Never geocodes or manufactures coordinates; permits without coordinates simply can't compound — that's recorded, not guessed around.
2. **Repeated-company pattern** — the same Company linked to N+ affected Properties/Projects within one Event's footprint/timeframe → account-level signal (e.g., roofing company across 12 hail-affected properties).
3. **Priority combination** — compound evidence raises Project/Account priority scores additively with stored reasons (intent, freshness, service fit, evidence count, account value, contactability). Base signal scores unchanged.

**Storage:**

- Compound results stored as their own signal/link records with `link_method: COMPOUND_DERIVED` (or equivalent), full `match_basis` text, and references to the exact underlying signal/event IDs — fully traceable, deletable without touching source data.
- Compound signals still never create Opportunities automatically. They surface in admin as prioritized account/project intelligence; any outreach remains draft-only, C4-approved.

**Admin surface:**

- Compound-evidence section on Entity Explorer detail pages: "COMPOUND EVIDENCE — derived from: [event + permit + company links]" with plain-language reasons. Zero is acceptable and shown as zero.
- A compounding run log (per-run counts: pairs examined, compounds created, skipped-no-geometry, etc.) — reusing the sync-run pattern, not inventing a hidden process.

## Explicitly NOT in 5D

- No ATTOM / property-sales data, no enrichment, no outreach, no website changes
- No recurring syncs of any kind
- No fuzzy cross-source event merging (NHC + FEMA identity still deferred)
- No FEMA GIS polygon hydration (recorded as deferred enhancement on the roadmap)
- No changes to 5B/SAM (still WAITING FOR SAM REGISTRATION)
- No automatic Opportunity creation from compound evidence

## Acceptance tests

- M. NYC/LA(/Atlanta) adapters: real-data sample, provenance complete, zero fabricated fields, dedupe clean on re-run.
- N. Compounding: synthetic fixture (known hail event + known in-footprint roof permits + repeat company) produces the expected compound records with correct reasons; out-of-footprint and coordinate-less permits correctly excluded.
- O. Re-run safety: compounding is idempotent (re-run updates in place, no duplicates).
- P. Isolation: deleting source events/permits removes derived compounds; source facts never mutated by compounding.
- Q. All existing suites still pass: pricing 10/10, opportunity tests, SAM 37/37, 220 permits intact, 108 events intact.

## Cost / budget

$0 recurring. NYC/LA/Atlanta are free public endpoints. Compounding runs on-demand from admin, bounded batch sizes.

## Stop condition

Stop after: adapters sampled, compounding verified against real Miami/Houston permits × real recovery events, tests M–Q pass, results reported. No scheduling, no ATTOM, no outreach until approved.
