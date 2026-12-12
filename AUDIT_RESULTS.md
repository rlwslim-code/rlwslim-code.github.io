# GRIM — corrected Classic Glass launch preview
Audit date: 12 December 2026

## Release scope
Input: GRIM_Classic_Glass_Launch_Update_FULL_PREVIEW(1).zip, verified ZIP CRC and SHA-256:
2ae744113f88cfa4138ff5cd7fb9cec9b3a0068eb7bf533cfb48cc07f811db5b.

This is a full source archive retaining the original project root `launch/GRIM_STORE_RETAIL_V5_1/`. The input archive was not changed. No live deployment, GitHub commit, live database modification, actual provider transaction, or actual email send was performed. Assets, logos, existing collection visual identities, approved pricebook defaults, feature flags, and payment provider contracts were retained. ETERNAL, ECLIPSE, NEXUS and IGNIS remain concept-only; LEGACY remains the sellable collection.

## Verified defects repaired
- Saved bag: initial fallback catalog dropped unknown/new product IDs before the server responded, and a failed catalog fetch erased the saved bag. The bag now hydrates from authoritative products only after a successful response; temporary failures preserve saved lines and show a recovery message.
- Catalog integrity: a configured Supabase catalog returning zero products could silently substitute old seeded products. Empty responses are now authoritative; DB errors return 503 rather than presenting local seed prices. Local no-DB development retains its original seed behavior.
- Pricing: intermittent settings failures could silently fall back to default/live database prices or indefinitely use stale settings. Unexpected read failures now fail closed. A missing optional pricing table is compatible with an older installation and leaves the pricebook OFF, unless an active configuration was already cached. Checkout catalog reads force a fresh configuration and use a consistent evaluation time per cart. Legacy checkout uses a price snapshot; original signed payment verification no longer requires catalog availability.
- Admin: pricing input accepted arbitrary whole naira on the server, but the UI rejected valid prices not divisible by 1,000. The field now accepts whole naira, while server limits and retail/launch/wholesale checks remain. Internal database error text is not sent to admin pricing API clients.
- Wholesale privacy: optional pricing schema now explicitly enables RLS and revokes anon/authenticated table access. The public pricing response excludes wholesale. **Review existing settings table grants/policies before applying the SQL to any database.** No SQL was run on a remote DB.
- Storefront catalog and bag escape database-controlled product labels and image attributes; numeric IDs are normalized before rendering inline controls.
- Browser cache versions updated on pages loading the changed storefront/admin scripts.
- Test fixtures updated, not production order history/email logic: order-history fixture now exercises verified session email -> account -> profile ownership; email test checks the current Resend configuration helper; checkout browser test now actually advances through the four-step wizard and uses the current Verify Payment button. Browser tests block non-local network requests.

## Reproduction
From the project root, on an isolated environment:
```sh
npm ci
npm run test:release
```
The test command runs syntax validation, all Node tests, the checkout browser scenario, and the collection/pricing browser scenario. It uses simulated providers, local Express fixtures, PGlite database functions and bundled Chromium. No provider credentials are required. Tested using Node 24.24.0, npm 11.21.3, Playwright 1.64.0 and bundled Chromium 153. Project deployment engine remains Node 22.x; run the suite under the actual deployment runtime before promotion.

## Acceptance results
See TEST_RESULTS.txt for the final command output.

| Check | Result |
|---|---|
| Source JS syntax | 91 checked, pass |
| Node regression tests | 199 passed, zero failed |
| Checkout browser test | 18 checks passed |
| Collection / pricing browser test | 80 checks passed across 390px and 1440px |
| ZIP integrity | CRC validated before delivery |

### Collection browser coverage
- LEGACY: selected navigation and original Liquid Glass canvas present, mobile/desktop width check.
- ETERNAL: collection navigation, gallery/hero image load, floral burst renders alternating tree and lily artworks, effects toggle, interactive gallery dialog.
- ECLIPSE: navigation, artwork, liquid effect, selectable palette, effects toggle and gallery dialog.
- NEXUS: navigation, artwork, angular motion effect, toggle and gallery dialog.
- IGNIS: navigation, artwork, flame effect, toggle and gallery dialog.
- Shared bag: newly introduced fixture product persisted through navigation and a simulated temporary catalog outage.
- Admin: signed-out UI denied; authenticated fixture can activate pricebook, edit launch price, save, observe correct runtime checkout catalog kobo price and storefront promotional display; disable restores database price. Additional Node tests cover session/origin, sale start/end and settings persistence, error conditions, table role grants and public wholesale privacy.

### Checkout/payment local coverage
- Checkout wizard, saved addresses, mobile layout, courier quote and selection, invalidation after address edit, wallet test-balance debit and receipt, checkout from the storefront, interrupted card recovery and sign-in callback, no duplicate cart removal.
- Node suites cover Paystack initialization/verification, exact amount/currency/owner checks, card and bank transfer feature gates, wallet and duplicate-payment handling, shipping quote binding/expiry, manual quote paths and database order recording. The provider and customer data are synthetic, not actual Paystack/Supabase services.
- The production feature-gating and preview-isolation tests passed. No flags were activated in live production.

## Outstanding environment tests — release hold
1. Match actual current production commit/project root and establish a rollback branch from the owner’s live deployment.
2. Run the release suite on Node 22 in the intended Vercel Preview. Verify preview variables reference a separate test Supabase, stable session secret, Paystack test keys and test-only shipping configuration, without sharing secret values.
3. Review existing schema, RLS and grants; apply the pricebook review SQL in the isolated database if appropriate. Verify the production schema and existing site controls are compatible before considering production changes. Verify all real product category mappings and inventory, including separate premium collection prices when those collections become sellable.
4. Test real admin sign-in, session expiry/logout, pricebook persistence between Vercel instances, sale scheduling in the merchant's local timezone, retail and launch quote consistency and public wholesale privacy.
5. On isolated Preview, complete a Paystack test card redirect/callback and test bank transfer (if supported/enabled by merchant), signed webhook delivery, verification and exact receipt reconciliation. Test wallet funding separately if part of the merchant setup and wallet debit against isolated ledger. Verify interrupted, declined and duplicate transactions. No live payment readiness certification has been made.
6. Test Shipbubble credentials, sender/parcel measurements, actual courier quote, manual quote approval and payment, shipping selection expiration, real order recording, inventory deductions, account order history and email delivery against isolated systems.
7. Reconcile offline paid orders and inventory independently; do not duplicate charges. Review desktop/mobile devices and owner artwork before publish. Keep concept designs labeled as previews until approved and in stock.
8. Only after all above pass, owner may approve production rollout. Do not auto-deploy this archive.

This audit is a tested preview source release, not a claim that the production merchant account, provider credentials, database schema or inventory are ready.
