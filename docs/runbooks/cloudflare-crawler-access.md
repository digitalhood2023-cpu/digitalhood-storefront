# Cloudflare crawler and catalogue access: read-only evidence runbook

**Scope:** DH-INFRA-023, DH-SEO-009, DH-SEO-029. **State:** evidence collection only; no firewall, DNS, Cloudflare Worker, WordPress or checkout change is authorized by this document.

## Observations that require explanation

- 2026-12-11 **04:18:37 UTC**: eight public `store.digitalhood.info` URLs tested from an anonymous GitHub runner received a Cloudflare 403 / challenge page, including category URLs and sitemap.
- 2026-12-11 **04:42:26 UTC**: an isolated public `GET https://payments.digitalhood.info/api/products?per_page=100&page=1` from a GitHub runner received HTTP 403. Its read-only audit refused to output partial results.
- Neither observation proves **verified Googlebot** or real shoppers were blocked. A GitHub-hosted server, a legitimate verified crawler and a human browser are different traffic classes.
- In PR #86 the storefront gains an internal, bounded public search snapshot to expose genuine page-N product links in initial HTML when the upstream API is reachable. Confirm the origin's ability to request the **actual** `/api/search/products` endpoint; do not assume its access matches the GitHub runner.

## 1. Capture ordinary public GET evidence (no cookies, credentials or UA spoofing)

Use a system approved to make public requests. A 403 response is evidence, **not a signal to weaken Cloudflare protections**. Use GET, because HEAD can exercise a different control path.

```bash
set -eu
umask 077
tmp_dir=$(mktemp -d)
trap 'rm -rf "$tmp_dir"' EXIT
date -u '+%Y-%m-%dT%H:%M:%SZ'
for route in '/' '/robots.txt' '/sitemap.xml' '/category/pc-laptops' '/category/pc-laptops?page=2' '/category/screen-protectors'; do
  url="https://store.digitalhood.info${route}"
  printf '\nURL: %s\n' "$url"
  curl --silent --show-error --max-time 15 --dump-header "$tmp_dir/headers" \
    --output "$tmp_dir/body" --write-out 'HTTP %{http_code}; DNS %{time_namelookup}s; connect %{time_connect}s; total %{time_total}s\n' "$url" || true
  grep -iE '^(HTTP/|cf-ray:|server:|location:|content-type:|x-robots-tag:|x-digitalhood-initial-catalogue:)' "$tmp_dir/headers" || true
done
```

Record the timestamp, request host/path/query, HTTP response, `cf-ray` (if present), whether it is a Cloudflare challenge page or origin response, and whether the request was made from an ordinary shopper or a server runner. Never print authorization tokens, customer cookies, IP-sensitive logs or payment secrets into an issue.

## 2. Inspect the actual Cloudflare event

1. Open the correct **digitalhood.info** zone and inspect **Security → Events** (the label may vary by dashboard version). Search a narrow UTC interval around **04:18:37** and **04:42:26** on **December 11, 2026**.
2. Filter by hostname (`store.digitalhood.info` or `payments.digitalhood.info`), URI path, action (block / managed challenge / JS challenge), source/phase and Ray ID when available. Capture the matching **rule ID**, action, service, timestamp and bot classification.
3. Compare verified search-engine crawlers with anonymous GitHub runners. The fact that GitHub runners were challenged does **not** imply that Googlebot traffic was challenged. Do not trust User-Agent alone as proof of a verified crawler.
4. Check whether the event occurred in a custom rule, managed WAF rule, rate limiter, Bot Fight Mode, Super Bot Fight Mode or account-level rule; a skip rule in the wrong phase may not affect the action you are trying to diagnose.
5. If Security Events does not show a match, note that the dashboard may sample logs; narrow the time range or consult the permitted GraphQL `firewallEventsAdaptive` dataset / logs, rather than declaring that no rule matched.

Cloudflare references: [Security Events](https://developers.cloudflare.com/waf/analytics/security-events/), [Cloudflare Ray ID](https://developers.cloudflare.com/fundamentals/reference/cloudflare-ray-id/), [security rule phase interactions](https://developers.cloudflare.com/waf/troubleshooting/phase-interactions/).

## 3. Verify legitimate Google indexing separately

- In **Google Search Console**, run URL Inspection / **Test live URL** on `/`, `/category/screen-protectors`, `/category/pc-laptops?page=2`, `/sitemap.xml` (for sitemap use Sitemaps report), and a real product route. Record the retrieval result, selected canonical, indexing eligibility and rendered links.
- Check if verified Googlebot requests reach the site as normal **200** HTML/XML responses without a challenge. Ensure intentionally private routes remain `noindex`; do not index checkout, order completion or password recovery.
- The current source-level pager uses real `<a href>` links and independent page-N canonical metadata. Compare raw HTTP and rendered DOM against the actual deployed commit, rather than relying on repository state alone.
- Search Console live tests should be considered alongside Cloudflare Security Events, actual server logs and crawl reports; an anonymous browser test does not impersonate Googlebot.

## 4. Only after identifying a confirmed false-positive rule

- Prefer a **narrowly scoped** mitigation for the affected public host/path or verified crawler, and only for the specific Cloudflare product/rule generating the false positive. Cloudflare's verified-bot classification can be used where available; verify whether the account/plan exposes the needed expression.
- Do not disable all WAF, accept arbitrary `Googlebot` User-Agent strings, whitelist entire public cloud networks, expose the origin server or bypass authentication on seller, admin, payment or customer routes.
- Review rule **evaluation order** before proposing a Skip action; a custom block or earlier phase may prevent later WAF exceptions from being evaluated. Any change requires explicit owner approval and a rollback plan.
- The first fix should be fully documented with **before** events and **after** event checks across verified bot, ordinary shopper, CI runner and potentially malicious automation traffic.

Official references: [Verified bots](https://developers.cloudflare.com/bots/concepts/bot/verified-bots/), [custom Skip rules](https://developers.cloudflare.com/waf/custom-rules/skip/), [skip phase options](https://developers.cloudflare.com/waf/custom-rules/skip/options/), [WAF exceptions](https://developers.cloudflare.com/waf/managed-rules/waf-exceptions/).

## Acceptance record template

| Host / route | Request identity | UTC time | HTTP | Ray ID / source | Cloudflare action | Search Console / browser result | Evidence / next step |
|---|---|---|---|---|---|---|---|
| store.digitalhood.info/sitemap.xml | Verified crawler | TBD | TBD | TBD | TBD | TBD | Pending Cloudflare read access |
| store.digitalhood.info/category/pc-laptops?page=2 | Verified crawler | TBD | TBD | TBD | TBD | TBD | Pending deployed SSR verification |
| payments.digitalhood.info/api/search/products | Storefront server-to-server | TBD | TBD | TBD | TBD | N/A | Confirm internal API reachability / configured origin |
| store.digitalhood.info/ | Ordinary buyer | TBD | TBD | TBD | TBD | TBD | Check representative Zambia mobile networks |

**Do not mark DH-INFRA-023 DONE** until actual WAF events, verified crawler access and deployed HTML are collected. Existing 403 observations should remain classified as unverified for Googlebot.
