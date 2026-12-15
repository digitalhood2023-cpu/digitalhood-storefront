import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createSitemapService, SITEMAP_RETRY_AFTER_SECONDS } from './sitemap.js'

const origin = 'https://store.digitalhood.info'

const pageResponse = (products, total, totalPages) =>
  Response.json({ products, total, totalPages })

function fixture(getPage, options = {}) {
  let now = 0
  const requests = []
  const service = createSitemapService({
    apiBase: 'https://catalogue.example.test',
    marketplaceOrigin: origin,
    now: () => now,
    cacheTtlMs: 1000,
    staleTtlMs: 180_000,
    fetchImpl: (url, options) => {
      const page = Number(url.searchParams.get('page'))
      requests.push(page)
      return getPage(page, options)
    },
    ...options,
  })
  return {
    ...service,
    requests,
    advance(ms) { now += ms },
  }
}

test('sitemap lists canonical marketplace paths and fills its cache only after every page', async () => {
  const products = [
    { id: 17, slug: 'first-item', sellerKey: 'local-shop', stockStatus: 'outofstock' },
    { id: 18, slug: 'second-item', sellerKey: 'local-shop', status: 'publish' },
    { id: 6317, slug: 'changed-trial-slug', sellerKey: 'trial-shop', status: 'publish' },
    { id: 100, slug: 'tesyt-prodoct', sellerKey: 'trial-shop', status: 'publish' },
    { id: 101, slug: 'secret-item', sellerKey: 'private-shop', status: 'private' },
    { id: 102, slug: 'hidden-item', catalog_visibility: 'hidden' },
    { id: 103, slug: 'third-item' },
  ]
  const sitemap = fixture(page => Promise.resolve(pageResponse(products.slice((page - 1) * 2, page * 2), products.length, 4)))
  const [first, second] = await Promise.all([sitemap.getSitemap(), sitemap.getSitemap()])
  assert.deepEqual(sitemap.requests, [1, 2, 3, 4])
  assert.equal(first, second)
  assert.equal(first.cacheStatus, 'MISS')
  assert.equal(first.productCount, 3)

  const locations = Array.from(first.xml.matchAll(/<loc>(.*?)<\/loc>/g), match => match[1])
  assert.ok(locations.every(location => new URL(location).origin === origin))
  for (const path of ['/shop', '/category/pc-laptops', '/product/first-item', '/product/second-item', '/product/third-item', '/seller/local-shop']) {
    assert.ok(locations.includes(origin + path), path)
  }
  for (const path of ['/faqs', '/terms', '/privacy', '/product/changed-trial-slug', '/product/tesyt-prodoct', '/product/secret-item', '/product/hidden-item', '/seller/trial-shop', '/seller/private-shop']) {
    assert.ok(!locations.includes(origin + path), path)
  }
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'HIT')
  assert.deepEqual(sitemap.requests, [1, 2, 3, 4])
})

test('sitemap retains the last complete snapshot and backs off during a failed refresh', async () => {
  let available = true
  const sitemap = fixture(page => {
    if (page === 1) return Promise.resolve(pageResponse([{ id: 1, slug: 'first' }], 2, 2))
    if (available) return Promise.resolve(pageResponse([{ id: 2, slug: 'second' }], 2, 2))
    return Promise.resolve(new Response(null, { status: 503 }))
  })
  const good = await sitemap.getSitemap()
  available = false
  sitemap.advance(1000)
  const stale = await sitemap.getSitemap()
  assert.equal(stale.cacheStatus, 'STALE')
  assert.equal(stale.xml, good.xml)
  assert.equal(stale.productCount, 2)
  assert.deepEqual(sitemap.requests, [1, 2, 1, 2, 2])
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'STALE')
  assert.deepEqual(sitemap.requests, [1, 2, 1, 2, 2])

  available = true
  sitemap.advance(SITEMAP_RETRY_AFTER_SECONDS * 1000)
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'MISS')
  assert.deepEqual(sitemap.requests, [1, 2, 1, 2, 2, 1, 2])

  available = false
  sitemap.advance(180_001)
  await assert.rejects(sitemap.getSitemap(), /HTTP 503/)
})

