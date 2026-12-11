// Fixture-only browser test for /category/:slug?page=N. Never sends live
// requests, payment operations, mutations or customer account traffic.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const { spawn } = require('node:child_process')

const previewOrigin = 'http://127.0.0.1:4273'
const seoOrigin = 'http://127.0.0.1:4377'
const apiOrigin = 'http://127.0.0.1:4378'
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

async function startIsolatedCatalogueServer() {
  // A fully local HTTP fixture; never queries DigitalHood production services.
  const fixtureApi = createServer((req, res) => {
    const url = new URL(req.url, apiOrigin)
    if (url.pathname !== '/api/search/products' || req.method !== 'GET') {
      res.writeHead(404).end()
      return
    }
    const requested = Number(url.searchParams.get('page'))
    const response = {
      success: true, products: requested > 3 ? [] : [
        fixtureProduct(requested),
        { ...fixtureProduct(requested), id: 6317, slug: 'secret-test-id-alias', name: 'DO NOT SHOW TEST ITEM' },
      ],
      page: requested, perPage: 48, totalPages: 3, total: 144,
    }
    if (requested === 5) {
      res.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'fixture outage' }))
      return
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(response))
  })
  await new Promise((resolve, reject) => {
    fixtureApi.once('error', reject)
    fixtureApi.listen(4378, '127.0.0.1', resolve)
  })
  let server
  let stderr = ''
  try {
    server = spawn(process.execPath, ['server.js'], {
      cwd: process.cwd(),
      env: { ...process.env, PORT: '4377', PAYMENTS_API_URL: apiOrigin },
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    server.stderr.on('data', chunk => { stderr += chunk.toString().slice(0, 1000) })
    let ready = false
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        if ((await fetch(seoOrigin + '/about')).ok) { ready = true; break }
      } catch {}
      if (server.exitCode !== null) break
      await new Promise(resolve => setTimeout(resolve, 250))
    }
    if (!ready) throw new Error('Isolated SSR fixture failed to start: ' + stderr.slice(-900))
    return async () => {
      server.kill()
      fixtureApi.closeAllConnections()
      await new Promise(resolve => fixtureApi.close(resolve))
    }
  } catch (error) {
    server?.kill()
    fixtureApi.closeAllConnections()
    await new Promise(resolve => fixtureApi.close(resolve))
    throw error
  }
}

async function main() {
  const stopFixture = await startIsolatedCatalogueServer()
  try {
  // The first-response checks use a local catalogue HTTP fixture.
  // They do not depend on Cloudflare or the live payments service.
  const raw = await fetch(seoOrigin + categoryPath + '?page=2')
  assert.equal(raw.status, 200)
  const firstHtml = await raw.text()
  assert.match(firstHtml, /<title>Laptops &amp; Computers in Zambia — Page 2 \| DigitalHood<\/title>/)
  assert.match(firstHtml, /<link rel="canonical" href="https:\/\/store\.digitalhood\.info\/category\/pc-laptops\?page=2"/)
  assert.match(firstHtml, /<h1>Laptops &amp; computers — Page 2<\/h1>/)
  assert.match(firstHtml, /<h2>Products on this page<\/h2>/)
  assert.match(firstHtml, /href="\/product\/fixture-laptop-page-2">Fixture Laptop Page 2<\/a>/)
  assert.match(firstHtml, /href="\/category\/pc-laptops\?page=3">Next catalogue page<\/a>/)
  assert.doesNotMatch(firstHtml, /DO NOT SHOW TEST ITEM|secret-test-id-alias|Fixture Laptop Page 1/)
  assert.equal(raw.headers.get('X-DigitalHood-Initial-Catalogue'), 'MISS')
  const pageOne = await fetch(seoOrigin + categoryPath)
  assert.equal(pageOne.status, 200)
  const pageOneHtml = await pageOne.text()
  assert.match(pageOneHtml, /href="\/product\/fixture-laptop-page-1">Fixture Laptop Page 1<\/a>/)
  assert.match(pageOneHtml, /href="\/category\/pc-laptops\?page=2">Next catalogue page<\/a>/)
  const outOfRange = await fetch(seoOrigin + categoryPath + '?page=4')
  assert.equal(outOfRange.status, 404)
  assert.match(await outOfRange.text(), /dh-initial-catalogue-missing/)
  const upstreamOutage = await fetch(seoOrigin + categoryPath + '?page=5')
  assert.equal(upstreamOutage.status, 200, 'transient API failure must not manufacture a 404')
  assert.equal(upstreamOutage.headers.get('X-DigitalHood-Initial-Catalogue'), 'UNAVAILABLE')
  const outageHtml = await upstreamOutage.text()
  assert.doesNotMatch(outageHtml, /dh-initial-catalogue-missing/)
  assert.match(outageHtml, /<meta name="robots" content="index,follow,max-image-preview:large"/)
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
  console.log('Catalogue pagination browser acceptance passed: local SSR product links, 404/503 distinction, hydrated page 2 and filtered noindex.')
  } finally {
    await stopFixture()
  }
}

main().catch(err => { console.error(err); process.exitCode = 1 })
