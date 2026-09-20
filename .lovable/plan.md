# C4 Acquisition Engine v1 — final three phases

Scope: 5E DMV Intelligence → 5F Action Packages & Draft Outreach → 5G Action Priority & Outcome Tracking. ATTOM/property transactions stay out. SAM stays on hold until registration activates.

---

## 5E — DMV Intelligence

**Source investigation order (official/free machine access only, no scraping):**
1. Washington DC — Open Data / ArcGIS FeatureServer building-permit layer
2. Montgomery County MD — commercial, residential, electrical permits, demolition
3. Prince George's County MD — residential & commercial permits (2013→), attribution/disclaimer preserved
4. Fairfax County VA — PLUS Building Records FeatureServer, plus parcel geometry (PIN) and building geometry

Arlington, Alexandria, Loudoun investigated afterward; any jurisdiction without a stable documented endpoint is reported as **NO APPROVED CONNECTOR** and never scraped.

**Per source:** registry row in `opportunity_sources`, one normalizer in the existing adapter layer, controlled dry-run sample, then a real-write sample (limit 100–200) through the existing bounded-batch writer. Report examined / retained / HIGH-MED-LOW-irrelevant / entities created / identifier, coordinate, SF and participant coverage / dedupe results / spatial eligibility tiers.

**Fairfax parcel geometry:** where Fairfax publishes official parcel or building geometry keyed to a PIN already stored on the property, hydrate it as authoritative geometry and upgrade `SPATIAL_MATCH_PENDING → READY`. No geocoding, no derived coordinates, provenance recorded.

**Service territory (new, admin-configurable):**
- New `service_territories` table: name, market label, base city, center coordinates, radius miles, capture tier (covered / travel-required), active flag, notes.
- Seeded with existing markets plus a DC-technician territory; radius is a stored setting, never hard-coded.
- A property inside an active territory radius (coordinates required — identifier-only properties stay undetermined) is flagged covered-market capture; that flag feeds pricing, not a new pricing rule. Existing approved pricing constants are unchanged.
- Admin screen to view and edit territories.

## 5F — Opportunity Action Layer

**Deterministic qualification first** — an opportunity becomes *actionable* from stored evidence only (relevance, service match, freshness, coverage, contactability). Non-actionable records never consume an AI call.

**Action Package** per actionable opportunity/lead, stored and re-derivable:
- why it matters (evidence summary from existing signals/compounds)
- who appears involved (companies/contacts already retained)
- recommended service + capture method (existing recommendation engine)
- pricing block, from the **existing authoritative pricing engine** — no second pricing path:
  - `CALCULATED` — price + customer range + basis line
  - `NEEDS INFORMATION` — what is known, likely service, and exactly what is missing (e.g. building SF)
  - `MANUAL REVIEW` — outside deterministic rules
- suggested recipient
- draft outreach message
- recommended next action

**Draft outreach:** generated server-side through the Lovable AI gateway, prompted with retained facts only. Hard rules in the prompt and in review: no invented need, no claim C4 knows they are bidding, no invented building condition, no invented prices. Status flow stays `AI DRAFTED → C4 REVIEW → EDIT/APPROVE → READY TO SEND`. **No send action in this phase.** Leads get the same package.

## 5G — Action Priority & Outcome Tracking

**Normalized action timing** derived from each source's own date (SAM response deadline, permit filing/issue, lead target date, quote expiry, event date): `OVERDUE / TODAY / NEXT 3 DAYS / NEXT 7 DAYS / NEXT 30 DAYS / NO KNOWN DEADLINE`.

**Next Best Action** (categorical, deterministic): `REVIEW NOW, CALL, EMAIL, PRICE, FIND CONTACT, WAIT, WATCH, NO ACTION`.

**Work queue** at /admin: sort and filter independently by priority, deadline, freshness, calculable C4 value, service, market, contactability, evidence strength, draft status, pricing status. No new composite magic score — existing HIGH/MEDIUM/LOW and compound reasons are preserved.

**Outcome tracking:** record real outcomes (contacted, replied, quoted, won, lost, with reason) against opportunities/leads, and a source-performance view: opportunities produced, contacted, won, revenue, by source / service / market / evidence type. Reporting only — calibrated numerical scoring stays deferred until enough real outcomes exist.

---

## Technical notes

- New migrations for `service_territories`, action-package fields, outcome records; every new public table gets GRANTs plus staff/admin RLS.
- DMV adapters reuse `permit-adapters.ts` normalizers, `permit-classify.ts`, and the bounded-batch `permit-writer.ts` unchanged — dedupe, provenance, identifiers, spatial eligibility rules untouched.
- Draft generation runs in an edge function using the Lovable AI gateway; no per-record AI calls for non-qualified records; drafts stored, regenerable.
- Regression suite re-run each phase: pricing 10/10, opportunity suite, SAM 37/37, permit/entity/recovery checks.
- Still excluded: recurring sync, ATTOM, geocoding, enrichment, automatic sending, SAM hydration, calibrated scoring.
