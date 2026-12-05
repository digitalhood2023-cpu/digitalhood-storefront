import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { getStorefrontInitialPage, injectStorefrontInitialContent, storefrontCategoryPaths } from './storefrontInitialContent.js'

const template = await readFile(new URL('../index.html', import.meta.url), 'utf8')

test('home and category routes present meaningful headings and direct links before JavaScript loads', () => {
  const home = injectStorefrontInitialContent(template, '/')
  assert.match(home, /data-dh-initial>[\s\S]*<h1>DigitalHood Marketplace<\/h1>/)
  assert.match(home, /<a href="\/category\/pc-laptops">Laptops &amp; computers<\/a>/)
  assert.match(home, /<a href="\/product\/apple-usb-c-20w-power-adapter-fast-charging-original-charger">Apple USB-C 20W Power Adapter<\/a>/)
  assert.match(home, /id="dh-app-shell" style="display:none"/)
  assert.match(home, /id="dh-startup-status"/)
  assert.equal([...home.matchAll(/<h1>/g)].length, 1)

  for (const path of storefrontCategoryPaths) {
    const page = getStorefrontInitialPage(path)
    const html = injectStorefrontInitialContent(template, path)
    assert.ok(page)
    assert.ok(html.includes('<main id="main-content">'))
    assert.ok(page.links.some(({ href }) => href !== path))
  }
  assert.match(injectStorefrontInitialContent(template, '/category/laptop-charger'), /<a href="\/product\/65w-usb-type-c-laptop-car-charger[^\"]+">65W USB-C Laptop Car Charger<\/a>/)
})

test('landing product links accept only safe public catalogue records', () => {
  const html = injectStorefrontInitialContent(template, '/categories', { products: [
    { id: 6317, slug: 'non-test-slug', name: 'Test row by ID' },
    { slug: 'tesyt-prodoct', name: 'Test row by slug' },
    { slug: '//outside.example', name: 'Bad URL' },
    { slug: 'valid-product', name: 'Cable <2 m> $&' },
  ] })
  assert.match(html, /<a href="\/product\/valid-product">Cable &lt;2 m&gt; \$&amp;<\/a>/)
  assert.doesNotMatch(html, /Test row|outside\.example|non-test-slug/)
})

test('initial product body shows real details, escapes text and declines unsafe image URLs', () => {
  const html = injectStorefrontInitialContent(template, '/product/fixture', { product: {
    name: 'Desk stand', description: 'Foldable <stand>', image: 'javascript:alert(1)',
    price: 120, variable: true, inStock: true, categoryName: 'Tech accessories', categoryPath: '/category/accessories',
  } })
  assert.match(html, /<h1>Desk stand<\/h1>/)
  assert.match(html, /<p>Foldable &lt;stand&gt;<\/p>/)
  assert.match(html, /From ZMW\s+120\.00/)
  assert.match(html, /<p>In stock<\/p>/)
  assert.match(html, /<a href="\/lite\/product\/fixture">Low-data catalogue<\/a>/)
  assert.match(html, /<a href="\/category\/accessories">Tech accessories<\/a>/)
  assert.doesNotMatch(html, /javascript:alert/)

  const imageHtml = injectStorefrontInitialContent(template, '/product/fixture', { product: {
    name: 'Desk stand', image: 'https://example.test/stand.webp', alt: 'Stand folded flat', price: null,
  } })
  assert.match(imageHtml, /<img src="https:\/\/example\.test\/stand\.webp" alt="Stand folded flat"/)
  assert.doesNotMatch(imageHtml, /class="dh-initial-price"/)
})

test('initial renderer leaves account and unresolved product pages alone', () => {
  for (const path of ['/checkout', '/account', '/unknown-category', '/product/unknown']) {
    assert.equal(injectStorefrontInitialContent(template, path), template)
  }
})
