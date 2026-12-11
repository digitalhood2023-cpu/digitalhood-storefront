import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createCataloguePageSnapshot,
  normalizeInitialCatalogueProduct,
} from './cataloguePageSnapshot.js'

const base = 'https://api.example.test'
const card = (id, more = {}) => ({
  id, slug: 'fixture-product-' + id, name: 'Fixture product ' + id,
  stock_status: 'instock', status: 'publish', ...more,
})
const json = (page, products = [card(9002)], extra = {}) => Response.json({
  success: true, page, perPage: 48, total: 144, totalPages: 3,
  products, ...extra,
})

test('publishes only safe visible named products, with clean import text', () => {
  assert.deepEqual(normalizeInitialCatalogueProduct(card(44, {
    name: 'Cable &amp;amp; adapter [xlmodel]-[photo]-[0000]',
  })), { id: 44, slug: 'fixture-product-44', name: 'Cable & adapter' })
  const unsafe = [
    card(6317, { slug: 'alternate-fixture-id' }),
    card(24, { slug: 'paypal-trial' }),
    card(31, { status: 'draft' }),
    card(32, { catalog_visibility: 'hidden' }),
    card(33, { catalog_visibility: 'search' }),
    card(34, { stock_status: 'outofstock' }),
    card(35, { canAddToCart: false }),
    card(36, { slug: '../private' }),
    card(37, { slug: 'https://example.test' }),
    card(38, { is_password_protected: true }),
    card(39, { name: '' }),
    card(40, { id: 0 }),
  ]
  for (const row of unsafe) assert.equal(normalizeInitialCatalogueProduct(row), null, JSON.stringify(row))
})

test('fetches the same page size/category/sort as the hydrated storefront without cookies', async () => {
  const seen = []
  const service = createCataloguePageSnapshot({
    apiBase: base,
    fetchImpl: async (input, options) => {
      seen.push({ url: new URL(input), options })
      return json(2, [
        card(901, { name: 'Laptop &amp;amp; holder [xlmodel]' }),
        card(6317, { slug: 'different-test-alias', name: 'Secret demo' }),
        card(902, { slug: 'bad/slug' }),
        card(903, { stock_status: 'outofstock' }),
      ])
    },
  })
  const first = await service.get('/category/pc-laptops', 2)
  const second = await service.get('/category/pc-laptops', 2)
  assert.equal(seen.length, 1)
  assert.equal(first.cacheStatus, 'MISS')
  assert.equal(second.cacheStatus, 'HIT')
  assert.deepEqual(first.products, [{ id: 901, slug: 'fixture-product-901', name: 'Laptop & holder' }])
  assert.equal(seen[0].url.pathname, '/api/search/products')
  assert.equal(seen[0].url.searchParams.get('category'), 'pc-laptops')
  assert.equal(seen[0].url.searchParams.get('page'), '2')
  assert.equal(seen[0].url.searchParams.get('per_page'), '48')
  assert.equal(seen[0].url.searchParams.get('sort'), 'featured')
  assert.equal(seen[0].url.searchParams.get('on_sale'), 'false')
  assert.equal(seen[0].options.method, 'GET')
  assert.equal(seen[0].options.credentials, 'omit')
  assert.equal(seen[0].options.headers.Accept, 'application/json')
  assert.equal(seen[0].options.cache, 'no-store')
})

test('uses one upstream fetch for concurrent cold requests and no category for /shop', async () => {
  let fetchCalls = 0
  let finish
  const wait = new Promise(resolve => { finish = resolve })
  const service = createCataloguePageSnapshot({
    apiBase: base,
    fetchImpl: async input => {
      assert.equal(new URL(input).searchParams.has('category'), false)
      fetchCalls++
      await wait
      return json(1)
    },
  })
  const a = service.get('/shop', 1)
  const b = service.get('/shop', 1)
  finish()
  const values = await Promise.all([a, b])
  assert.equal(fetchCalls, 1)
  assert.equal(values[0].products.length, 1)
  assert.equal(values[1].products.length, 1)
})