test('sitemap rejects partial and inconsistent snapshots without keeping them', async () => {
  const cases = [
    {
      name: 'missing pagination',
      getPage: () => Response.json({ products: [{ id: 1 }] }),
      error: /invalid pagination/,
    },
    {
      name: 'unsafe page count',
      getPage: () => pageResponse([{ id: 1 }], 101, 101),
      error: /invalid pagination/,
    },
    {
      name: 'missing page',
      getPage: page => pageResponse(page === 1 ? [{ id: 1 }] : [], 2, 2),
      error: /incomplete page/,
    },
    {
      name: 'catalogue changed',
      getPage: page => pageResponse([{ id: page }], page === 1 ? 2 : 3, 2),
      error: /catalogue changed/,
    },
    {
      name: 'duplicate products',
      getPage: () => pageResponse([{ id: 1 }], 2, 2),
      error: /duplicate product IDs/,
    },
  ]
  for (const { name, getPage, error } of cases) {
    const sitemap = fixture(page => Promise.resolve(getPage(page)))
    await assert.rejects(sitemap.getSitemap(), error, name)
  }
})

test('sitemap distinguishes an explicitly empty catalogue from an upstream error', async () => {
  let available = false
  const sitemap = fixture(() => Promise.resolve(
    available ? pageResponse([], 0, 0) : new Response(null, { status: 429 }),
  ))
  await assert.rejects(sitemap.getSitemap(), /HTTP 429/)
  assert.deepEqual(sitemap.requests, [1])
  available = true
  sitemap.advance(SITEMAP_RETRY_AFTER_SECONDS * 1000)
  const result = await sitemap.getSitemap()
  assert.equal(result.productCount, 0)
  assert.match(result.xml, /<urlset/)
  assert.match(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/shop<\/loc>/)
})

test('sitemap stops the cold refresh at the shared deadline', async () => {
  const sitemap = fixture((_page, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }), { deadlineMs: 10 })
  await assert.rejects(sitemap.getSitemap(), { name: 'AbortError' })
  assert.deepEqual(sitemap.requests, [1])
})

test('sitemap follows complete Woo source pages even when public visibility filters every first or middle row', async () => {
  const product = { id: 201, slug: 'visible-final-item', sellerKey: 'public-shop' }
  const sitemap = fixture(page => Promise.resolve(Response.json({
    products: page === 3 ? [product] : [],
    total: 201, totalPages: 3,
    sourcePagination: { page, perPage: 100, returnedCount: page === 3 ? 1 : 100, filteredCount: page === 3 ? 0 : 100 },
  })))
  const result = await sitemap.getSitemap()
  assert.deepEqual(sitemap.requests, [1, 2, 3])
  assert.equal(result.productCount, 1)
  assert.match(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/product\/visible-final-item<\/loc>/)
  assert.match(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/seller\/public-shop<\/loc>/)
})

test('source pagination accepts partial visible rows without weakening completeness or duplicate checks', async () => {
  const first = [{ id: 1, slug: 'first-visible' }, { id: 2, slug: 'second-visible' }]
  const last = [{ id: 101, slug: 'last-visible' }]
  const createPage = (page, override = {}) => ({
    products: page === 1 ? first : last, total: 101, totalPages: 2,
    sourcePagination: { page, perPage: 100, returnedCount: page === 1 ? 100 : 1, filteredCount: page === 1 ? 98 : 0 },
    ...override,
  })
  const good = fixture(page => Promise.resolve(Response.json(createPage(page))))
  assert.equal((await good.getSitemap()).productCount, 3)
  const cases = [
    [1, { sourcePagination: { page: 1, perPage: 100, returnedCount: 99, filteredCount: 97 } }, /inconsistent source pagination/],
    [1, { sourcePagination: { page: 1, perPage: 100, returnedCount: 100, filteredCount: 99 } }, /inconsistent source pagination/],
    [1, { sourcePagination: null }, /inconsistent source pagination/],
    [2, { sourcePagination: undefined }, /incomplete page/],
    [2, { products: [{ id: 1, slug: 'duplicate' }] }, /duplicate product IDs/],
    [2, { total: 102, sourcePagination: { page: 2, perPage: 100, returnedCount: 2, filteredCount: 1 } }, /catalogue changed/],
  ]
  for (const [badPage, override, error] of cases) {
    const sitemap = fixture(page => Promise.resolve(Response.json(createPage(page, page === badPage ? override : {}))))
    await assert.rejects(sitemap.getSitemap(), error)
  }
})
