# DigitalHood Marketplace — Remediation State

> **Single source of truth for the ongoing storefront SEO, catalogue quality and marketplace reliability programme.**
> Update this file at every implementation checkpoint. Do not mark an issue DONE solely because a commit exists or a crawler stopped reporting it.

**Last updated:** 2026-12-11 (Africa/Lusaka)  
**Production storefront:** https://store.digitalhood.info  
**Repository:** https://github.com/digitalhood2023-cpu/digitalhood-storefront  
**Initial implementation PR:** https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/77  
**Baseline sources:** User-supplied `DigitalHood_SEO_Audit_2026-12-07.pdf` (Semrush, 100-page sample) and 2026-12-09 Screaming Frog exports `internal_all.csv`, `indexability.csv`, `pagination_all.csv`, `issues_overview_report.csv`. These are different crawls; do not merge their counts or claim they measure Google indexing.

## Rules for updating the state

- **OPEN:** observed issue, no validated fix. **IN_PR:** code committed for review, not yet merged. **MERGED_UNVERIFIED:** merged to main, awaiting deployment/real-world acceptance. **DONE:** deployed, tests and live checks passed. **NEEDS_DECISION:** business/legal/operational direction required. **MONITOR:** intentional or crawler-specific; confirm periodically.
- For every task, record evidence, exact paths, PR/commit, owner and verification date. Preserve earlier findings; do not rewrite historical baselines.
- Do not change payment processing, shipping/returns promises, seller stock, public customer data, robots policies, or live infrastructure solely to quiet an SEO warning.
- The `main` branch may auto-deploy. Use CI and stage/rollback checks for any changes that affect customer buying flows.
- Before saying "all fixed", complete live verification, Search Console validation, mobile performance measurements, fulfilment checks and a fresh full crawl.

## Baseline (2026-12-09 crawl exports)

- **311** crawled URLs; **179** marked indexable by the crawler and **132** non-indexable. Of the 132, **106** were Lite URLs intentionally excluded from indexing.
- **34** category URLs in the export; **24** used the generic homepage title and H1 in initial HTML; 10 had dedicated initial metadata.
- The reported **single 4xx/404** was `/cdn-cgi/l/email-protection` (Cloudflare email obfuscation), not a broken product.
- Overview's 'URL contains a space' notice refers to a correctly percent-encoded contact-page query (`subject=Seller%20support`); treat as a crawler review item. Two missing-alt image findings still need detailed source/inlink identification.
- Semrush site-health baseline **75/100** from 2026-12-07 across 100 pages; separate from the 311-URL crawl and not a post-fix score.

## Fix register

