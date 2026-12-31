# C4 project explorer

## Review the experience

- Open `/projects` for the public globe. Drag to rotate, zoom with the wheel or controls and select a pin. The six blue pins are city-level dispatch origins. Existing case studies have their own pages under `/work` or `/projects/:slug`.
- Select Biscayne House for the interactive two-story sample. Switch floors and compare the scan with the model, plans, overhead views and the PDF set. The 3D walk has model, rendered and sample splat modes. Offline beta exports only this sample. It does not package client data.
- Open `/scan` for a draft. Try Miami, San Francisco, Chicago or Philadelphia. Use a US street address or decimal latitude and longitude for site-specific estimates. Viewing or printing a draft does not submit a lead or collect money.
- Use the client login with a confirmed email. On a signed-in submission, the server associates only the newly created lead if the confirmed email matches. For guests or existing projects, verified staff can grant or revoke membership in Lead Detail. Use a separately access-controlled HTTPS viewer link for private files. Never put private models, addresses, credentials or signed links in public assets.
- The signed-in list combines public work and explicit client assignments. Pending is gold, won or active is green, lost is red for 24 hours and completed or archived is gray. A lead without coordinates can be listed without a pin. Changing an account email invalidates access.

## Pricing and travel assumptions

The browser and Worker share `public/c4/pricing.mjs`. The Worker geocodes the site and recomputes the submitted price. A change requires the client to review the new total.

- A single crew covers the selected capture services at $2,000 per day in half-day increments. Allow one year of hosting for a NavVis or Matterport tour. Modeling costs $0.75 per square foot and the schedule rounds up to whole weeks of 2,000 square feet.
- Remote modeling has no travel charge. Field jobs use the nearest office by one-way radial distance. The fee is $0 through 50 miles, $500 over 50 through 100 and $1,000 over 100. The return trip and the transport mode add no separate mileage fee.
- A two-hour drive triggers a rail or flight suggestion. Routes are illustrative. A flight over 550 miles, a missing gateway, a transfer over 50 miles or rail over 200 miles adds one day at the same day rate. Confirm actual access, times and fares before issuing a proposal.
- Administration adds 15% of the subtotal. The deposit is 15% of the resulting total and counts toward payment. Drafts use the existing approved terms when available after submission. This workflow neither sends a proposal nor charges a card.

## Before release

1. Run `node --test scripts/project-studio-tests.mjs` and the repository's `build` script. The build regenerates Worker handlers. Check the prerendered home, services, project pages and campaign routes.
2. Validate `supabase/migrations/20261230231500_client_projects.sql` in staging and apply it before deploying the Worker and UI together. Use the existing Supabase Auth configuration with email confirmation enabled. Check the auth redirect URL for the target environment. Keep the service role in the Worker.
3. The same-origin location endpoint sends street lookups to the US Census geocoder. Optional Worker setting `C4_ROUTING_URL` accepts an HTTPS OSRM-compatible origin. It receives coordinates for nearby routes. Without it, or on failure, travel time is estimated. Confirm third-party lookup settings before accepting sensitive sites.
4. In staging, test signed-out and signed-in intake, review the saved totals and verify two unrelated accounts cannot see each other's sites. Test staff assignment, revocation, changes of status, logout and an email change. Use test data. Production builds use the site's pinned Supabase project.
5. Check phone and desktop layouts, fullscreen and offline replay. Test immersive mode over HTTPS on a supported WebXR headset. Standard fullscreen is available when immersive VR is unavailable.

The viewer uses the C4 mark from `src/assets/logo.png` and the existing dark panel, gold and white palette. Keep `public/c4/logo-white.png` in sync with the site asset. All sample assets are served from `public/c4/`. Globe geography uses Natural Earth data.
