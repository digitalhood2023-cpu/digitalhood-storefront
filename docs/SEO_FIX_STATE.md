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
| DH-CAT-002 | P0 | Known test product slugs/IDs may be linked or directly visited in public Lite/product detail routes. | MERGED_UNVERIFIED | Storefront / browse, direct slug, numeric ID, Lite, Merchant feed, sitemap and checkout handoff; avoid deleting test orders. |
| DH-CAT-003 | P1 | Supplier shortcode `[xlmodel]-[photo]-[0000]` leaks into imported product content, titles/descriptions/schema in samples; escaped entities and generic descriptions. | MERGED_UNVERIFIED | Import/API + frontend / staged test products and identical clean text in HTML, JSON-LD, search, Lite and feeds. |
| DH-CAT-004 | P1 | Misclassification: Screen Protectors included cables/charger; PC/Laptops included an audio receiver. | OPEN | Catalogue merchandiser / review source taxonomy and mapping, correct seller assignments without broad destructive category changes. |
| DH-CAT-005 | P1 | Public product copy and compatibility/condition/photography inconsistent. | OPEN | Catalogue + sellers / prioritized SKU checklist, accurate model and included items. |
| DH-POL-006 | P0 | Checkout helper `src/lib/shipping.ts` grants free delivery at subtotal >=K499, old marketing promised over K500 nationwide, and public shipping policy describes conditional charges. PR #78 removes unconditional *marketing copy* but does not change fees. | NEEDS_DECISION | Business/operations / verify checkout calculations, define eligibility, then align pages and checkout. Do not invent a delivery promise. |
| DH-POL-007 | P0 | Public change-of-mind seven-day returns text conflicts with previously requested defective-only policy. | NEEDS_DECISION | Business/legal / confirm lawful policy and existing promises, update all sources and merchant settings consistently. |
| DH-SEO-008 | P1 | Initial HTML vs hydrated SEO metadata and multi-H1 crawler warnings. | OPEN | Storefront / compare initial, rendered, invalid routes; check hidden startup fallback before altering headings. |
| DH-SEO-009 | P1 | Sitemap accessible but Semrush reports missing/not crawlable. | OPEN | Infra/SEO / inspect crawler fetch, Cloudflare rules, sitemap content, GSC submission; do not remove a working sitemap. |
| DH-SEO-010 | P1 | Product schema exists on samples despite Semrush's zero-schema summary. | MONITOR | SEO / Rich Results Test, validated offer price/availability/variant canonical, no duplicate JSON-LD. |
| DH-SEO-011 | P1 | Broken link observations point to Cloudflare email-protection endpoint. | MONITOR | Infra/SEO / check real browser contact action, crawler user agent, email-obfuscation setting and inlinks. |
| DH-SEO-012 | P1 | Internal links and pagination depth for indexable catalogue pages; some pages had only one inlink. | OPEN | Storefront/SEO / relevant links with distinct paginated URLs, no incorrect canonical-to-page-one rule. |
| DH-SEO-013 | P2 | The contact query's `subject=Seller%20support` is already percent-encoded; two missing-image-alt findings still require exact inlink sources. | OPEN (image alt); MONITOR (URL warning) | Content/SEO / fetch detailed image + inlink exports and correct only identified occurrences. |
| DH-SEO-014 | P2 | Cloudflare robots Content-Signal syntax flagged by crawler; /llms.txt parser notice. | MONITOR | Infra / verify Googlebot access, do not confuse unknown crawler token or llms.txt with core SEO. |
| DH-SEO-015 | P2 | Warnings: thin copy, duplicate titles, high HTML ratio, low unique links. | OPEN | Content + storefront / fix useful product/category content and taxonomy first, then recrawl. |
| DH-PERF-016 | P1 | No valid mobile CrUX/Lighthouse baseline from preceding audit (PageSpeed rate-limited). | OPEN | Frontend / LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75 mobile; establish actual baseline. |
| DH-PAY-017 | P1 | Checkout reliability, duplicate callbacks and idempotent orders have not been independently audited. | OPEN | Payments / staging replay + callback verification; do not assert an incident without evidence. |
| DH-STOCK-018 | P1 | Inventory authority and POS offline reservation/sync conflicts need integration acceptance tests. | OPEN | Inventory/POS / last-unit and replay tests per location. |
| DH-OPS-019 | P1 | Delivery, seller SLA, support-case flow and refunds need instrumented customer-journey baseline. | OPEN | Marketplace operations / measurable order-to-delivery and resolution checks. |
| DH-SEC-020 | P1 | CI flagged a `qs` advisory. The override and lock now pin patched 6.16.1; locked install/build passed, but remaining advisories require review. | MERGED_UNVERIFIED (qs patch) | Engineering / verify dependency tree, installed patched versions, production exposure and advisory remediation. |
| DH-GROW-021 | P2 | Search Console query/page coverage, local SEO and buyer-search tests underdeveloped. | OPEN | SEO/growth / GSC, GA4 and real stocked SKU ranking/checkout funnel evidence. |
| DH-SEC-022 | P1 | Baseline was 10 production npm advisories (1 moderate, 9 high) on 2026-12-11. PR #79 updates body-parser, follow-redirects, http-proxy-middleware, react-router-dom/router, ws and zod; locked npm install, build and `npm audit --omit=dev --audit-level=high` passed. | MERGED_UNVERIFIED | Engineering/security / verify deployed lockfile, re-audit production, repeat checks as advisories evolve. |
| DH-INFRA-023 | P0 | Public read-only GitHub runner probe on 2026-12-11 received Cloudflare 403 "Just a moment..." on all 8 tested public routes including root, 4 categories and sitemap. Does **not** establish that verified Googlebot is blocked. | OPEN | Cloudflare admin / Security Events around 2026-12-11 04:18:37 UTC, verified-bot/known-bot rules, challenge scope, bot score, sitemap crawl and Google Search Console URL Inspection. Do not disable blanket WAF protections. |
| DH-TRUST-024 | P1 | Homepage used five static customer testimonials with Unsplash portraits, labelled real customer reviews, without visible verified-review provenance. About/Features/Services also claimed 10K+ customers, unconditional free delivery, 24/7 support and blanket warranties. | MERGED_UNVERIFIED | Storefront / remove sample reviews from homepage, replace unsupported claims with accurate guidance, CI and browser tests passed; verify deployed page does not display sample testimonials or universal promises. |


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

