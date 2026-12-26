import assert from 'node:assert/strict'
import test from 'node:test'
import { buildServerSeo, injectSeo } from './marketplaceSeo.js'

const appleSlug = 'apple-usb-c-20w-power-adapter-fast-charging-original-charger'

test('publishes cleaned pilot copy with the live canonical and purchase details', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/api/public/storefront-hosts/')) return new Response(null, { status: 404 })
    assert.match(url, new RegExp(`/api/products/slug/${appleSlug}\\?include_variations=0$`))
    return Response.json({ product: {
      id: 6378, slug: appleSlug, name: 'Apple USB-C 20W Power Adapter ? Fast Charging Original Charger',
      status: 'publish', sellerKey: 'digitalhood', stock_status: 'instock', price: '150',
      image: 'https://digitalhood.info/adapter.webp',
      categories: [{ name: 'Wall chargers', slug: 'charger-head' }],
    } })
  })

  const seo = await buildServerSeo(`/product/${appleSlug}`)
  assert.equal(fetch.mock.callCount(), 2)
  assert.equal(seo.title, 'Apple USB-C 20W Power Adapter')
  assert.equal(seo.canonicalUrl, `https://store.digitalhood.info/product/${appleSlug}`)
  assert.equal(seo.product.inStock, true)
  assert.equal(seo.product.categoryPath, '/category/charger-head')
  assert.equal(seo.graph[0].name, seo.title)
  assert.equal(seo.graph[0].description, seo.product.description)
  assert.equal(seo.graph[0].offers.price, '150.00')
  assert.match(injectSeo('<head></head>', seo), /data-digitalhood-json-ld="page"/)
})

test('distinguishes an unavailable catalogue from a removed product', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  const missing = await buildServerSeo('/product/removed-listing')
  assert.equal(missing.statusCode, 404)
  assert.equal(missing.noindex, true)
  fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(buildServerSeo('/product/catalogue-failure'), { statusCode: 503 })
})

test('marks known test records noindex without a lookup or product graph', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch')
  for (const route of ['/product/paypal-trial', '/product/27769']) {
    const seo = await buildServerSeo(route)
    assert.equal(seo.noindex, true)
    assert.equal(seo.statusCode, 404, 'known test products must have a genuine missing-resource HTTP status')
    assert.equal(seo.product, undefined)
    assert.deepEqual(seo.graph, [])
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('supplier shortcodes and double-encoded text cannot leak into Product SEO metadata', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('/api/public/storefront-hosts/')) return new Response(null, { status: 404 })
    return Response.json({ product: {
      id: 93451, slug: 'clear-case-test-fixture',
      name: 'Clear &amp;amp; Flexible Case [xlmodel]-[photo]-[0000]',
      shortDescription: '<p>Fits iPhone &amp; Android [xlmodel]-[photo]-[0000]</p>',
      status: 'publish', price: '25', stock_status: 'instock', sellerKey: 'digitalhood',
    } })
  })

  const seo = await buildServerSeo('/product/clear-case-test-fixture')
  assert.equal(seo.title, 'Clear & Flexible Case')
  assert.equal(seo.description, 'Fits iPhone & Android')
  assert.equal(seo.graph[0].name, 'Clear & Flexible Case')
  assert.equal(seo.graph[0].description, 'Fits iPhone & Android')
  const markup = injectSeo('<head></head>', seo)
  assert.match(markup, /<title>Clear &amp; Flexible Case \| DigitalHood<\/title>/)
  assert.doesNotMatch(markup, /xlmodel|\[photo\]|\[0000\]|&amp;amp;/i)
})

test('account recovery and private utility pages are noindex at initial HTTP render', async () => {
  for (const path of [
    '/forgot-password', '/reset-password', '/order-complete',
    '/seller-feedback', '/seller-resolutions', '/visual-search/temporary-search',
  ]) {
    const seo = await buildServerSeo(path)
    assert.equal(seo.noindex, true, path)
    const html = injectSeo('<head></head>', seo)
    assert.match(html, /<meta name="robots" content="noindex,nofollow" \/>/, path)
    assert.doesNotMatch(html, /data-digitalhood-json-ld="page"/, path)
  }
  for (const path of ['/shop', '/category/pc-laptops', '/returns', '/about']) {
    const seo = await buildServerSeo(path)
    assert.equal(seo.noindex, false, path)
  }
})

