import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isTestCatalogueListing } from '../shared/publicCataloguePolicy.js'

const MAX_PAGES = 20
const PAGE_SIZE = 100
const HEADER = ['id','slug','sku','name','categories','flags','public_url']

function plainText(value) {
  return String(value ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt);/gi, ' ')
    .replace(/\s+/g, ' ').trim()
}

function categorySlugs(product) {
  return (Array.isArray(product?.categories) ? product.categories : [])
    .map(item => String(item?.slug || item?.name || '').toLowerCase().trim().replace(/\s+/g, '-'))
    .filter(Boolean)
}

function productImage(product) {
  const primary = product?.imageOriginal || product?.imageLarge || product?.image
  const direct = typeof primary === 'string' ? primary : primary?.src || primary?.url
  const images = Array.isArray(product?.images) ? product.images : []
  const first = typeof images[0] === 'string' ? images[0] : images[0]?.src || images[0]?.url
  return String(direct || first || '')
}

export function assessProduct(product) {
  const name = String(product?.name || product?.title || '')
  const desc = String(product?.shortDescription || product?.short_description || product?.description || product?.descriptionHtml || '')
  const raw = name + ' ' + desc
  const categories = categorySlugs(product)
  const flags = []
  if (isTestCatalogueListing(product)) flags.push('KNOWN_TEST_ITEM')
  if (/\[(?:xlmodel|photo)\]|\[0000\]/i.test(raw)) flags.push('SUPPLIER_SHORTCODE')
  if (/&amp;(?:amp|lt|gt|quot|apos|#\d+);/i.test(raw)) flags.push('DOUBLE_ESCAPED_ENTITY')
  if (/&(?:amp|quot|nbsp|#\d+);/i.test(name)) flags.push('ENCODED_TITLE')
  if (!name.trim() || name.trim().length < 8) flags.push('REVIEW_TITLE')
  if (plainText(desc).length < 35) flags.push('THIN_DESCRIPTION')
  if (!String(product?.sku || '').trim()) flags.push('MISSING_SKU')
  const image = productImage(product)
  if (!image || /(?:^|\/)(?:logo\.jpg|product-placeholder\.svg)(?:\?|$)/i.test(image)) flags.push('MISSING_PRODUCT_PHOTO')
  if (categories.includes('screen-protectors') && /\b(?:chargers?|charging cables?|usb[- ]?c cables?|power adapters?|bluetooth receivers?|hdmi cables?)\b/i.test(name)) {
    flags.push('REVIEW_SCREEN_PROTECTOR_CATEGORY')
  }
  if (categories.includes('pc-laptops') && /\b(?:bluetooth receivers?|audio receivers?|headphones?|earbuds?|wireless speakers?)\b/i.test(name)) {
    flags.push('REVIEW_LAPTOP_CATEGORY')
  }
  const price = Number(product?.price)
  if (product?.price === undefined || product?.price === null || !Number.isFinite(price) || price <= 0) flags.push('REVIEW_PUBLIC_PRICE')
  return {
    id: String(product?.id || ''),
    slug: String(product?.slug || ''),
    sku: String(product?.sku || ''),
    name,
    categories: categories.join(';'),
    flags: [...new Set(flags)].sort(),
    public_url: 'https://store.digitalhood.info/product/' + encodeURIComponent(String(product?.slug || product?.id || '')),
  }
}

function csvCell(value) {
  let content = String(value ?? '')
  // Treat untrusted product fields as text, not spreadsheet formulas.
  if (/^[ \t\r\n]*[=+\-@]/.test(content)) content = "'" + content
  return '"' + content.replace(/"/g, '""') + '"'
}

export function toCsv(rows) {
  return [HEADER.join(','), ...rows.map(row => HEADER.map(key => csvCell(key === 'flags' ? row.flags.join(';') : row[key])).join(','))].join('\n') + '\n'
}

export async function auditCatalogue({ baseUrl = 'https://payments.digitalhood.info', fetchImpl = fetch, maxPages = MAX_PAGES } = {}) {
  const bounded = Math.min(MAX_PAGES, Math.max(1, Number(maxPages) || MAX_PAGES))
  const records = []
  const seen = new Set()
  let expectedPages = null
  let reportedTotal = null
  const origin = new URL(baseUrl)
  if (!['https:','http:'].includes(origin.protocol)) throw new Error('Unsupported catalogue URL protocol')
  for (let page = 1; page <= bounded; page += 1) {
    const endpoint = new URL('/api/products', origin)
    endpoint.searchParams.set('per_page', String(PAGE_SIZE))
    endpoint.searchParams.set('page', String(page))
    const response = await fetchImpl(endpoint.toString(), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error('Catalogue API returned HTTP ' + response.status + ' on page ' + page + '; no partial CSV produced')
    let data
    try { data = await response.json() } catch { throw new Error('Catalogue API did not return valid JSON on page ' + page) }
    if (!Array.isArray(data?.products)) throw new Error('Catalogue API did not return a products array')
    const pages = Number(data.totalPages ?? data.total_pages)
    const total = Number(data.total)
    if (!Number.isSafeInteger(pages) || pages < 1 || !Number.isSafeInteger(total) || total < 0) {
      throw new Error('Catalogue pagination metadata is missing or invalid')
    }
    if (expectedPages === null) { expectedPages = pages; reportedTotal = total }
    if (expectedPages !== pages || reportedTotal !== total) throw new Error('Catalogue pagination changed during read-only audit')
    if (expectedPages > bounded) throw new Error('Catalogue has ' + expectedPages + ' pages; audit cap is ' + bounded + '. Increase the cap after reviewing load')
    for (const item of data.products) {
      const id = String(item?.id || '')
      if (!id || seen.has(id)) throw new Error('Catalogue returned a missing or duplicate product ID: ' + id)
      seen.add(id)
      records.push(assessProduct(item))
    }
    if (page >= expectedPages) break
  }
  if (records.length !== reportedTotal) throw new Error('Catalogue count changed or some pages were missing; no partial CSV produced')
  const rows = records.filter(row => row.flags.length)
    .sort((a,b) => b.flags.length - a.flags.length || a.id.localeCompare(b.id, 'en', { numeric: true }))
  const counts = Object.fromEntries([...new Set(rows.flatMap(row => row.flags))].sort().map(flag => [flag, rows.filter(row => row.flags.includes(flag)).length]))
  return { scanned: records.length, flagged: rows.length, counts, rows }
}

function argument(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

async function main() {
  if (process.argv.includes('--help')) {
    process.stdout.write('Read-only catalogue audit: npm run audit:catalogue -- --base https://payments.digitalhood.info --out ./catalogue-issues.csv\n')
    return
  }
  const output = argument('--out')
  const baseUrl = argument('--base') || process.env.PAYMENTS_API_URL || 'https://payments.digitalhood.info'
  const result = await auditCatalogue({ baseUrl })
  const csv = toCsv(result.rows)
  if (output) await writeFile(output, csv, 'utf8')
  else process.stdout.write(csv)
  process.stderr.write(JSON.stringify({ scanned: result.scanned, flagged: result.flagged, flags: result.counts, output: output || 'stdout' }) + '\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error('Audit failed:', error.message); process.exitCode = 1 })
}
