import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const assert = (condition, message) => {
  if (!condition) throw new Error(`SEO validation failed: ${message}`)
}

const app = read('src/App.tsx')
const seo = read('src/components/SEO.tsx')
const marketplaceSeo = read('src/components/MarketplaceSEO.tsx')
const catalogueClient = read('src/lib/woocommerce.ts')
const sellerClient = read('src/api/publicSellers.ts')
const structuredData = read('src/lib/structuredData.ts')
const indexHtml = read('index.html')
const sitemap = read('public/sitemap.xml')
const server = read('server.js')
const serverSeo = read('server/marketplaceSeo.js')
const shopPage = read('src/pages/ShopPage.tsx')
const browsePagination = read('shared/browsePagination.js')
const initialCatalogue = read('server/cataloguePageSnapshot.js')
const initialContent = read('server/storefrontInitialContent.js')

const sitemapService = read('server/sitemap.js')
const sellerDomainServer = read('server/sellerDomains.js')

assert(app.includes('<MarketplaceSEO />'), 'MarketplaceSEO must be mounted globally')
assert(
  initialCatalogue.includes("'/api/search/products'") &&
    initialCatalogue.includes("url.searchParams.set('per_page', String(PAGE_SIZE))") &&
    initialCatalogue.includes('isTestCatalogueListing(product)') &&
    server.includes('cataloguePageSnapshots.get(req.path, browseSeo.page)') &&
    initialContent.includes('Products on this page') &&
    initialContent.includes('Next catalogue page'),
  'indexable catalogue SSR must render bounded requested-page product links and a next-page anchor'
)
assert(
  server.includes("X-DigitalHood-Initial-Catalogue', 'UNAVAILABLE'") &&
    marketplaceSeo.includes("meta[name=\"dh-initial-catalogue-missing\"]"),
  'transient upstream errors must not deindex valid pages and confirmed missing page status must survive hydration'
)

assert(
  shopPage.includes('buildBrowsePageHref(location.pathname, location.search, item)') &&
    shopPage.includes('<nav aria-label="Catalogue product pages"') &&
    shopPage.includes('readNavigableBrowsePage(searchParams.get(\'page\'))'),
  'catalogue pager must render crawlable page links and preserve deep-link URL state'
)
assert(
  server.includes('buildServerSeo(req.path, { search: requestedSearch })') &&
    serverSeo.includes('getBrowseQuerySeo(path, options.search') &&
    marketplaceSeo.includes('getBrowseQuerySeo(path, location.search)') &&
    browsePagination.includes('indexablePage: !noindex && page > 1'),
  'initial and hydrated SEO must share query-aware canonical and robots rules'
)

assert(seo.includes('application/ld+json'), 'SEO component must manage JSON-LD')
assert(seo.includes(".replace(/</g, '\\\\u003c')"), 'JSON-LD must escape HTML opening brackets')
assert(seo.includes('noindex,nofollow'), 'SEO component must support noindex pages')
assert(marketplaceSeo.includes("'/checkout'"), 'checkout must be classified as noindex')
assert(marketplaceSeo.includes("'/account'"), 'account routes must be classified as noindex')
for (const privatePath of ['/forgot-password', '/reset-password', '/order-complete', '/seller-feedback', '/seller-resolutions', '/visual-search']) {
  assert(marketplaceSeo.includes(`'${privatePath}'`), `${privatePath} must be noindex in browser SEO`)
  assert(serverSeo.includes(`'${privatePath}'`), `${privatePath} must be noindex in first response HTML`)
}

assert(marketplaceSeo.includes('buildProductSchema'), 'product schema must be route-aware')
const leanDetailMapper = catalogueClient.slice(
  catalogueClient.indexOf('function mapWooProductDetailResponse('),
  catalogueClient.indexOf('export async function fetchWooProductBySlug(')
)
assert(
  leanDetailMapper.includes('isTestCatalogueListing(product)'),
  'lean public product-detail lookup must block test fixtures after resolving numeric IDs or alternate slugs'
)
assert(
  catalogueClient.includes('{ status: response.status }') &&
    sellerClient.includes('{ status: response.status }') &&
    marketplaceSeo.includes('isConfirmedNotFound(error)'),
  'missing product/seller SEO must distinguish authoritative 404/410 from temporary network and WAF errors'
)

