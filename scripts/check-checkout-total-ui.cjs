// Fixture-only checkout acceptance: browser may POST to intercepted local
// mocks, but no customer account, WooCommerce order or payment provider exists.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = 'http://127.0.0.1:4273'

const fixtureProduct = {
  id: 90110,
  slug: 'fixture-low-cost-usb-cable',
  name: 'Fixture low-cost USB cable',
  type: 'simple',
  status: 'publish',
  stock_status: 'instock',
  stockStatus: 'instock',
  stock_quantity: 20,
  manage_stock: true,
  in_stock: true,
  purchasable: true,
  canAddToCart: true,
  can_add_to_cart: true,
  price: '100',
  regular_price: '100',
  images: [],
  categories: [{ id: 99, slug: 'accessories', name: 'Accessories' }],
  sellerKey: 'digitalhood',
  sellerStoreName: 'Fixture Store',
}

async function scenario(browser, authoritativeTotal, shouldRequestProvider) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 }, serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  const counts = { orders: 0, mobile: 0, unexpectedCommerce: [] }
  const orderId = 90770
  try {
    await context.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      const path = url.pathname
      if (req.method() === 'OPTIONS') return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type,authorization',
        },
      }).catch(() => {})
      if ((path === '/api/products/slug/fixture-low-cost-usb-cable' ||
           path === '/api/products/90110') && req.method() === 'GET') {
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': origin },
          json: { success: true, product: fixtureProduct },
        }).catch(() => {})
      }
      if (path === '/api/create-order' && req.method() === 'POST') {
        counts.orders += 1
        const body = JSON.parse(req.postData() || '{}')
        assert.equal(body.paymentMethod, 'mobile')
        assert.deepEqual(body.lineItems.map(x => [x.productId, x.quantity]), [[90110, 1]])
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': origin },
          json: { success: true, order: {
            id: orderId, number: 'FIX-' + orderId, status: 'pending',
            total: authoritativeTotal, currency: 'ZMW',
            recoveryAccess: { token: 'synthetic-nonlive-token', url: '' },
          } },
        }).catch(() => {})
      }
      if (path === '/api/lenco/mobile-money' && req.method() === 'POST') {
        counts.mobile += 1
        const body = JSON.parse(req.postData() || '{}')
        assert.equal(Number(body.amount), 130)
        assert.equal(Number(body.orderId), orderId)
        return route.fulfill({
          status: 200, headers: { 'access-control-allow-origin': origin },
          json: { success: true, pending: true, paid: false, reference: 'FIX-REF', statusToken: 'fixture' },
        }).catch(() => {})
      }
      if (path === '/api/lenco/verify' && req.method() === 'POST') {
        return route.fulfill({
          status: 200, headers: { 'access-control-allow-origin': origin },
          json: { success: true, paid: false, pending: true, status: 'pending', statusToken: 'fixture' },
        }).catch(() => {})
      }
      if (path.startsWith('/api/') || path.includes('/wp-json/')) {
        if (!['GET', 'HEAD'].includes(req.method())) counts.unexpectedCommerce.push({ method: req.method(), path })
        return route.fulfill({status: 200,headers:{'access-control-allow-origin':origin},
          json:{ success:true, products:[], categories:[], items:[], addresses:[], customer:null, notifications:[] }}).catch(() => {})
      }
      return url.origin === origin || url.protocol === 'data:'
        ? route.continue().catch(() => {}) : route.abort().catch(() => {})
    })
    const page = await context.newPage()
    // Use real browser shopping interactions. Raw localStorage injection
    // does not necessarily hydrate Zustand's in-memory state as a real Add
    // to cart does, and a synthetic direct /checkout load can show empty cart.
    await page.goto(origin + '/product/fixture-low-cost-usb-cable', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: fixtureProduct.name, exact: true }).waitFor({ timeout: 15000 })
    const addToCart = page.getByTestId('product-add-to-cart')
    await addToCart.waitFor()
    assert.equal(await addToCart.isEnabled(), true)
    await addToCart.click()
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem('digitalhood-cart') || '{}')?.state?.items?.some(item => item.productId === 90110)
    )
    // The real ProductPage addItem wrote the guest-cart record through
    // Zustand. A fresh CartPage navigation must rehydrate that genuine record,
    // as also covered by the existing variable-product browser suite. Avoid
    // clicking header cart controls placed off-viewport at mobile width.
    await page.goto(origin + '/cart', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'Cart', exact: true }).waitFor()
    await page.getByRole('button', { name: /Checkout 1 selected/ }).click()
    await page.getByRole('heading', { name: 'Checkout', exact: true }).waitFor({ timeout: 15000 }).catch(async () => {
      const body = (await page.locator('body').innerText()).slice(0, 1600)
      const persisted = await page.evaluate(() => localStorage.getItem('digitalhood-cart'))
      throw new Error('Real cart -> checkout fixture did not hydrate: ' + JSON.stringify({body,persisted,url:page.url()}))
    })
    // The buyer has not chosen a destination. No location-specific price,
    // timing promise, or payment element may appear with guessed Lusaka fields.
    const city = page.getByRole('textbox', { name: 'City' })
    const province = page.getByRole('textbox', { name: 'Province' })
    assert.equal(await city.inputValue(), '')
    assert.equal(await province.inputValue(), '')
    await page.getByText('Enter city and province', { exact: true }).waitFor()
    await page.getByText('Calculated after address', { exact: true }).waitFor()
    await page.getByText('Enter your delivery city and province to see charges and timing.').waitFor()
    await page.getByRole('textbox', { name: 'Full name' }).fill('Fixture Buyer')
    await page.getByRole('textbox', { name: 'Email' }).fill('fixture@example.invalid')
    await page.getByRole('textbox', { name: 'Delivery contact number' }).fill('0971000000')
    await page.getByRole('textbox', { name: 'Street address' }).fill('Fixture Lane, plot 1')
    await city.fill('Lusaka')
    await page.getByText('Enter city and province', { exact: true }).waitFor()
    await province.fill('Lusaka')
    await page.getByText('Lusaka Delivery', { exact: false }).first().waitFor()
    await page.getByText('K30.00', { exact: true }).first().waitFor()
    await page.getByText('Mobile Money', { exact: true }).first().click()
    await page.getByLabel('Mobile Money Payment Number').fill('0971234567')
    await page.getByRole('button', { name: /Place order/ }).click()

    if (shouldRequestProvider) {
      for (let attempt = 0; attempt < 40 && counts.mobile === 0; attempt += 1) {
        await page.waitForTimeout(200)
      }
      assert.equal(counts.mobile, 1, 'matched order quote permits exactly one fixture provider request')
    } else {
      await page.getByText(/Your order total changed before Mobile Money payment/).first().waitFor({ timeout: 15000 })
      assert.equal(counts.mobile, 0, 'mismatched order amount must never request a Mobile Money approval')
      assert.match(await page.locator('body').innerText(), /No approval request was sent/)
    }
    assert.equal(counts.orders, 1, 'one idempotent synthetic order request')
    assert.deepEqual(counts.unexpectedCommerce, [], 'no other commerce mutations permitted')
    return { authoritativeTotal, shouldRequestProvider, ...counts }
  } finally {
    await context.close()
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  try {
    const blocked = await scenario(browser, '135.00', false)
    const matched = await scenario(browser, '130.00', true)
    console.log('Checkout quote browser acceptance passed: mismatched order blocks Lenco; matching order uses fixture only.', { blocked, matched })
  } finally {
    await browser.close()
  }
}

main().catch(e => { console.error(e); process.exitCode = 1 })