## Next handoff — release, data and business decisions

**Merged and CI-tested, pending live validation:** PR #77 (category registry, test-product visibility, display/feed normalization, `qs` patch), PR #79 (remaining production npm vulnerabilities), PR #78 (unsupported homepage marketing/testimonials). Do not call those DONE without live evidence. Confirm actual origin deployed commit, site HTML, merchant feed, and public purchase pathways.

**Operating decisions still necessary:** establish whether DigitalHood actually offers unconditional, seller-specific, location-limited or promotional free delivery; reconcile the frontend `>=K499` helper with the server-authoritative order amounts and the published policy. Confirm lawful seven-day return handling and preserve existing customer promises; do not silently replace rights with defective-only wording.

**Next engineering sequence:** Cloudflare verified-crawler checks (DH-INFRA-023), deployed SEO smoke and GSC, source-level product import/category corrections, frontend+backend shipping consistency testing, audited live buyer checkout/payment/POS last-unit scenarios, then mobile Core Web Vitals and full dated recrawl.

## Acceptance checklist (run after deployment)

- [ ] `/category/screen-protectors`, `/category/chargers-2`, `/category/games` and `/category/macbook` return 200, correct title, H1, canonical and intended robots in raw HTML **and** hydrated page.
- [ ] Invalid category does not pretend to be an indexable generic catalogue page.
- [ ] `/lite/product/paypal-trial`, `/lite/product/tesyt-prodoct`, their numeric IDs and main `/product/` equivalents do not expose purchasable test content.
- [ ] No genuine public items disappear from category/search/product routes.
- [ ] Product SEO, Lite pages and Merchant XML display readable titles/descriptions without `[xlmodel]-[photo]-[0000]` or double-encoded entities.
- [x] `npm ci`, production build and critical-threshold dependency audit passed with patched `qs` 6.16.1 in final PR CI. Remaining 10 audit findings are tracked in DH-SEC-022.
- [ ] Sitemap includes real intended public categories and products, excludes internal/test fixtures.
- [ ] Existing purchase, stock, seller, user account and payment flows pass their regression checks.
- [ ] Re-crawl all intended public URLs; compare dated before/after reports without treating purposeful `noindex` as a defect.

## How to resume

1. Open this exact file from `main` and inspect the latest GitHub PR / Actions results before proposing changes.
2. Take the highest-priority **OPEN** task that is safe without a business decision; read the code and audit evidence.
3. Create a focused branch, implement the smallest fix, add tests, run CI, review, merge when green, and record the merge SHA here.
4. Mark **DONE** only after post-deployment verification. Track blockers explicitly and never silently close them.
5. For business-policy decisions, record the approved rule and its source before changing customer promises.

**No production operations, financial transactions, Merchant Center edits, Cloudflare policy changes or external seller catalogue edits are authorized by this state file itself.**
