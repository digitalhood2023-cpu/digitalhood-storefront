import { cleanCatalogueText } from '../shared/catalogueText.js'
import { isTestCatalogueListing } from '../shared/publicCataloguePolicy.js'
import { getStorefrontInitialPage } from '../shared/storefrontInitialPages.js'
import { MAX_CATALOGUE_PAGE } from '../shared/browsePagination.js'

const PAGE_SIZE = 48 // Must match the hydrated ShopPage search request.
const NON_PUBLIC = new Set(['archived', 'auto-draft', 'draft', 'future', 'pending', 'private', 'trash', 'unpublished'])
const VALID_SLUG = /^[\p{L}\p{N}_-]{1,200}$/u

function validInteger(value, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
  if ((typeof value !== 'string' && typeof value !== 'number') ||
      !/^(?:0|[1-9]\d*)$/.test(String(value))) return null
  const number = Number(value)
  return Number.isSafeInteger(number) && number >= minimum && number <= maximum ? number : null
}

// Never reflect unpublished/test products from a search index into public HTML.
export function normalizeInitialCatalogueProduct(product) {
  if (!product || typeof product !== 'object' || Array.isArray(product)) return null
  if (isTestCatalogueListing(product)) return null
  const status = String(product.status || '').toLowerCase()
  const visibility = String(product.catalogVisibility || product.catalog_visibility || '').toLowerCase()
  const stock = String(product.stock_status || product.stockStatus || '').toLowerCase()
  if (NON_PUBLIC.has(status) || (status && status !== 'publish') ||
      visibility === 'hidden' || visibility === 'search' ||
      product.is_password_protected === true || product.passwordProtected === true ||
      stock === 'outofstock' || stock === 'onbackorder' ||
      product.purchasable === false || product.canAddToCart === false || product.can_add_to_cart === false) return null
  const id = validInteger(product.id, 1)
  const slug = String(product.slug || '')
  if (id === null || !VALID_SLUG.test(slug)) return null
  const name = cleanCatalogueText(product.name, 240)
  if (!name) return null
  return { id, slug, name }
}

function checkedPageResponse(data, expectedPage) {
  if (!data || data.success !== true || !Array.isArray(data.products) || data.products.length > PAGE_SIZE) {
    throw new Error('Initial catalogue returned an incomplete search result')
  }
  const totalPages = validInteger(data.totalPages, 1, 10_000)
  const total = validInteger(data.total, 0)
  const page = validInteger(data.page, 1, 10_000)
  const perPage = validInteger(data.perPage, 1, 96)
  if (totalPages === null || total === null || page !== expectedPage || perPage !== PAGE_SIZE) {
    throw new Error('Initial catalogue returned inconsistent pagination metadata')
  }
  if (expectedPage > totalPages && data.products.length) {
    throw new Error('Initial catalogue unexpectedly returned products beyond its last page')
  }
  if (expectedPage <= totalPages && total > 0 && data.products.length === 0) {
    throw new Error('Initial catalogue omitted products from an advertised page')
  }
  const products = []
  const ids = new Set()
  for (const raw of data.products) {
    const product = normalizeInitialCatalogueProduct(raw)
    if (!product || ids.has(product.id)) continue
    ids.add(product.id)
    products.push(product)
  }
  return { page: expectedPage, total, totalPages, products, outOfRange: expectedPage > totalPages }
}

/**
 * Public-only, bounded server-rendered catalogue links. There is no credential,
 * cookie or write endpoint. Only registered shop/category routes can be read.
 * A temporarily unreachable upstream never marks a legitimate page deleted.
 */
export function createCataloguePageSnapshot({
  apiBase,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  freshMs = 90_000,
  staleMs = 10 * 60_000,
  timeoutMs = 2_500,
  failureBackoffMs = 30_000,
  maxEntries = 64,
  maxConcurrent = 4,
  maxBytes = 768 * 1024,
} = {}) {
  const origin = new URL(String(apiBase || 'https://payments.digitalhood.info'))
  if (!['https:', 'http:'].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error('Invalid catalogue API origin')
  }
  const snapshots = new Map()
  const pending = new Map()
  const failures = new Map()
  let inflight = 0

  function trim(map) {
    while (map.size > maxEntries) map.delete(map.keys().next().value)
  }

  async function refresh(pathname, page, key) {
    inflight += 1
    const url = new URL('/api/search/products', origin)
    url.searchParams.set('page', String(page))
    url.searchParams.set('per_page', String(PAGE_SIZE))
    url.searchParams.set('sort', 'featured')
    url.searchParams.set('on_sale', 'false')
    if (pathname.startsWith('/category/')) url.searchParams.set('category', pathname.slice('/category/'.length))
    try {
      const response = await fetchImpl(url.href, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!response.ok) throw new Error('Initial catalogue unavailable: HTTP ' + response.status)
      if (Number(response.headers.get('content-length') || 0) > maxBytes) {
        throw new Error('Initial catalogue response exceeded size budget')
      }
      const bytes = await response.arrayBuffer()
      if (bytes.byteLength > maxBytes) throw new Error('Initial catalogue response exceeded size budget')
      let data
      try { data = JSON.parse(new TextDecoder().decode(bytes)) }
      catch { throw new Error('Initial catalogue returned invalid JSON') }
      const result = checkedPageResponse(data, page)
      const saved = { ...result, at: now() }
      snapshots.delete(key)
      snapshots.set(key, saved)
      trim(snapshots)
      failures.delete(key)
      return { ...saved, cacheStatus: 'MISS' }
    } catch (error) {
      failures.delete(key)
      failures.set(key, { error, retryAt: now() + failureBackoffMs })
      trim(failures)
      throw error
    } finally {
      inflight -= 1
    }
  }

  function start(pathname, page, key) {
    if (pending.has(key)) return pending.get(key)
    if (inflight >= maxConcurrent) throw new Error('Initial catalogue concurrency budget exhausted')
    const task = refresh(pathname, page, key)
    pending.set(key, task)
    // This handler handles both success and rejection; .finally() alone would
    // create an unhandled rejected promise for background refreshes.
    void task.then(() => pending.delete(key), () => pending.delete(key))
    return task
  }

  return {
    async get(pathname, page) {
      if (typeof pathname !== 'string' ||
          !/^(?:\/shop|\/category\/[a-z0-9_-]+)$/.test(pathname) ||
          !getStorefrontInitialPage(pathname) ||
          !Number.isSafeInteger(page) || page < 1 || page > MAX_CATALOGUE_PAGE) {
        throw new RangeError('Unsupported initial catalogue page')
      }
      const key = pathname + '?page=' + page
      const saved = snapshots.get(key)
      const age = now() - (saved?.at ?? 0)
      if (saved && age >= 0 && age < freshMs) return { ...saved, cacheStatus: 'HIT' }
      const failure = failures.get(key)
      // A bounded stale snapshot avoids replacing genuine content with empty
      // markup while the catalogue or WAF is temporarily unavailable.
      if (saved && !saved.outOfRange && age >= 0 && age <= staleMs) {
        if (!pending.has(key) && !(failure && now() < failure.retryAt)) {
          try { void start(pathname, page, key).catch(() => {}) }
          catch { /* The valid stale snapshot is still safe to serve. */ }
        }
        return { ...saved, cacheStatus: 'STALE' }
      }
      if (failure && now() < failure.retryAt) throw failure.error
      return await start(pathname, page, key)
    },
  }
}
