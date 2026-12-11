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