test('test identities returned under alternate slugs are also 404 without Product schema', async (t) => {
  const lookup = t.mock.method(globalThis, 'fetch', async () => Response.json({
    product: {
      id: 6317,
      slug: 'alternate-public-slug',
      name: 'Temporary item',
      status: 'publish',
      stock_status: 'instock',
      price: '10',
    },
  }))
  const seo = await buildServerSeo('/product/alternate-public-slug')
  assert.equal(lookup.mock.callCount(), 1)
  assert.equal(seo.noindex, true)
  assert.equal(seo.statusCode, 404)
  assert.deepEqual(seo.graph, [])
  assert.equal(seo.product, undefined)
})


test('server-rendered category pagination uses distinct canonical URLs and stable page titles', async () => {
  const pageTwo = await buildServerSeo('/shop', { search: '?page=2' })
  assert.equal(pageTwo.path, '/shop?page=2')
  assert.equal(pageTwo.noindex, false)
  assert.match(pageTwo.title, /Page 2/)
  assert.match(injectSeo('<head></head>', pageTwo), /<link rel="canonical" href="https:\/\/store\.digitalhood\.info\/shop\?page=2"/)
  const category = await buildServerSeo('/category/pc-laptops', { search: '?page=3&utm_source=search' })
  assert.equal(category.path, '/category/pc-laptops?page=3')
  assert.equal(category.noindex, false)
  assert.match(category.title, /Page 3/)
  const first = await buildServerSeo('/category/pc-laptops', { search: '?page=1' })
  assert.equal(first.path, '/category/pc-laptops')
  assert.doesNotMatch(first.title, /Page 1/)
})

test('faceted catalogue, malformed pagination and search results are noindex at first response', async () => {
  for (const query of ['?q=iphone', '?sort=newest&page=2', '?page=-2', '?page=2&page=3', '?page=1001']) {
    const seo = await buildServerSeo('/shop', { search: query })
    assert.equal(seo.noindex, true, query)
    assert.equal(seo.path, '/shop', query)
    assert.match(injectSeo('<head></head>', seo), /<meta name="robots" content="noindex,nofollow"/)
  }
  const search = await buildServerSeo('/search', { search: '?q=iphone' })
  assert.equal(search.noindex, true)
  assert.equal(search.title, 'Search DigitalHood products')
})

test('active same-seller domain makes the marketplace profile and branded homepage share one canonical', async (t) => {
  const key = 'seller-canonical-fixture'
  const host = 'fixture-shop.store.digitalhood.info'
  const canonical = 'https://' + host + '/'
  const payload = { success: true, seller: { key, storeName: 'Fixture Shop' },
    domain: { publicSellerKey: key, kind: 'canonical', isCanonical: true, availability: 'active',
      hostname: host, canonicalHostname: host, url: 'https://' + host, canonicalUrl: 'https://' + host } }
  t.mock.method(globalThis, 'fetch', async (url) => String(url).includes('/api/public/storefront-hosts/')
    ? Response.json(payload)
    : Response.json({ seller: { key, storeName: 'Fixture Shop', tagline: 'Public fixture' } }))
  const marketplace = await buildServerSeo('/seller/' + key)
  assert.equal(marketplace.path, '/seller/' + key)
  assert.equal(marketplace.canonicalUrl, canonical)
  assert.equal(marketplace.noindex, false)
  assert.equal(marketplace.graph[0].url, canonical)
  assert.equal(marketplace.graph[1].url, canonical)
  const branded = await buildServerSeo('/seller/' + key, { canonicalUrl: canonical, canonicalPath: '/' })
  assert.equal(branded.canonicalUrl, marketplace.canonicalUrl)
  assert.match(injectSeo('<head></head>', marketplace), /rel="canonical" href="https:\/\/fixture-shop\.store\.digitalhood\.info\/"|rel="canonical" href="https:\/\/fixture-shop\.store\.digitalhood\.info\/"/)
})

