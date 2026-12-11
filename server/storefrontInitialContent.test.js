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

test('shops initial HTML links to validated public sellers and safely preloads those same cards', () => {
  const rows = [
    { key: 'seller-123', storeName: 'Example & Co', tagline: 'Technology <accessories>' },
    { key: 'seller-123', storeName: 'Duplicate shop' },
    { key: '../contact', storeName: 'Invalid destination' },
    { key: 'another-store', storeName: 'Another store', tagline: '</script><script>alert(1)</script>' },
    { key: 'without-name', storeName: '\n\n' },
  ]
  const html = injectStorefrontInitialContent(template, '/shops/', { sellers: rows })
  assert.match(html, /<main id="main-content"><h1>Marketplace shops<\/h1>/)
  assert.match(html, /<a href="\/seller\/seller-123">Example &amp; Co<\/a> <span>Technology &lt;accessories&gt;<\/span>/)
  assert.match(html, /<a href="\/seller\/another-store">Another store<\/a>/)
  assert.doesNotMatch(html, /Duplicate shop|Invalid destination|without-name|<script>alert/)

  const preload = html.match(/<\/noscript><\/div><\/div>\s*<script id="dh-storefront-sellers" type="application\/json">([^<]+)<\/script>/)?.[1]
  assert.ok(preload, 'seller preload is outside the React root and cannot include a literal closing script tag')
  assert.deepEqual(JSON.parse(preload), [rows[0], rows[3]])
  assert.doesNotMatch(injectStorefrontInitialContent(template, '/shop', { sellers: rows }), /dh-storefront-sellers|\/seller\/seller-123/)
})

test('shops serves useful directory context and navigation when no seller snapshot is available', () => {
  const html = injectStorefrontInitialContent(template, '/shops')
  assert.match(html, /<h1>Marketplace shops<\/h1>/)
  assert.match(html, /Find shops on DigitalHood Marketplace in Zambia\./)
  for (const path of ['/shop', '/categories', '/sell']) {
    assert.ok(html.includes(`href="${path}"`))
  }
  assert.doesNotMatch(html, /dh-storefront-sellers|<h2>Seller directory<\/h2>/)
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

test('audited category routes use dedicated SEO metadata and crawlable initial links', () => {
  const auditedSlugs = [
    'games', 'chargers', 'screen-protectors', 'trackers', 'lcd', 'camera-protector',
    'cases', 'casing', 'bluetooth', 'console', 'power-cable', 'car-accessories',
    'printers', 'aux', 'microphone', 'phones', 'smartphones', 'chargers-2',
    'wireless-earphones', 'battery', 'smartphone-housing', 'sunglasses',
    'iphone-case', 'macbook',
  ]

  for (const slug of auditedSlugs) {
    const path = `/category/${slug}`
    const page = getStorefrontInitialPage(path)
    assert.ok(page, `${path}: initial metadata must exist`)
    assert.ok(page.title.includes('Zambia'), `${path}: specific local page title`)
    assert.notEqual(page.title, 'DigitalHood Zambia | Phones, Laptops, Accessories & Repairs')
    assert.ok(page.description.length > 75, `${path}: meaningful description`)

    const html = injectStorefrontInitialContent(template, path)
    assert.ok(html.includes(`<h1>${page.heading.replace(/&/g, '&amp;')}</h1>`), `${path}: correct initial H1`)
    assert.ok(html.includes('<a href="/'), `${path}: crawlable related links`)
    assert.ok(page.links.every(({ href }) => href !== path), `${path}: no self-referencing category links`)
  }
})


test('later catalogue pages have unique initial headings without duplicated page-one featured links', () => {
  const normal = injectStorefrontInitialContent(template, '/category/laptop-charger')
  const later = injectStorefrontInitialContent(template, '/category/laptop-charger', { pageNumber: 2 })
  assert.match(normal, /<h1>Laptop chargers<\/h1>/)
  assert.match(later, /<h1>Laptop chargers — Page 2<\/h1>/)
  assert.doesNotMatch(later, /<h2>Explore products<\/h2>/)
  assert.match(later, /<h2>Browse the marketplace<\/h2>/)
  assert.equal([...later.matchAll(/<h1>/g)].length, 1)
})


test('server HTML contains only the actual requested page-two product links and crawlable page transitions', () => {
  const html = injectStorefrontInitialContent(template, '/category/pc-laptops', {
    pageNumber: 2, totalPages: 3,
    products: [
      { id: 991, slug: 'laptop-page-two', name: 'Page two laptop <16GB>' },
      { id: 992, slug: 'laptop-page-two-b', name: 'Laptop & adapter' },
      { id: 6317, slug: 'alias-hidden', name: 'Test item by ID' },
      { id: 993, slug: 'bad/slug', name: 'Bad link' },
    ],
  })
  assert.match(html, /<h1>Laptops &amp; computers — Page 2<\/h1>/)
  assert.match(html, /<h2>Products on this page<\/h2>/)
  assert.match(html, /<a href="\/product\/laptop-page-two">Page two laptop &lt;16GB&gt;<\/a>/)
  assert.match(html, /<a href="\/product\/laptop-page-two-b">Laptop &amp; adapter<\/a>/)
  assert.match(html, /<nav aria-label="Catalogue pagination">/)
  assert.match(html, /<a href="\/category\/pc-laptops\?page=3">Next catalogue page<\/a>/)
  assert.match(html, /<a href="\/category\/pc-laptops">Previous catalogue page<\/a>/)
  assert.doesNotMatch(html, /Test item by ID|alias-hidden|bad\/slug|apple-usb-c-20w|<script>alert/)
  assert.equal([...html.matchAll(/<h1>/g)].length, 1)
})

test('page one links to page two only with a verified multi-page snapshot', () => {
  const first = injectStorefrontInitialContent(template, '/shop', {
    pageNumber: 1, totalPages: 3,
    products: [{ id: 1, slug: 'first-page-cable', name: 'Cable on first page' }],
  })
  assert.match(first, /href="\/shop\?page=2">Next catalogue page<\/a>/)
  assert.match(first, /href="\/product\/first-page-cable">Cable on first page<\/a>/)
  const fallback = injectStorefrontInitialContent(template, '/shop')
  assert.doesNotMatch(fallback, /Next catalogue page/)
  assert.match(fallback, /Explore products/)
  const emptyPage = injectStorefrontInitialContent(template, '/shop', { pageNumber: 9, totalPages: 3, products: [] })
  assert.doesNotMatch(emptyPage, /Explore products|Products on this page|Next catalogue page/)
})