| ID | Priority | Area / confirmed evidence | State | Owner / validation gate |
|---|---|---|---|---|
| DH-SEO-001 | P0 | 24 audited category URLs had generic initial metadata; some categories became rendered `noindex` with false 'Page not found'. | MERGED_UNVERIFIED | Storefront / CI, then live HTML + hydrated DOM on /category/screen-protectors, /category/chargers-2, /category/games and a negative-control invalid route. |
| DH-CAT-002 | P0 | Known test product URLs were reachable through both full and lean/numeric detail mappers. PR #80 adds missing lean-mapper guard and PR #84 returns true HTTP 404 for known test products (including aliases); live responses and historical order links still need validation. | MERGED_UNVERIFIED | Storefront / browse, direct slug, numeric ID, Lite, Merchant feed, sitemap and checkout handoff; avoid deleting test orders. |
| DH-CAT-003 | P1 | Supplier shortcode `[xlmodel]-[photo]-[0000]` leaks into original imports. PR #77 cleans display/feed; PR #83 adds read-only reviewer audit. WooCommerce source records still uncorrected. | MERGED_UNVERIFIED | Import/API + frontend / staged test products and identical clean text in HTML, JSON-LD, search, Lite and feeds. |
| DH-CAT-004 | P1 | Misclassification: Screen Protectors included cables/chargers and PC/Laptops an audio receiver. PR #83 can flag review candidates, but no original seller category assignments were changed. | OPEN | Catalogue merchandiser / review source taxonomy and mapping, correct seller assignments without broad destructive category changes. |
| DH-CAT-005 | P1 | Public product copy, compatibility, condition and photography inconsistent. PR #83 identifies candidate text/image/SKU gaps, not confirmed individual product defects. | OPEN | Catalogue + sellers / prioritized SKU checklist, accurate model and included items. |
| DH-POL-006 | P0 | Checkout helper `src/lib/shipping.ts` grants free delivery at subtotal >=K499, old marketing promised over K500 nationwide, and public shipping policy describes conditional charges. PR #78 removes unconditional *marketing copy* but does not change fees. | NEEDS_DECISION | Business/operations / verify checkout calculations, define eligibility, then align pages and checkout. Do not invent a delivery promise. |
| DH-POL-007 | P0 | Public change-of-mind seven-day returns text conflicts with previously requested defective-only policy. | NEEDS_DECISION | Business/legal / confirm lawful policy and existing promises, update all sources and merchant settings consistently. |
| DH-SEO-008 | P1 | Initial HTML vs hydrated SEO metadata and multi-H1 crawler warnings. PR #80 prevents transient 403/429/503/network errors from inducing client noindex, but original multi-H1/browser validity still requires live evidence. | MERGED_UNVERIFIED (transient SEO); OPEN (multi-H1/live comparison) | Storefront / compare initial, rendered, invalid routes; check hidden startup fallback before altering headings. |
| DH-SEO-009 | P1 | Sitemap accessible but Semrush reports missing/not crawlable. | OPEN | Infra/SEO / inspect crawler fetch, Cloudflare rules, sitemap content, GSC submission; do not remove a working sitemap. |
| DH-SEO-010 | P1 | Product schema exists on samples despite Semrush's zero-schema summary. | MONITOR | SEO / Rich Results Test, validated offer price/availability/variant canonical, no duplicate JSON-LD. |
| DH-SEO-011 | P1 | Broken link observations point to Cloudflare email-protection endpoint. | MONITOR | Infra/SEO / check real browser contact action, crawler user agent, email-obfuscation setting and inlinks. |
| DH-SEO-012 | P1 | Main shop/category pagination used JS-only buttons and server/browser canonicals collapsed `?page=N` to page one. PR #85 supplies real links and page-aware metadata, preserves page N across async category hydration, and noindexes faceted/search URLs. Initial page N HTML still lacks actual page N product listings until JS loads. | MERGED_UNVERIFIED (pagination links/canonical); OPEN (server-rendered listings/live evidence) | Storefront/SEO / CI passed; verify deployment, Googlebot rendering and actual product grids across pages, plus non-JS discovery. Avoid blanket canonical-to-page-one for genuine product pages. |
| DH-SEO-013 | P2 | The contact query's `subject=Seller%20support` is already percent-encoded; two missing-image-alt findings still require exact inlink sources. | OPEN (image alt); MONITOR (URL warning) | Content/SEO / fetch detailed image + inlink exports and correct only identified occurrences. |
| DH-SEO-014 | P2 | Cloudflare robots Content-Signal syntax flagged by crawler; /llms.txt parser notice. | MONITOR | Infra / verify Googlebot access, do not confuse unknown crawler token or llms.txt with core SEO. |
| DH-SEO-015 | P2 | Warnings: thin copy, duplicate titles, high HTML ratio, low unique links. | OPEN | Content + storefront / fix useful product/category content and taxonomy first, then recrawl. |
| DH-PERF-016 | P1 | No valid mobile CrUX/Lighthouse baseline from preceding audit (PageSpeed rate-limited). | OPEN | Frontend / LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75 mobile; establish actual baseline. |
| DH-PAY-017 | P1 | The isolated 2026-12-11 Node payments contract suite ran 839 tests (829 pass/0 fail/10 skip); live payment callbacks, real provider finality, idempotency under production load and customer journeys still require staging acceptance. | OPEN | Payments / staging replay + callback verification; do not assert an incident without evidence. |
| DH-STOCK-018 | P1 | Inventory authority and POS offline reservation/sync conflicts need integration acceptance tests. | OPEN | Inventory/POS / last-unit and replay tests per location. |
| DH-OPS-019 | P1 | Delivery, seller SLA, support-case flow and refunds need instrumented customer-journey baseline. | OPEN | Marketplace operations / measurable order-to-delivery and resolution checks. |
| DH-SEC-020 | P1 | CI flagged a `qs` advisory. The override and lock now pin patched 6.16.1; locked install/build passed, but remaining advisories require review. | MERGED_UNVERIFIED (qs patch) | Engineering / verify dependency tree, installed patched versions, production exposure and advisory remediation. |
| DH-GROW-021 | P2 | Search Console query/page coverage, local SEO and buyer-search tests underdeveloped. | OPEN | SEO/growth / GSC, GA4 and real stocked SKU ranking/checkout funnel evidence. |
| DH-SEC-022 | P1 | Baseline was 10 production npm advisories (1 moderate, 9 high) on 2026-12-11. PR #79 updates body-parser, follow-redirects, http-proxy-middleware, react-router-dom/router, ws and zod; locked npm install, build and `npm audit --omit=dev --audit-level=high` passed. | MERGED_UNVERIFIED | Engineering/security / verify deployed lockfile, re-audit production, repeat checks as advisories evolve. |
| DH-INFRA-023 | P0 | Public read-only GitHub runner storefront probe returned Cloudflare 403 on 8 URLs at 04:18:37 UTC; separate catalogue QA public GET on payments.digitalhood.info also returned HTTP 403 at 04:42:26 UTC. Does **not** establish that verified Googlebot is blocked. | OPEN | Cloudflare admin / Security Events around 2026-12-11 04:18:37 UTC, verified-bot/known-bot rules, challenge scope, bot score, sitemap crawl and Google Search Console URL Inspection. Do not disable blanket WAF protections. |
| DH-TRUST-024 | P1 | Homepage used five static customer testimonials with Unsplash portraits, labelled real customer reviews, without visible verified-review provenance. About/Features/Services also claimed 10K+ customers, unconditional free delivery, 24/7 support and blanket warranties. | MERGED_UNVERIFIED | Storefront / remove sample reviews from homepage, replace unsupported claims with accurate guidance, CI and browser tests passed; verify deployed page does not display sample testimonials or universal promises. |
| DH-TRUST-025 | P1 | Unknown seller-feedback text was hardcoded to '100% positive' for DigitalHood and 'New seller' for others on active shopping surfaces. PR #81 replaced these with a neutral fallback, retaining real API data. | MERGED_UNVERIFIED | Storefront / verify cart drawer, checkout, product cards and feedback APIs after deployment; genuine feedback remains priority. |
| DH-SEO-026 | P1 | Password recovery, order-complete, and temporary utility URLs were indexable in some initial/SPA markup. PR #80 adds server + browser noindex parity for /forgot-password, /reset-password, /order-complete, /seller-feedback, /seller-resolutions and /visual-search. | MERGED_UNVERIFIED | SEO / check actual HTTP X-Robots-Tag/HTML and rendered DOM after deployment, leave legitimate public policy pages indexable. |
| DH-SEC-027 | P0 | Payments backend audit on 2026-12-11 found **9 production dependency advisories (2 critical, 6 high, 1 moderate)**. PR #105 on `digitalhood-payments` patches body-parser, cross-spawn, follow-redirects, multer, nodemailer, proxy-addr, qs and sharp. Isolated npm ci/839-test suite/high-threshold audit passed with 0 vulnerabilities; all four PR CI jobs have now passed and PR #105 is merged into main (SHA a020aa5e3db7). | MERGED_UNVERIFIED | Payments engineering / full four-job CI passed; stage email/upload compatibility, verify deployed versions and re-audit after release. |
| DH-WOO-028 | P1 | Payments PR #105 disposable MariaDB/WooCommerce CI job failed loading `DigitalHood\\Variations\\Guard` after an early `wp_woocommerce_attribute_taxonomies` missing-table error; no live WooCommerce database was contacted. The disposable CI bootstrap was corrected to provision WooCommerce's early attribute table before activation; all four Payments CI jobs now pass on PR #105. | MERGED_UNVERIFIED (CI-only change; passing in isolated fixture) | Payments engineering / maintain isolated Woo tests in CI; confirm staging variation/category changes separately. No production Woo schema was modified. Do not infer production plugin outage. |
| DH-SEO-029 | P1 | The initial server-rendered HTML on `?page>=2` now has a unique heading but does not fetch actual requested product listings, while the hydrated React app displays the correct page. Non-JS crawlers and users may not discover these deeper product links. | OPEN | Storefront / plan bounded, public-only paginated SSR product links with API timeout/caching and failure safety. Add HTML snapshot tests for page N before calling deeper-page crawlability complete. |


