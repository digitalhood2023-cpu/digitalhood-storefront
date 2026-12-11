// Fixture-only browser test for /category/:slug?page=N. Never sends live
// requests, payment operations, mutations or customer account traffic.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

const previewOrigin = 'http://127.0.0.1:4273'
const seoOrigin = 'http://127.0.0.1:4276'
const categoryPath = '/category/pc-laptops'

function fixtureProduct(page) {
  return {
    id: 9200 + page,
    slug: 'fixture-laptop-page-' + page,
    name: 'Fixture Laptop Page ' + page,
    status: 'publish',
    stock_status: 'instock',
    purchasable: true,
    canAddToCart: true,
    price: '5000',
    image: '',
    categories: [{ id: 99, name: 'Laptops & computers', slug: 'pc-laptops' }],
  }
}

async function waitForSeo(page, canonical, robots) {
  await page.waitForFunction(
    ({ canonical, robots }) =>
      document.querySelector('link[rel="canonical"]')?.getAttribute('href') === canonical &&
      document.querySelector('meta[name="robots"]')?.getAttribute('content') === robots,
    { canonical, robots },
    { timeout: 15000 }
  )
}

async function main() {
  // HTTP first response verification; there is no server-side product API request
  // for these category routes, so checks remain deterministic and read-only.
  const raw = await fetch(seoOrigin + categoryPath + '?page=2')
  assert.equal(raw.status, 200)
  const firstHtml = await raw.text()
  assert.match(firstHtml, /<title>Laptops &amp; Computers in Zambia — Page 2 \| DigitalHood<\/title>/)
  assert.match(firstHtml, /<link rel="canonical" href="https:\/\/store\.digitalhood\.info\/category\/pc-laptops\?page=2"/)
  assert.match(firstHtml, /<h1>Laptops &amp; computers — Page 2<\/h1>/)
  const filter = await fetch(seoOrigin + categoryPath + '?sort=newest&page=2')
  assert.equal(filter.status, 200)
  const filteredHtml = await filter.text()
  assert.match(filteredHtml, /<meta name="robots" content="noindex,nofollow"/)
  assert.match(filteredHtml, /<link rel="canonical" href="https:\/\/store\.digitalhood\.info\/category\/pc-laptops"/)

  const browser = await chromium.launch({ headless: true })
  const calls = []
  const mutations = []
  const failures = []
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    await context.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (!['GET','HEAD'].includes(req.method())) mutations.push(url.pathname)
      if (url.pathname === '/api/categories') {
        // Replicate the late category arrival which used to reset ?page=2 to 1.
        await new Promise(resolve => setTimeout(resolve, 600))
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': '*' },
          json: { categories: [{ id: 99, name: 'Laptops & computers', slug: 'pc-laptops', count: 144 }] },
        }).catch(() => {})
      }
      if (url.pathname === '/api/search/products') {
        const current = Number(url.searchParams.get('page'))
        calls.push({ page: current, category: url.searchParams.get('category'), sort: url.searchParams.get('sort') })
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': '*' },
          json: {
            products: [fixtureProduct(current)],
            total: 144, totalPages: 3, page: current, perPage: 48,
            facets: { categories: [{ value: 'pc-laptops', count: 144 }] },
          },
        }).catch(() => {})
      }
      if (url.pathname.startsWith('/api/') || url.pathname.includes('/wp-json/')) {
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': '*' },
          json: { success: true, products: [], categories: [], items: [] },
        }).catch(() => {})
      }
      return url.origin === previewOrigin || url.protocol === 'data:'
        ? route.continue().catch(() => {})
        : route.abort().catch(() => {})
    })
    const page = await context.newPage()
    page.on('pageerror', error => failures.push(error.message))
    await page.goto(previewOrigin + categoryPath + '?page=2', { waitUntil: 'domcontentloaded' })
    await page.getByText('Fixture Laptop Page 2', { exact: true }).first().waitFor()
    const navigation = page.getByRole('navigation', { name: 'Catalogue product pages' })
    await navigation.getByRole('link', { name: '3', exact: true }).waitFor()
    assert.equal(await navigation.getByRole('link', { name: '3', exact: true }).getAttribute('href'), categoryPath + '?page=3')
    assert.equal(await navigation.getByRole('link', { name: 'Previous' }).getAttribute('href'), categoryPath)
    await waitForSeo(page, 'https://store.digitalhood.info' + categoryPath + '?page=2', 'index,follow,max-image-preview:large')
    // Let the category query resolve; page two must remain the active product page.
    await page.waitForTimeout(850)
    assert.equal(await navigation.locator('[aria-current="page"]').innerText(), '2')
    assert.equal(calls[calls.length - 1].page, 2)
    assert.equal(calls[calls.length - 1].category, 'pc-laptops')

    await navigation.getByRole('link', { name: '3', exact: true }).click()
    await page.getByText('Fixture Laptop Page 3', { exact: true }).first().waitFor()
    await waitForSeo(page, 'https://store.digitalhood.info' + categoryPath + '?page=3', 'index,follow,max-image-preview:large')
    assert.equal(new URL(page.url()).searchParams.get('page'), '3')
    assert.equal(await navigation.getByRole('link', { name: 'Previous' }).getAttribute('href'), categoryPath + '?page=2')

    await page.goto(previewOrigin + categoryPath + '?page=2&sort=price-high')
    await page.getByText('Fixture Laptop Page 2', { exact: true }).first().waitFor()
    await waitForSeo(page, 'https://store.digitalhood.info' + categoryPath, 'noindex,nofollow')
    assert.ok((await page.getByRole('navigation', { name: 'Catalogue product pages' })
      .getByRole('link', { name: '3', exact: true }).getAttribute('href')).includes('sort=price-high'))

    assert.deepEqual(failures, [], 'hydration should not generate runtime errors')
    assert.equal(mutations.filter(x => /payment|order|checkout|inventory|product/.test(x)).length, 0, 'no commerce writes permitted in browser test')
    await context.close()
  } finally {
    await browser.close()
  }
  console.log('Catalogue pagination browser acceptance passed: SSR, hydrated page 2, next page and filtered noindex.')
}

main().catch(err => { console.error(err); process.exitCode = 1 })
