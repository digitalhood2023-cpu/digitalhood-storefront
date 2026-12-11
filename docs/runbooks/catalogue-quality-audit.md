# Product catalogue quality audit — read only

**Purpose:** Generate a reproducible merchant-review CSV from DigitalHood's public catalogue, without touching orders, prices, categories, WooCommerce product records or seller accounts. This is a preparatory step for DH-CAT-003, DH-CAT-004 and DH-CAT-005 in [SEO_FIX_STATE.md](../SEO_FIX_STATE.md).

## Run

With a trusted network that can access the product API:

```bash
npm ci
npm run test:catalogue-audit
npm run audit:catalogue -- --base https://payments.digitalhood.info --out ./catalogue-issues.csv
```

The tool reads up to 20 pages of 100 records each, refuses inconsistent totals/duplicate IDs, and fails without producing a partial CSV on API challenge/timeout/pagination errors. It reports the number of products scanned and flags on stderr. CSV rows include product id, slug, SKU, name, current category slugs, issue flags and public product URL. Product titles are escaped against spreadsheet formula injection.

## Review flags (candidates, not automatic verdicts)

| Flag | Reason | Next action |
|---|---|---|
| SUPPLIER_SHORTCODE | Import placeholders such as `[xlmodel]-[photo]-[0000]` remain | Check source import, clean original record safely and prevent recurrence |
| DOUBLE_ESCAPED_ENTITY / ENCODED_TITLE | Supplier or HTML entity artifacts | Correct import decoding; check both HTML and Merchant feed |
| THIN_DESCRIPTION / REVIEW_TITLE | Text may not identify or explain the real product | Have merchandiser validate specifications, condition and compatibility |
| MISSING_SKU | No public SKU in product data | Assign a stable SKU/variant mapping before enabling POS sync |
| MISSING_PRODUCT_PHOTO | No distinct product image | Obtain honest product photos from seller; check model and condition |
| REVIEW_SCREEN_PROTECTOR_CATEGORY | Charger/cable/adapter appears in Screen Protectors category | Check authoritative WordPress category assignment against real product |
| REVIEW_LAPTOP_CATEGORY | Audio accessory may be incorrectly in PC/Laptops | Check product type and category assignment; do not bulk recategorize |
| REVIEW_PUBLIC_PRICE | Zero/missing/invalid public price | Confirm listing type, seller offer, visibility and checkout price |
| KNOWN_TEST_ITEM | Known test product leaked into public API | Unpublish securely and preserve historical orders |

Category heuristics are intentionally conservative and can flag legitimate multi-category accessories. **No script-generated classification should be blindly applied.** Only a catalogue owner should approve product changes after confirming actual item identity and existing sales/orders.

## Scope / limitations

- Reads the **public** `/api/products` API; may not reveal private, draft, seller-back-office-only or hidden WooCommerce data. It cannot prove the entire database is clean.
- A title/image/condition heuristic cannot verify product authenticity, compatibility or exact SKU identity; use manufacturer's datasheet and actual photos.
- If Cloudflare challenges the API, run from a trusted network or diagnose its rule. **Do not disable WAF or send credentials in the CSV.**
- The process is offline after obtaining public API responses. It never calls a product write endpoint or payment API.
- Data and candidate reports can contain unpublished seller text unexpectedly returned by the API; share reviewed CSV only with authorized DigitalHood staff.
- Before writing repairs: take a WooCommerce export/backup; batch a small reviewed set; use staging; verify Product/Offer schema, Google feed, store search, seller portal and order/stock integrity.