## Merge checkpoint — 2026-12-11

- **PR #77 merged into main** as squash commit `6b2d5383da85a138e6945988d6b94d04eb181d2e`, from tested head `fbfb0ed6b5c978a0b76f5645bb6df705f546ab8d`.
- **Storefront verification:** [GitHub Actions run 48710090754](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48710090754), **success** (locked npm install, server syntax/tests, production build, critical-threshold dependency audit, rendered SEO smoke).
- **Order resolution browser acceptance:** [GitHub Actions run 48710090622](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48710090622), **success** (product/variations checks, production build and browser acceptance).
- **Security note:** the audit used `--audit-level=critical`, and still reported 1 moderate and 9 high findings. `qs` 6.16.0 was patched to 6.16.1 and no longer appeared; see DH-SEC-022.
- **Deployment still unverified:** GitHub source merge and CI do not confirm production runtime version, live Google rendering, reindexing, or purchase/stock results. Correct status is `MERGED_UNVERIFIED`.

## Continuation checkpoint — 2026-12-11

- **Security PR #79 MERGED:** [PR #79](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/79), squash SHA `7309aa86cac69a7832f43e80ac780e046b46f748`. Patched package set: `body-parser@2.4.0`, `follow-redirects@1.16.3`, `http-proxy-middleware@3.0.11`, `react-router-dom/react-router@7.18.7`, `ws@8.23.0`, `zod@4.6.7`. [Lockfile/test run 48711805374](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48711805374) and [final PR verification run 48712119821](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48712119821) passed. Critical **and high** severity production npm audit returned success in isolated CI; no claim about installed production state yet.
- **Trust-copy PR #78 MERGED:** [PR #78](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/78), squash SHA `0f89c95880f188f31b685b0f92a55e13e71d6f5c`. Removes unverified stock-photo testimonials and unsupported blanket customer-count, delivery, warranty, authenticity and support claims; no delivery fee or returns-rule change. [Storefront verification 48712073202](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48712073202) and [browser acceptance 48712073087](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48712073087) both completed **success**. Live deployment verification is still pending.
- **Read-only live probe:** [workflow run 48712232333](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48712232333) sent GET requests from a GitHub Actions runner around **2026-12-11 04:18:37 UTC**, receiving **HTTP 403 Cloudflare challenge** on '/', four categories, both known Lite test-product slugs and '/sitemap.xml'. It is not evidence of Googlebot blocking or of origin content failures. Live launch/SEO verification therefore remains inconclusive. Cloudflare WAF/security-event review is required. No firewall change or checkout write was made.
- **Cloudflare diagnostic runbook:** [`docs/runbooks/cloudflare-seo-crawler-validation.md`](./runbooks/cloudflare-seo-crawler-validation.md), committed on `main`. Read-only Cloudflare security-event and Search Console checks; no firewall or production configuration changed.
- **Shipping mismatch:** `src/lib/shipping.ts` sets fee to zero at **subtotal >= 499 ZMW**, while prior home copy said "over K500" nationwide and public policy says variable fees; do not silently redefine the shipping contract.
- **Safety:** Do not call this remediation fully finished until origin/page checks and commercial/operational acceptance gates pass.