test('a fresh positive catalogue response can authoritatively identify an out-of-range page', async () => {
  const service = createCataloguePageSnapshot({
    apiBase: base,
    fetchImpl: async () => json(4, [], { total: 120, totalPages: 3 }),
  })
  const snapshot = await service.get('/category/pc-laptops', 4)
  assert.equal(snapshot.outOfRange, true)
  assert.equal(snapshot.products.length, 0)
  assert.equal(snapshot.totalPages, 3)
})

test('serves bounded stale data during a transient 503 without poisoning the cache', async () => {
  let now = 1_000
  let calls = 0
  const service = createCataloguePageSnapshot({
    apiBase: base, now: () => now, freshMs: 100, staleMs: 600, failureBackoffMs: 200,
    fetchImpl: async () => {
      calls++
      return calls === 1 ? json(2, [card(101)]) : new Response('temporarily unavailable', { status: 503 })
    },
  })
  await service.get('/shop', 2)
  now += 150
  const stale = await service.get('/shop', 2)
  assert.equal(stale.cacheStatus, 'STALE')
  assert.equal(stale.products[0].id, 101)
  await new Promise(resolve => setImmediate(resolve))
  const another = await service.get('/shop', 2)
  assert.equal(another.cacheStatus, 'STALE')
  assert.equal(calls, 2, 'the failure backoff avoids hammering an unreachable API')
  now += 1000
  await assert.rejects(service.get('/shop', 2), /HTTP 503/)
})

test('an expired negative snapshot cannot keep a newly valid page at HTTP 404 during an outage', async () => {
  let time = 100
  let calls = 0
  const service = createCataloguePageSnapshot({
    apiBase: base, now: () => time, freshMs: 50, staleMs: 500,
    fetchImpl: async () => {
      calls++
      return calls === 1
        ? json(4, [], { totalPages: 3, total: 120 })
        : new Response(null, { status: 503 })
    },
  })
  const missing = await service.get('/shop', 4)
  assert.equal(missing.outOfRange, true)
  time += 100
  await assert.rejects(service.get('/shop', 4), /HTTP 503/)
})

test('rejects malformed, oversized and forged page responses without false product links', async () => {
  const cases = [
    async () => new Response(null, { status: 403 }),
    async () => Response.json({ products: [card(1)], page: 2, perPage: 48, total: 1, totalPages: 1 }),
    async () => json(1),
    async () => json(2, [], { total: 144, totalPages: 3 }),
    async () => new Response('x'.repeat(500), { headers: { 'content-type': 'application/json', 'content-length': '500' } }),
    async () => new Response('{broken json', { headers: { 'content-type': 'application/json' } }),
  ]
  for (const [i, fetchImpl] of cases.entries()) {
    const service = createCataloguePageSnapshot({apiBase:base, fetchImpl, maxBytes: 350})
    await assert.rejects(service.get('/shop', 2), undefined, 'reject malformed case ' + i)
  }
})

test('limits unknown paths and excessive pages, preserving the origin from unsafe redirects', async () => {
  const service = createCataloguePageSnapshot({apiBase: base, fetchImpl: async () => { throw new Error('must not fetch') }})
  for (const [path, page] of [
    ['/account', 1], ['/category/../private', 1], ['/category/unregistered-xyz', 1], ['/shop', 0], ['/shop', 1001], ['/shop', 1.5],
  ]) await assert.rejects(service.get(path, page), RangeError)
  assert.throws(() => createCataloguePageSnapshot({apiBase:'file:///root/secrets'}), /Invalid catalogue API origin/)
})

test('enforces a concurrent request budget across unique category pages', async () => {
  let finish
  const wait = new Promise(resolve => { finish = resolve })
  const service = createCataloguePageSnapshot({
    apiBase: base, maxConcurrent: 1, fetchImpl: async input => { await wait; return json(Number(new URL(input).searchParams.get('page'))) },
  })
  const first = service.get('/shop', 1)
  await assert.rejects(service.get('/category/pc-laptops', 2), /concurrency budget/)
  finish()
  await first
})
