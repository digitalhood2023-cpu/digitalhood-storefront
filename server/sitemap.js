import { isTestCatalogueListing } from '../shared/publicCataloguePolicy.js'
import { storefrontCategoryPaths } from '../shared/storefrontInitialPages.js'
import { SERVICE_PAGES } from './servicePages.js'
import { SUPPORT_ALIASES } from './supportPages.js'
import { getActiveSellerCanonical } from '../shared/sellerCanonical.js'

const PAGE_SIZE = 100
const MAX_SITEMAP_PAGES = 100
const PAGE_CONCURRENCY = 3
const NON_PUBLIC_STATUSES = new Set(['archived', 'auto-draft', 'draft', 'future', 'pending', 'private', 'trash', 'unpublished'])
export const SITEMAP_RETRY_AFTER_SECONDS = 60

const PUBLIC_ROUTES = [
  ...SERVICE_PAGES.map(service => service.path),
  ...storefrontCategoryPaths,
  '/', '/shop', '/shops', '/sell', '/categories', '/phone-accessories-zambia', '/iphone-zambia',
  '/samsung-phones-zambia', '/laptops-zambia', '/headphones-zambia',
  '/power-banks-zambia', '/screen-repair-zambia', '/about', '/contact',
  '/support', '/help', '/shipping', '/returns', '/warranty',
  '/cookies', '/marketplace-terms', '/seller-terms',
  '/prohibited-products', '/dispute-resolution', '/data-protection',
  '/incident-response',
].filter(route => !Object.hasOwn(SUPPORT_ALIASES, route))

const xmlEscape = value => value
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;')

function readCount(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) return NaN
  const count = Number(value)
  return Number.isSafeInteger(count) && count >= 0 ? count : NaN
}

async function fetchCataloguePage(fetchImpl, url, signal) {
  let response
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetchImpl(url, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(6_000)]),
      })
    } catch (error) {
      if (attempt === 0 && !signal.aborted) continue
      throw error
    }
    if (attempt === 0 && response.status >= 500 && response.status <= 599 && !signal.aborted) {
      await response.body?.cancel().catch(() => {})
      continue
    }
    break
  }
  if (!response.ok) throw new Error(`Sitemap catalogue returned HTTP ${response.status}.`)

  const data = await response.json()
  const total = readCount(data?.total)
  const totalPages = readCount(data?.totalPages ?? data?.total_pages)
  if (
    !Array.isArray(data?.products) || data.products.length > PAGE_SIZE ||
    !Number.isFinite(total) || total > MAX_SITEMAP_PAGES * PAGE_SIZE ||
    !Number.isFinite(totalPages) || totalPages > MAX_SITEMAP_PAGES
  ) {
    throw new Error('Sitemap catalogue returned invalid pagination.')
  }
  return { products: data.products, total, totalPages }
}

async function fetchCatalogue({ apiBase, deadlineMs, fetchImpl }) {
  const controller = new AbortController()
  const deadline = setTimeout(() => controller.abort(), deadlineMs)
  const getPage = page => {
    const url = new URL(`${apiBase.replace(/\/+$/, '')}/api/products`)
    url.searchParams.set('per_page', String(PAGE_SIZE))
    url.searchParams.set('page', String(page))
    url.searchParams.set('orderby', 'id')
    url.searchParams.set('order', 'asc')
    return fetchCataloguePage(fetchImpl, url, controller.signal)
  }

  try {
    const first = await getPage(1)
    if (first.total === 0 && first.products.length === 0 && first.totalPages <= 1) return []

    const pageSize = first.products.length
    if (pageSize === 0 || first.totalPages !== Math.ceil(first.total / pageSize)) {
      throw new Error('Sitemap catalogue returned an incomplete first page.')
    }
    const products = [...first.products]
    for (let page = 2; page <= first.totalPages; page += PAGE_CONCURRENCY) {
      const count = Math.min(PAGE_CONCURRENCY, first.totalPages - page + 1)
      const pages = await Promise.all(Array.from({ length: count }, (_, index) => getPage(page + index)))
      for (const result of pages) {
        const expectedCount = Math.min(pageSize, first.total - products.length)
        if (
          result.total !== first.total || result.totalPages !== first.totalPages ||
          result.products.length !== expectedCount
        ) {
          throw new Error('Sitemap catalogue changed or returned an incomplete page.')
        }
        products.push(...result.products)
      }
    }

    const ids = new Set(products.map(product => readCount(product?.id)))
    if (products.length !== first.total || ids.has(NaN) || ids.has(0) || ids.size !== products.length) {
      throw new Error('Sitemap catalogue returned missing or duplicate product IDs.')
    }
    return products
  } finally {
    clearTimeout(deadline)
    controller.abort()
  }
}