assert(structuredData.includes("'@type': 'OnlineStore'"), 'homepage must identify the online store')
assert(structuredData.includes("'@type': 'Product'"), 'product schema builder is missing')
assert(structuredData.includes('priceCurrency: SITE.currency'), 'product offers must use configured currency')
assert(structuredData.includes('ratingCount > 0'), 'ratings must only be emitted when genuine ratings exist')
assert(!structuredData.includes('SearchAction'), 'retired sitelinks SearchAction must not be emitted')
assert(indexHtml.includes('<html lang="en-ZM">'), 'document language must be en-ZM')
assert(indexHtml.includes('max-image-preview:large'), 'public pages should allow large image previews')
assert(sitemap.includes('http://www.sitemaps.org/schemas/sitemap/0.9'), 'sitemap namespace is invalid')

assert(server.includes('buildServerSeo'), 'server must render route-specific SEO')
assert(server.includes('getIndexHtml(distDir)'), 'server must render the built index template')
assert(server.includes("X-Robots-Tag"), 'server must protect noindex routes at HTTP level')
assert(server.includes("X-Content-Type-Options"), 'server must set basic security headers')
const deadline = read('server/withDeadline.js')
assert(
  serverSeo.includes("import { withDeadline } from './withDeadline.js'") &&
  serverSeo.includes('withDeadline(timeoutMs, async signal =>') &&
  serverSeo.includes('fetch(url, { signal,') &&
  deadline.includes('new AbortController()') && deadline.includes('setTimeout(') &&
  deadline.includes('controller.abort()') && deadline.includes('Promise.race('),
  'remote SEO fetches must have a timeout and release waiting callers'
)
assert(sitemapService.includes('MAX_SITEMAP_PAGES'), 'dynamic sitemap generation must be bounded')
assert(serverSeo.includes("'@type': 'Product'"), 'server-rendered product JSON-LD is missing')
assert(serverSeo.includes("'@type': 'OnlineStore'"), 'server-rendered store JSON-LD is missing')
assert(serverSeo.includes(".replace(/</g, '\\\\u003c')"), 'server JSON-LD must escape HTML opening brackets')
assert(!serverSeo.includes('SearchAction'), 'server must not emit retired SearchAction markup')
// A read-only seller-domain lookup for canonical metadata or sitemap selection
// is not a shopper navigation redirect. Retain the marketplace-origin
// invariant, and enforce actual 200/no-Location behavior in HTTP smoke tests.
const centralHtmlStart = server.indexOf('const seo = await buildServerSeo(req.path, { search: requestedSearch });')
const centralHtmlEnd = server.indexOf("console.error('HTML SEO rendering failed:'", centralHtmlStart)
const centralHtml = server.slice(centralHtmlStart, centralHtmlEnd)
assert(
  centralHtmlStart >= 0 && centralHtmlEnd > centralHtmlStart &&
    centralHtml.includes("return res.type('html').send(html)") &&
    !/res\s*\.\s*redirect\s*\(/.test(centralHtml) &&
    !/resolveSellerDomainForKey\s*\(/.test(centralHtml),
  'central seller pages must remain on the marketplace origin; canonical metadata must not redirect shoppers'
)
assert(serverSeo.includes('seo.canonicalUrl || absolute'), 'server SEO must support branded seller canonical URLs')
assert(sellerDomainServer.includes('isSafeSellerDomainUrl'), 'seller canonical redirects must validate the marketplace suffix')

for (const privatePath of ['/cart', '/checkout', '/wishlist', '/account', '/orders', '/login']) {
  assert(!sitemap.includes(`${privatePath}</loc>`), `${privatePath} must not appear in sitemap`)
}

for (const publicPath of ['/shop', '/sell', '/categories', '/about', '/contact', '/data-protection']) {
  assert(sitemap.includes(`${publicPath}</loc>`), `${publicPath} is missing from sitemap`)
}

assert(app.includes('path="/sell"'), 'public seller recruitment route must be registered')
assert(marketplaceSeo.includes("'/sell'"), 'client SEO must include the seller landing page')
assert(serverSeo.includes('buildSellPageSeo()'), 'server SEO must identify the seller landing page')
assert(server.includes('injectSellLandingContent(html,'), 'seller recruitment copy must be readable before JavaScript')
for (const file of ['src/sections/Header.tsx', 'src/sections/Hero.tsx', 'src/sections/Footer.tsx']) {
  const contents = read(file)
  assert(contents.includes('/sell'), file + ' must link to the public seller landing page')
  assert(!contents.includes('href="https://seller.digitalhood.info"'), file + ' must not bypass the public page')
}

console.log('SEO foundation validation passed')
