# Cloudflare SEO and crawler verification — DigitalHood

**Status:** Read-only diagnostic runbook; no live firewall rules are changed by this document.  
**Recorded observation:** 2026-12-11 04:18:37 UTC from GitHub Actions runner.  
**Source:** https://github.com/digitalhood2023-cpu/digitalhood-storefront/actions/runs/48712232333

## What was observed

Eight anonymous GET requests from one GitHub-hosted CI runner to https://store.digitalhood.info returned **403** with a Cloudflare `Just a moment...` page:

- `/`, `/sitemap.xml`
- `/category/screen-protectors`, `/category/chargers-2`, `/category/games`, `/category/macbook`
- `/lite/product/paypal-trial`, `/lite/product/tesyt-prodoct`

These results show **this runner** was challenged; they do **not** establish that visitors, Googlebot, Bingbot, Semrush, or the origin server receive those responses. The challenge HTML's `noindex` applies to the challenge page, not necessarily to the underlying canonical route. Do not mark an SEO fix broken or successful based on this data alone.

## Read-only investigation in the Cloudflare dashboard

1. Open the domain's **Security > Events** (or current Security Analytics/Events equivalent). Set the window to approximately **2026-12-11 04:18–04:20 UTC**. Filter `Host = store.digitalhood.info` and the paths above; include `Managed Challenge` / `Block` / `JS Challenge` events.
2. For each matching event record: **request timestamp, action, service, source ASN/country, user-agent, bot score (if present), known/verified bot status, and rule ID**. Capture request `Ray ID` when available. Security Events can sample traffic: absence of a matching event is *inconclusive*.
3. Independently inspect **Google Search Console > URL Inspection > Test live URL** for the homepage, `/category/screen-protectors`, `/category/chargers-2`, and `/sitemap.xml`; record fetch status, rendered HTML, canonical and indexing status.
4. Inspect actual Googlebot and Bingbot traffic with legitimate verified status, *not* a self-declared Googlebot user-agent. Check the specific rules impacting verified bots. Do not use a spoofed user-agent to prove crawler reachability.
5. Review any WAF custom rule that triggers on cloud ASN, geography, user agent, HTTP path, or Bot Score. Verify whether it excludes **known verified bots** where appropriate. Rule evaluation order matters.
6. If Search Console reveals verified Googlebot is genuinely blocked: use **narrow, verified-bot-specific** exceptions (and a `Skip` rule before the offending challenge if supported), preserving protection of login, payment, account, and admin routes. Test changes before and after; do not globally disable WAF, Bot Fight Mode, or login protection.
7. Re-test `/sitemap.xml` and affected categories through Search Console and, separately, Semrush with its *actual* crawler configuration. Save dated before/after screenshots or exports. Confirm live raw and rendered titles, robots meta, canonical, H1, and published product visibility.

## Required release evidence

| Check | Acceptance | Result |
|---|---|---|
| Googlebot fetch | Live URL Inspection succeeds for intended indexable categories | Pending |
| Sitemap | XML received by legitimate crawler, indexable product/category URLs present | Pending |
| New category SEO | Initial HTML and rendered DOM agree on title, robots and canonical | Pending |
| Test products | Direct public Lite and main product routes do not expose purchasable test fixtures | Pending |
| WAF security | Unauthenticated account/checkout/admin endpoints retain intended controls | Pending |
| Human visitor | Normal customer browsers load product, cart, checkout and support correctly | Pending |

## Cloudflare primary documentation

- Security Events: https://developers.cloudflare.com/waf/analytics/security-events/
- WAF bot false-positive caution: https://developers.cloudflare.com/waf/troubleshooting/faq/
- Official known bot `cf.client.bot` field and exceptions: https://developers.cloudflare.com/waf/custom-rules/use-cases/allow-traffic-from-verified-bots/
- Skip rule ordering and scoped challenge troubleshooting: https://developers.cloudflare.com/cloudflare-challenges/troubleshooting/
- Verified bot definition: https://developers.cloudflare.com/bots/concepts/bot/verified-bots/

**Permissions:** This runbook does not authorize an unreviewed rule change, relaxed authentication, Cloudflare dashboard edits, or new public crawler access. Obtain the site's intended crawl policy and review affected rule IDs first.

**Track:** `docs/SEO_FIX_STATE.md` — DH-INFRA-023, DH-SEO-009, DH-SEO-001, DH-CAT-002.
