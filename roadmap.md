# Roadmap

- [ ] Audit internal profitability math before the next economics change: the reported $51,105 gross contribution exceeds the $50,500 customer basis for the 40,000 SF Miami Scan+BIM example.
- [x] Phase 5A — entity foundation (property, project, company, contact, event, relationships, freshness, provenance) with the 220 real permit records migrated.
- [x] Phase 5B — federal procurement connector built, classifier tested (37/37), 373 real notices retained and scored. No recurring sync enabled.
- [ ] Phase 5B — WAITING FOR SAM REGISTRATION. Hydration of the 193 open candidate descriptions is blocked by the 10-request/day basic API limit. On hold until the submitted SAM.gov entity registration activates the higher daily allowance.
- [x] Phase 5C — recovery intelligence (SPC, USGS, NHC, FEMA, NIFC) creating Events, not opportunities. 108 real events, all acceptance tests pass, 0 fake entities.
- [ ] FEMA GIS enhancement (deferred, not an architectural assumption): the OpenFEMA declaration adapter stores jurisdiction/FIPS metadata only, but FEMA's official GIS services expose designated-county polygon layers (FIPS + declaration/designation attributes, incl. Individual Assistance vs Public Assistance categories, GeoJSON-capable). May later supply official affected-area geometry for spatial intersection with real properties.
- [ ] Phase 5D — permit expansion (NYC, LA) + cross-signal compounding (event ∩ permit geography, repeated-company account patterns). Plan pending review.