## Implementation checkpoint / PR #77

**Branch:** `fix/seo-category-registry-2026-12-11`  
**Changes authored to date:**
1. Add 24 dedicated category entries and related links in `shared/storefrontInitialPages.js`; regression tests in `server/storefrontInitialContent.test.js`.
2. Block public Lite direct access to known test SKUs by slug, ID and normalized API response in `server/liteStorefront.js`; regression tests in `server/liteStorefront.test.js`.
3. Ensure public product-detail lookup uses the same test-product exclusion in `src/lib/woocommerce.ts`.
4. Normalize known supplier shortcode markers, double-encoded entities, and HTML-to-text fields consistently across server Product SEO, the React product mapper, Lite, and Google Merchant feed; add dedicated server/merchant normalization tests. This is display/feed cleanup only; do not mistake it for editing original WooCommerce data.
5. Upgrade the `qs` override and package lock to patched 6.16.1 to address GHSA-6pq8-jhm2-2vcw. Verify `npm ci` and `npm audit` with the CI pipeline.
6. This state file.

**Quality gate:** Both required PR workflows passed and PR #77 was merged. A release can only be marked DONE after live production and search validation.

## Sixth remediation checkpoint — 2026-12-11 (pagination PR #85)

- **Storefront PR #85 MERGED:** [PR #85](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/85), squash commit `f681335dd0e2d581d2d4ad9f45274e08faac9f3e`. Added native/copyable page-number and Prev/Next links; shared query-aware server+hydrated canonical and page titles; noindex for query refinements and `/search`; page selection no longer silently resets to page one when category IDs arrive.
- **Test evidence:** [Storefront verification 48723810004](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48723810004) and [browser acceptance 48723809992](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48723809992) passed. Browser fixture specifically confirmed **SSR page-two canonical and unique heading, hydrated page two after delayed category load, next-page navigation and filtered noindex**. The synthetic API fixtures did not contact production.
- **Indexing limitations:** Page-N initial HTML still provides a heading, category links and no repeated page-one featured items, but **does not embed the real page-N product links before JavaScript**. Future work DH-SEO-029 should supply safe, bounded page-specific SSR content before treating discovery complete for non-JS crawlers.
- **Live verification blocker:** Anonymous GitHub runner previously received Cloudflare 403; another live web-access attempt on 2026-12-11 could not fetch `/category/pc-laptops?page=2`, `/category/screen-protectors` or `/sitemap.xml` at all. This **does not prove verified Googlebot is blocked**. No production change or Cloudflare settings update was made.
- **No customer or seller data changed.** The fix is merged into the repository, not proven deployed to the live store.