test('unavailable seller-domain lookup preserves the marketplace seller profile', async (t) => {
  const key = 'seller-no-domain-fixture'
  t.mock.method(globalThis, 'fetch', async (url) => String(url).includes('/api/public/storefront-hosts/')
    ? new Response(null, { status: 404 })
    : Response.json({ seller: { key, storeName: 'Fixture Shop' } }))
  const seo = await buildServerSeo('/seller/' + key)
  assert.equal(seo.canonicalUrl, 'https://store.digitalhood.info/seller/' + key)
  assert.equal(seo.noindex, false)
})

test('canonical policy rejects suspended, other-tenant, retired and unsafe domain mappings', async () => {
  const { getActiveSellerCanonical } = await import('../shared/sellerCanonical.js')
  const key = 'seller-fixture'
  const host = 'fixture-shop.store.digitalhood.info'
  const good = { success: true, seller: { key }, domain: {
    publicSellerKey: key, kind: 'canonical', isCanonical: true, availability: 'active',
    hostname: host, canonicalHostname: host, url: 'https://' + host, canonicalUrl: 'https://' + host,
  } }
  assert.equal(getActiveSellerCanonical(good, key), 'https://' + host + '/')
  for (const changed of [
    { publicSellerKey: 'other-seller' }, { kind: 'retired' },
    { isCanonical: false }, { availability: 'suspended' },
    { canonicalUrl: 'https://example.com/' },
    { canonicalUrl: 'https://' + host + '/product/a' },
    { canonicalUrl: 'https://' + host + '/?unsafe=1' },
    { url: 'http://' + host }, { hostname: 'other.store.digitalhood.info' },
  ]) assert.equal(getActiveSellerCanonical({ ...good, domain: { ...good.domain, ...changed } }, key), '')
  assert.equal(getActiveSellerCanonical({ ...good, seller: { key: 'other-seller' } }, key), '')
})

test('temporary seller failures never emit a successful noindex profile', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
  const path = '/seller/temporary-fixture'
  await assert.rejects(buildServerSeo(path), { statusCode: 503 })
  fetch.mock.mockImplementation(async () => Response.json({}))
  await assert.rejects(buildServerSeo(path), { statusCode: 503 })
  fetch.mock.mockImplementation(async () => new Response(null, { status: 404 }))
  assert.equal((await buildServerSeo(path)).noindex, true)
})

test('public catalogue categories share metadata across HTML, browser and sitemap', async () => {
  const { getStorefrontInitialPage, storefrontCategoryPaths } = await import('../shared/storefrontInitialPages.js')
  const { createSitemapService } = await import('./sitemap.js')
  const origin = 'https://store.digitalhood.info'
  const { xml } = await createSitemapService({
    apiBase: 'https://catalogue.example.test',
    marketplaceOrigin: origin,
    fetchImpl: async () => Response.json({ products: [], total: 0, totalPages: 0 }),
  }).getSitemap()
  for (const slug of [
    'adhesive',
    'external-drive',
    'tablet',
    'harddrive-case',
    'ram',
    'power-supply',
    'computer-monitors',
    'wireless-microphone',
    'massage',
    'hdd-case',
    'portable-speakers',
    'hdd-enclosure',
    'wristwatches',
    'ps',
    'smartphone-repair',
    'screen-replacement',
    'pods',
    'office-accessories',
    'bluetooth-speaker',
    'portable-drive',
    'usb-hub',
    'replacement-parts',
    'glue',
    'gaming',
    'gaming-giftcards',
    'repair-tools',
    'pc-parts',
  ]) {
    const path = '/category/' + slug
    const page = getStorefrontInitialPage(path)
    assert.ok(page?.links.every(link => link.label), path)
    assert.ok(storefrontCategoryPaths.includes(path), path)
    assert.ok(xml.includes('<loc>' + origin + path + '</loc>'), path)
    const seo = await buildServerSeo(path)
    assert.equal(seo.title, page.title, path)
    assert.equal(seo.noindex, false, path)
    assert.equal((await buildServerSeo(path, { search: '?sort=price' })).noindex, true)
  }
  assert.equal(getStorefrontInitialPage('/category/not-a-real-category'), null)
  assert.ok(!xml.includes('/category/not-a-real-category'))
})