function encodePathPart(value) {
  const part = String(value ?? '').trim()
  return part && part !== '.' && part !== '..' && part.length <= 200 && !/[\u0000-\u001f\u007f]/.test(part)
    ? encodeURIComponent(part)
    : ''
}

// Do not send cross-host URLs in the marketplace sitemap. Only omit a
// marketplace profile when its active branded canonical is confirmed.
// Bound new API work; a failure or budget limit leaves the existing URL
// discoverable instead of silently losing a seller from the sitemap.
async function findBrandedSellers(keys, resolveDomain, suffix) {
  const branded = new Set()
  if (!resolveDomain || !keys.size) return branded
  const candidates = [...keys].slice(0, 100)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4000)
  let cursor = 0
  try {
    await Promise.all(Array.from({ length: Math.min(5, candidates.length) }, async () => {
      while (!controller.signal.aborted && cursor < candidates.length) {
        const key = candidates[cursor++]
        try {
          const result = await resolveDomain(key, controller.signal)
          if (getActiveSellerCanonical(result, key, suffix)) branded.add(key)
        } catch { /* keep the existing marketplace profile when uncertain */ }
      }
    }))
    return branded
  } finally {
    clearTimeout(timer)
  }
}

async function buildSitemap(products, marketplaceOrigin, resolveDomain, sellerDomainSuffix) {
  const paths = new Set(PUBLIC_ROUTES)
  const productPaths = new Set()
  const sellerKeys = new Set()
  for (const product of products) {
    const status = String(product.status ?? '').toLowerCase()
    const visibility = String(product.catalogVisibility ?? product.catalog_visibility ?? '').toLowerCase()
    if (isTestCatalogueListing(product) || NON_PUBLIC_STATUSES.has(status) || visibility === 'hidden' || product.is_password_protected) continue

    const slug = encodePathPart(product.slug || product.id)
    if (slug) productPaths.add(`/product/${slug}`)
    const seller = String(product.sellerKey || product.seller_key || product.seller?.key || '').trim()
    if (encodePathPart(seller)) sellerKeys.add(seller)
  }
  const branded = await findBrandedSellers(sellerKeys, resolveDomain, sellerDomainSuffix)
  for (const key of sellerKeys) {
    if (!branded.has(key)) paths.add(`/seller/${encodePathPart(key)}`)
  }
  for (const path of productPaths) paths.add(path)
  const locations = [...paths].sort()
    .map(path => `  <url><loc>${xmlEscape(new URL(path, marketplaceOrigin).href)}</loc></url>`)
    .join('\n')
  return {
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations}\n</urlset>\n`,
    productCount: productPaths.size,
  }
}

export function createSitemapService({
  apiBase,
  marketplaceOrigin,
  sellerDomainSuffix = 'store.digitalhood.info',
  resolveDomain,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  cacheTtlMs = 15 * 60 * 1000,
  staleTtlMs = 48 * 60 * 60 * 1000,
  deadlineMs = 20_000,
} = {}) {
  let snapshot
  let pendingRefresh
  let refreshFailure

  async function refresh() {
    try {
      const products = await fetchCatalogue({ apiBase, deadlineMs, fetchImpl })
      snapshot = { ...(await buildSitemap(products, marketplaceOrigin, resolveDomain, sellerDomainSuffix)), generatedAt: new Date(now()) }
      refreshFailure = null
      return { ...snapshot, cacheStatus: 'MISS' }
    } catch (error) {
      refreshFailure = { error, retryAt: now() + SITEMAP_RETRY_AFTER_SECONDS * 1000 }
      throw error
    }
  }

  function refreshIfDue() {
    if (snapshot && now() - snapshot.generatedAt.getTime() < cacheTtlMs) {
      return Promise.resolve({ ...snapshot, cacheStatus: 'HIT' })
    }
    if (pendingRefresh) return pendingRefresh
    if (refreshFailure && now() < refreshFailure.retryAt) return Promise.reject(refreshFailure.error)
    pendingRefresh = refresh().finally(() => { pendingRefresh = null })
    return pendingRefresh
  }

  return {
    // Startup/periodic warming uses the same bounded, single-flight refresh as
    // HTTP requests. Never makes a partially fetched catalogue live.
    warm: refreshIfDue,
    async getSitemap() {
      const age = now() - snapshot?.generatedAt.getTime()
      if (snapshot && age < cacheTtlMs) return { ...snapshot, cacheStatus: 'HIT' }

      // A known complete snapshot is safer and faster than waiting on a cold
      // catalogue request. Refresh in the background, retaining the existing
      // hard stale limit and the retry backoff. Cold/expired snapshots still
      // fail closed when upstream is unavailable.
      if (snapshot && age <= staleTtlMs) {
        void refreshIfDue().catch(() => {})
        return { ...snapshot, cacheStatus: 'STALE' }
      }
      return refreshIfDue()
    },
  }
}
