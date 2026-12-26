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
  await assert.rejects(sitemap.warm(), /HTTP 503/)
  assert.deepEqual(sitemap.requests, [1, 2, 1, 2, 2])
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'STALE')
  assert.deepEqual(sitemap.requests, [1, 2, 1, 2, 2])

  available = true
  sitemap.advance(SITEMAP_RETRY_AFTER_SECONDS * 1000)
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'STALE')
  assert.equal((await sitemap.warm()).cacheStatus, 'MISS')
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'HIT')
  assert.deepEqual(sitemap.requests, [1, 2, 1, 2, 2, 1, 2])

  available = false
  sitemap.advance(180_001)
  await assert.rejects(sitemap.getSitemap(), /HTTP 503/)
})

test('warmup shares the cold refresh and stale requests never wait for refresh', async () => {
  let response = () => Promise.resolve(pageResponse([{ id: 1, slug: 'old' }], 1, 1))
  const sitemap = fixture(() => response())
  const [warmed, cold] = await Promise.all([sitemap.warm(), sitemap.getSitemap()])
  assert.equal(warmed, cold)
  assert.deepEqual(sitemap.requests, [1])

  let release
  response = () => new Promise(resolve => { release = resolve })
  sitemap.advance(1000)
  const stale = await sitemap.getSitemap()
  assert.equal(stale.cacheStatus, 'STALE')
  assert.match(stale.xml, /\/product\/old/)
  const refresh = sitemap.warm()
  assert.equal((await sitemap.getSitemap()).cacheStatus, 'STALE')
  assert.deepEqual(sitemap.requests, [1, 1])
  release(pageResponse([{ id: 2, slug: 'new' }], 1, 1))
  await refresh
  const updated = await sitemap.getSitemap()
  assert.equal(updated.cacheStatus, 'HIT')
  assert.match(updated.xml, /\/product\/new/)
  assert.doesNotMatch(updated.xml, /\/product\/old/)
})

test('a snapshot older than the hard stale limit is not served while a refresh is pending', async () => {
  let response = () => Promise.resolve(pageResponse([{ id: 1, slug: 'old' }], 1, 1))
  const sitemap = fixture(() => response())
  await sitemap.warm()
  let release
  response = () => new Promise(resolve => { release = resolve })
  sitemap.advance(180_001)
  const expired = sitemap.getSitemap()
  const warm = sitemap.warm()
  assert.deepEqual(sitemap.requests, [1, 1])
  release(pageResponse([{ id: 2, slug: 'new' }], 1, 1))
  const [fresh, warmed] = await Promise.all([expired, warm])
  assert.equal(fresh, warmed)
  assert.equal(fresh.cacheStatus, 'MISS')
  assert.doesNotMatch(fresh.xml, /\/product\/old/)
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

test('sitemap omits only seller profiles with a confirmed same-seller active branded canonical', async () => {
  const products = [
    { id: 1, slug: 'branded-item', sellerKey: 'branded-shop' },
    { id: 2, slug: 'central-item', sellerKey: 'central-shop' },
    { id: 3, slug: 'uncertain-item', sellerKey: 'uncertain-shop' },
    { id: 4, slug: 'another-branded-item', sellerKey: 'branded-shop' },
  ]
  const lookups = []
  const sitemap = fixture(() => Promise.resolve(pageResponse(products, products.length, 1)), {
    resolveDomain: async key => {
      lookups.push(key)
      if (key === 'central-shop') return null
      if (key === 'uncertain-shop') throw new Error('temporary failure')
      const hostname = 'fixture-shop.store.digitalhood.info'
      return { success: true, seller: { key }, domain: {
        publicSellerKey: key, kind: 'canonical', isCanonical: true, availability: 'active',
        hostname, canonicalHostname: hostname, url: 'https://' + hostname, canonicalUrl: 'https://' + hostname,
      } }
    },
  })
  const result = await sitemap.getSitemap()
  assert.deepEqual(lookups.sort(), ['branded-shop', 'central-shop', 'uncertain-shop'])
  assert.doesNotMatch(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/seller\/branded-shop<\/loc>/)
  assert.match(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/seller\/central-shop<\/loc>/)
  assert.match(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/seller\/uncertain-shop<\/loc>/)
  assert.match(result.xml, /<loc>https:\/\/store\.digitalhood\.info\/product\/branded-item<\/loc>/)
  assert.equal(result.productCount, 4)
})

test('a stalled body cannot pin sitemap refresh or overwrite a later successful retry', { timeout: 1500 }, async () => {
  let release
  const sitemap = fixture(() => {
    if (release) return pageResponse([{ id: 2, slug: 'new' }], 1, 1)
    return { ok: true, json: () => new Promise(resolve => { release = resolve }) }
  }, { deadlineMs: 30 })
  const warm = sitemap.warm()
  const first = sitemap.getSitemap()
  await Promise.all([assert.rejects(warm, { name: 'AbortError' }), assert.rejects(first, { name: 'AbortError' })])
  await assert.rejects(sitemap.warm(), { name: 'AbortError' })
  assert.deepEqual(sitemap.requests, [1])
  sitemap.advance(SITEMAP_RETRY_AFTER_SECONDS * 1000)
  const good = await sitemap.getSitemap()
  assert.match(good.xml, /product\/new/)
  release({ products: [{ id: 1, slug: 'late' }], total: 1, totalPages: 1 })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal((await sitemap.getSitemap()).xml, good.xml)
})

test('a stuck optional seller lookup cannot hold a complete catalogue hostage', { timeout: 1500 }, async () => {
  const sitemap = fixture(() => pageResponse([{ id: 1, slug: 'ready', sellerKey: 'local' }], 1, 1), {
    sellerDeadlineMs: 20,
    resolveDomain: () => new Promise(() => {}),
  })
  const result = await sitemap.warm()
  assert.match(result.xml, /product\/ready/)
  assert.match(result.xml, /seller\/local/)
})

test('a hanging HTTP error body cancellation does not block the retry', { timeout: 1500 }, async () => {
  let tries = 0
  const sitemap = fixture(() => ++tries === 1
    ? { status: 502, body: { cancel: () => new Promise(() => {}) } }
    : pageResponse([{ id: 1, slug: 'visible' }], 1, 1))
  assert.match((await sitemap.warm()).xml, /product\/visible/)
  assert.equal(tries, 2)
})
