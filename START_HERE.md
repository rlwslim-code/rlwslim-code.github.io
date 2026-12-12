# GRIM — Classic Glass + Launch Pricing, Audited Preview

**12 December audit:** Start with [AUDIT_RESULTS.md](AUDIT_RESULTS.md) and the included TEST_RESULTS.txt. This corrected full archive supersedes the original preview source. The original notes below are retained for context; the new audit results supersede their previous test limitations. Use CHANGED_FILES_AUDIT.txt for changes relative to the uploaded archive.


**Prepared from:** `GRIM_FASHION_HOUSE_V1.0_PREVIEW(1).zip` supplied by the owner on 8 December 2026.
**Source identifier in supplied archive:** `a25e754411bcaeee3bcd29d693f623d45609f1ff`.

This is a **preview-only source update**, **not** a production deployment or a payment certification. It preserves the original GRIM assets, four concept collections, account and checkout files, Paystack and wallet integrations, and the existing database schema. No customer or financial data is included or modified.

## Changes
- Existing Bloodline × Abyss glass canvas retained exactly; added restrained tactile sheen, subtle press bloom, and more polished component depth. Respects reduced-motion settings.
- Added **GRIM Admin → Launch & Pricing** (`/grim-admin/pricing.html`), with published/introductory/wholesale pricebook (seven garment categories), optional launch window, and an explicit activation switch.
- Pricing is resolved **server-side** for `/api/products`, legacy payment lookups, and Checkout 2.0's Supabase-backed catalog. Existing product database prices remain authoritative **until the new pricebook is enabled** from Admin. The storefront only displays crossed-out retail prices if the server says a launch offer is currently active. Wholesale prices stay admin-only and are not used for public checkout.
- Legacy storefront no longer advertises old fallback prices to customers if `/api/products` is unreachable; it displays a catalogue unavailable status.
- Replaced the unverified Store Settings toggles in Admin with links to operational product, pricing, and shipping screens. Advanced push broadcast is collapsed, with no misleading “LIVE” label. Existing controls remain in source for later functional audit.
- Changed homepage and shop masthead copy from `PREORDER` to `FIRST COLLECTION`; new concept collections are still clearly marked as previews, not sellable stock.

## Deployment from iPhone (manual GitHub workflow)
1. Keep the original archive and your current Vercel Production deployment as rollback points.
2. **Do not overwrite main or deploy this ZIP to Production yet.** Compare the supplied preview source against the *actual currently-promoted production commit*. This ZIP is not proof that both are identical.
3. On a new GitHub branch based on the matching source, copy `launch/GRIM_STORE_RETAIL_V5_1/` into the same path (no separate patch ZIP is provided in this release).
4. Ensure Vercel project root is `launch/GRIM_STORE_RETAIL_V5_1`, and deploy to a Preview with an **isolated** Supabase and test Paystack configuration; never share live secrets.
5. The Pricing Admin route reads the `grim_settings` table. If that table does not exist in the **test** database, review `sql/20261208_grim_pricing_settings_REVIEW.sql` and apply it there only. It contains **no product UPDATE** or payment mutations. The audit also enables RLS and restricts browser role grants, so review existing table access before applying it.
6. In the Preview Admin, go to **Launch & Pricing**, check current prices, and *explicitly activate* the new pricebook. Leave launch offers OFF until you want the launch promotion active; if enabling, set start/end in your local timezone.
7. Test storefront prices against Checkout 2.0, cart totals, Paystack test card and test bank-transfer flows, wallet test account balances, order receipts, shipping quote/manual fallback, expired promotion, and admin logout/session permissions.
8. Separately reconcile the two pre-launch paid orders (white tee ₦28,000; pink armless ₦25,000) against actual payment receipts and specific size/color inventory. **Do not create duplicate charges**. This update does not automatically import or deduct old offline sales.
9. Promote only after complete live-environment review and owner approval. The pricebook defaults to **OFF** everywhere, protecting the current product prices before admin activation.

## Pricebook
| Type | Retail | Launch | Wholesale reference |
|---|---:|---:|---:|
| T-shirt | ₦28,000 | ₦25,000 | ₦24,000 |
| Hoodie | ₦48,000 | ₦45,000 | ₦42,000 |
| Sweat jacket | ₦35,000 | ₦32,000 | ₦30,000 |
| Cap | ₦18,000 | ₦16,000 | ₦15,000 |
| Armless | ₦25,000 | ₦20,000 | ₦20,000 |
| Beanie | ₦18,000 | ₦16,000 | ₦15,000 |
| Complete outfit | ₦105,000 | ₦100,000 | ₦95,000 |

**Important:** The pricebook applies to **all existing `products.type` entries recognized as these garment categories**. Verify mapping before enabling; intentionally special/luxury items need separate approved pricing (or remain unmanaged by the category pricebook).

## What has been tested
- `npm run check`: syntax verified on 91 project JS files.
- `node --test tests/checkout2/grim-pricing.test.cjs tests/checkout2/catalog.test.cjs tests/checkout2/security.test.cjs`: **44/44 passed**.
- The larger full-server smoke suite could not start because this archive does not contain installed runtime packages and the attempt to install them here timed out. This does not indicate that payments were tested or verified. The original uploaded archive's own release note had prior browser success for collection pages, but also documented checkout/browser and order-history/email test limitations.

## Known limits
- No live Paystack, wallet, Shipbubble, or bank transfer transactions were executed. Existing payment and delivery configuration may still have blockers.
- Real inventory by design, size and color is not yet verified; no automatic stock adjustments were added.
- Concept-only collections ETERNAL, ECLIPSE, NEXUS and IGNIS are unchanged and must not be represented as ready-to-ship inventory.
- An active launch period automatically expires server-side; it does not retroactively alter the original amount of already-initiated payments.