## Fifth remediation checkpoint — 2026-12-11 (payments PR #105)

- **Payments PR #105 MERGED** as squash commit `a020aa5e3db7a02cdc14b5dd39734f68fbc40707`. [PR](https://github.com/digitalhood2023-cpu/digitalhood-payments/pull/105) · [final four-job CI run 48716502896](https://github.com/digitalhood2023-cpu/digitalhood-payments/actions/runs/48716502896), **all passed**, including Node validation, isolated PostgreSQL, PHP Woo protocol, and real disposable MariaDB/WooCommerce variation-category test.
- **Dependency security:** [reproducible lockfile run 48715662819](https://github.com/digitalhood2023-cpu/digitalhood-payments/actions/runs/48715662819) passed 829/829 executed Node tests (839 total, 10 skipped) and `npm audit --omit=dev --audit-level=high` reported **zero vulnerabilities** for the resolved production packages. Earlier baseline of 2 critical, 6 high and 1 moderate is a historical snapshot, **not remaining CI findings after this merge**.
- **CI fixture diagnosis:** Early WooCommerce CLI activation attempted to query its attribute taxonomies table before creating it. The PR changed **only** the disposable test harness to pre-provision that table in the named test database; subsequent integration passed. No real WooCommerce tables were created or altered by this process.
- **Payments release checklist:** [staging verification / rollback runbook](https://github.com/digitalhood2023-cpu/digitalhood-payments/blob/main/docs/runbooks/dependency-security-release-2026-12-11.md) covers locked version validation, Lenco/Stripe idempotency, SMTP send tests, image uploads, and rollback without replaying charges. All are **pending production/staging acceptance**, not proof of live success.
- **Still unverified in production:** no proof of automatic deployment, actual installed package versions, staging SMTP deliverability, real upload conversion and MIME handling, or Stripe/Lenco webhook outcomes under real provider conditions. Do not replay or initiate a real charge just to verify the patch. Keep DH-SEC-027 at `MERGED_UNVERIFIED` until deployed runtime and approved acceptance checks succeed.

## Fourth implementation checkpoint — 2026-12-11

- **Storefront PR #84 MERGED:** [PR #84](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/84), squash SHA `76ba1608540c836510cfeb25ad41264f476a252a`. Known test products on direct and alternate public product routes now return **HTTP 404** in source-level server SEO, not HTTP 200/noindex. [Storefront verification 48715543928](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48715543928) passed. Real deployment and public network verification still blocked by Cloudflare.
- **Payments read-only baseline:** [Run 48715408430](https://github.com/digitalhood2023-cpu/digitalhood-payments/actions/runs/48715408430) — 839 Node tests, 829 pass / 0 fail / 10 skip; separate production npm audit found **2 critical, 6 high and 1 moderate** vulnerabilities. See DH-SEC-027.
- **Payments security update IN PR:** [Payments PR #105](https://github.com/digitalhood2023-cpu/digitalhood-payments/pull/105) upgrades vulnerable HTTP/parsing/upload/email/image dependencies. [Isolated security lockfile run 48715662819](https://github.com/digitalhood2023-cpu/digitalhood-payments/actions/runs/48715662819) passed locked installation, full Node suite and high-threshold production npm audit with **0 vulnerabilities**. This is **not merged or deployed**.
- **Payment PR release gate:** [Payments CI 48715803083](https://github.com/digitalhood2023-cpu/digitalhood-payments/actions/runs/48715803083) passed Node, PostgreSQL and PHP protocol jobs but failed the disposable WooCommerce/MariaDB variation job (missing plugin class, earlier missing WooCommerce attribute-taxonomies table). Fix/retest the real integration fixture, do not bypass CI; root cause unverified and **does not establish production merchant data failure**.
- **Do not confuse tests with transactions:** No real Stripe/Lenco charges, webhooks, refunds, store stock reservations, or seller orders were executed. Provider acceptance and offline POS last-unit scenarios remain open.

## Public catalogue audit execution — 2026-12-11

- **Read-only run:** [GitHub Actions 48715219509](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48715219509), isolated `audit/public-catalogue-2026-12-11` branch; no production writes.
- **Fixture tests:** `npm run test:catalogue-audit` succeeded, **3/3** tests passing.
- **Live public API read:** `GET https://payments.digitalhood.info/api/products?per_page=100&page=1` returned **HTTP 403** at 2026-12-11 04:42:26 UTC. The read-only tool **failed closed** and did not produce a partial `catalogue-issues-review.csv`. The workflow is reported failure because catalogue access was blocked, **not because the QA code tests failed**.
- **Inference boundary:** 403 from a GitHub-hosted runner does **not prove** the customer-facing API, server-to-server API or verified search-engine access is broken. Distinguish WAF/rate policy from origin response using Cloudflare Security Events at this timestamp and the earlier 04:18:37 UTC storefront probe.
- **Follow-up:** Execute the same documented read-only audit from an authorized trusted network/runtime with access to the public API. Retain WAF controls. Only after a complete report exists can merchants review original WooCommerce records and stage changes. Do not claim a full catalogue audit or upstream cleanup has completed.

## Third remediation checkpoint — 2026-12-11 (PRs #80, #81, #83)

- **PR #80 MERGED**, squash `160c556cd3456078f6ccd86f9b1bd61ebfda187c`: lean product-detail test item guard, correct transient-vs-missing HTTP status for browser SEO, and server/browser `noindex` parity for password recovery/utility routes. [PR](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/80) · [Storefront verification 48713966257](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48713966257) · [Browser acceptance 48713966288](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48713966288), **both passed**.
- **PR #81 MERGED**, squash `5d55de5c7c1764e017db78508c2f690e063b9a7c`: removed fabricated “100% positive” seller-feedback defaults in six active shopping files, without replacing genuine seller review data. [PR](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/81) · [Storefront verification 48714243703](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48714243703) · [Browser acceptance 48714243641](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48714243641), **both passed**.
- **PR #83 MERGED**, squash `26fb6c8256b1802917087612dd7fe2d1e4d4fe1b`: read-only, bounded `npm run audit:catalogue -- --out ./catalogue-issues.csv` and `npm run test:catalogue-audit`, to flag source text, missing SKUs/photos, taxonomy misassignments, suspicious public prices and leaked known test fixtures. [PR](https://github.com/digitalhood2023-cpu/digitalhood-storefront/pull/83) · [Storefront verification 48714898597](https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48714898597), **passed**. [Runbook](./runbooks/catalogue-quality-audit.md).
- **PR #82 CLOSED (superseded by #83)**: PR #80 changed the shared `package.json` build-test command. PR #83 was recreated from the newer main and preserves **both** `server/responseStatus.test.js` and `server/catalogueQualityAudit.test.js`; no test overwritten.
- **NOT YET VERIFIED**: None of the above is proven deployed on the live storefront. The anonymous GitHub-runner production probe was Cloudflare challenged on all tested URLs; verify real shopper/browser and legitimate crawler separately. The actual catalogue CSV has not been generated against the real product API and original WooCommerce product assignments remain unchanged. No end-to-end payment, stock or POS test was performed by these PRs.
- **Still needs owner approval**: production shipping logic/fee threshold (K499 vs prior >K500 claims and public conditional rules), seven-day change-of-mind versus defective-only policy, and any catalogue recategorization. No live pricing, shipping, refund or payment terms were changed.

## Next handoff — release, data and business decisions

**Merged and CI-tested, pending live validation:** PRs #77, #78, #79, #80, #81 and #83 cover category metadata, test-product visibility, supplier display/feed cleanup, dependency security, trust messaging, private-route SEO and audit tooling. Do not call those DONE without live evidence. Confirm actual origin deployed commit, site HTML, merchant feed, and public purchase pathways.

**Operating decisions still necessary:** establish whether DigitalHood actually offers unconditional, seller-specific, location-limited or promotional free delivery; reconcile the frontend `>=K499` helper with the server-authoritative order amounts and the published policy. Confirm lawful seven-day return handling and preserve existing customer promises; do not silently replace rights with defective-only wording.

**Next engineering sequence:** Inspect Cloudflare verified-crawler access and Search Console; confirm which merged commit is actually deployed; run the catalogue audit from a trusted network, review the flagged CSV, then approve staged small-batch upstream corrections. Resolve shipping and returns policy through authoritative written decision; complete payment/POS last-unit staging acceptance and mobile Core Web Vitals and full dated recrawl.

## Acceptance checklist (run after deployment)

- [ ] `/category/screen-protectors`, `/category/chargers-2`, `/category/games` and `/category/macbook` return 200, correct title, H1, canonical and intended robots in raw HTML **and** hydrated page.
- [ ] Invalid category does not pretend to be an indexable generic catalogue page.
- [ ] `/lite/product/paypal-trial`, `/lite/product/tesyt-prodoct`, their numeric IDs and main `/product/` equivalents do not expose purchasable test content.
- [ ] No genuine public items disappear from category/search/product routes.
- [ ] Product SEO, Lite pages and Merchant XML display readable titles/descriptions without `[xlmodel]-[photo]-[0000]` or double-encoded entities.
- [x] `npm ci`, production build and critical-threshold dependency audit passed with patched `qs` 6.16.1 in PR #77; the remaining historical 10 advisories were subsequently patched in PR #79 and a fresh high-threshold production npm audit passed.
- [ ] Sitemap includes real intended public categories and products, excludes internal/test fixtures.
- [ ] Existing purchase, stock, seller, user account and payment flows pass their regression checks.
- [x] Source-level test-product lookup and transient-SEO regression checks passed in PR #80 CI; public live validation pending.
- [x] Source-level seller-rating default regression checks passed in PR #81 CI; real seller review display pending live validation.
- [x] Read-only catalogue audit code and fixture tests passed in PR #83; running on live API and human product-data cleanup pending.
- [x] Source and fixture-browser checks passed for page-specific canonical and crawlable hydrated pager links (PR #85); initial full product HTML and live Google indexing still pending.
- [ ] Re-crawl all intended public URLs; compare dated before/after reports without treating purposeful `noindex` as a defect.

## How to resume

1. Open this exact file from `main` and inspect the latest GitHub PR / Actions results before proposing changes.
2. Take the highest-priority **OPEN** task that is safe without a business decision; read the code and audit evidence.
3. Create a focused branch, implement the smallest fix, add tests, run CI, review, merge when green, and record the merge SHA here.
4. Mark **DONE** only after post-deployment verification. Track blockers explicitly and never silently close them.
5. For business-policy decisions, record the approved rule and its source before changing customer promises.

**No production operations, financial transactions, Merchant Center edits, Cloudflare policy changes or external seller catalogue edits are authorized by this state file itself.**
