import fs from 'fs/promises'
import path from 'path'
import { buildSellPageSeo } from './sellLandingPage.js'
import { getPublicPolicy } from './supportPages.js'
import { buildServiceSeo } from './servicePages.js'
import { getPilotProductContent } from '../shared/pilotProductContent.js'
import { isTestCatalogueListing } from '../shared/publicCataloguePolicy.js'
import { cleanCatalogueText } from '../shared/catalogueText.js'
import { getStorefrontInitialPage } from '../shared/storefrontInitialPages.js'
import { getBrowseQuerySeo } from '../shared/browsePagination.js'
import { resolveSellerDomainForKey } from './sellerDomains.js'
import { getActiveSellerCanonical } from '../shared/sellerCanonical.js'
import { withDeadline } from './withDeadline.js'

const SITE = 'https://store.digitalhood.info'
const API = process.env.PAYMENTS_API_URL || 'https://payments.digitalhood.info'
const NAME = 'DigitalHood'
const DEFAULT_TITLE = 'DigitalHood Zambia | Phones, Laptops, Accessories & Repairs'
const DEFAULT_DESCRIPTION =
  "Shop phones, laptops, accessories, repairs and trusted tech services in Zambia. DigitalHood is building Zambia's most reliable online marketplace."
const IMAGE = `${SITE}/logo.jpg`
const START = '<!-- DIGITALHOOD_SEO_START -->'
const END = '<!-- DIGITALHOOD_SEO_END -->'

const STATIC = {
  '/about': ['About DigitalHood Marketplace Zambia', 'Learn about DigitalHood Creations Limited and our mission to build a trusted, secure and scalable online marketplace in Zambia.'],
  '/contact': ['Contact DigitalHood Zambia', 'Contact DigitalHood Marketplace for sales, customer service and marketplace support in Zambia.'],
  '/support': ['DigitalHood Marketplace Support', 'Get help with DigitalHood Marketplace orders, products, payments and account questions.'],
  '/privacy': ['DigitalHood Privacy Policy', 'Read how DigitalHood handles personal information and protects marketplace users.'],
  '/marketplace-terms': ['DigitalHood Marketplace Terms', 'Read the rules and responsibilities that apply to DigitalHood Marketplace users.'],
}

const ALIASES = {
  '/buy-iphone-zambia': '/iphone-zambia',
  '/buy-samsung-zambia': '/samsung-phones-zambia',
  '/buy-laptop-zambia': '/laptops-zambia',
  '/phone-repair-lusaka': '/screen-repair-zambia',
}

const NOINDEX = [
  '/cart', '/checkout', '/wishlist', '/recently-viewed', '/track-order',
  '/account', '/login', '/register', '/forgot-password', '/reset-password',
  '/order-complete', '/seller-feedback', '/seller-resolutions', '/visual-search',
  '/orders', '/support/track', '/sitemap', '/blog',
]

const esc = (value) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const text = (value) => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const absolute = (value, fallback = SITE) => {
  try { return new URL(value || fallback, SITE).toString() } catch { return fallback }
}
const normalize = (pathname = '/') => pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/'
const decode = (value) => {
  try {
    const decoded = decodeURIComponent(value)
    return decoded && decoded.length <= 200 && !/[\u0000-\u001f\u007f]/.test(decoded) ? decoded : ''
  } catch { return '' }
}
const finite = (value) => value != null && String(value).trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null
const json = (value) => JSON.stringify(value)
  .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')

function fetchJson(url, timeoutMs = 4000) {
  return withDeadline(timeoutMs, async signal => {
    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    if (response.status === 404 || response.status === 410) return null
    if (!response.ok) throw new Error(`Catalogue lookup returned HTTP ${response.status}`)
    const payload = await response.json()
    if (payload === null) throw new Error('Empty catalogue response')
    return payload
  })
}

async function fetchPublicProduct(slug) {
  const endpoint = /^\d+$/.test(slug) ? slug : `slug/${encodeURIComponent(slug)}`
  try {
    const data = await fetchJson(`${API}/api/products/${endpoint}?include_variations=0`, 6000)
    if (data === null) return null
    const product = data?.product || data
    if (!product?.id || !product.name) throw new Error('Catalogue response was incomplete')
    return product
  } catch (cause) {
    const error = new Error('Product catalogue temporarily unavailable', { cause })
    error.statusCode = 503
    throw error
  }
}

function shortDescription(value, limit) {
  const description = cleanCatalogueText(value, 10000)
  if (description.length <= limit) return description
  const prefix = description.slice(0, limit - 1)
  const wordEnd = prefix.lastIndexOf(' ')
  return `${wordEnd > 0 ? prefix.slice(0, wordEnd) : prefix}…`
}

function base(pathname = '/') {
  const path = normalize(ALIASES[pathname] || pathname)
  const policy = getPublicPolicy(path)
  const storefrontPage = getStorefrontInitialPage(path)
  const [title, description] = policy ? [policy.title, policy.subtitle]
    : storefrontPage ? [storefrontPage.title, storefrontPage.description]
      : STATIC[path] || [DEFAULT_TITLE, DEFAULT_DESCRIPTION]
  const noindex = NOINDEX.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  return { title, description, path, image: IMAGE, type: 'website', noindex, graph: [] }
}

function availability(product) {
  const status = String(product?.stockStatus || product?.stock_status || '').toLowerCase()
  if (status === 'outofstock' || product?.canAddToCart === false || product?.can_add_to_cart === false) return 'https://schema.org/OutOfStock'
  if (status === 'onbackorder') return 'https://schema.org/BackOrder'
  if (status === 'preorder') return 'https://schema.org/PreOrder'
  if (status === 'instock' || product?.inStock === true || product?.is_in_stock === true) return 'https://schema.org/InStock'
  return undefined
}

function condition(product) {
  const value = String(product?.condition || product?.item_condition || product?.product_condition || '').toLowerCase().replace(/[^a-z]/g, '')
  if (value.includes('refurb')) return 'https://schema.org/RefurbishedCondition'
  if (value.includes('used') || value.includes('preowned')) return 'https://schema.org/UsedCondition'
  if (value.includes('damaged')) return 'https://schema.org/DamagedCondition'
  if (value.includes('new')) return 'https://schema.org/NewCondition'
  return undefined
}

function productGraph(product, path, sellerCanonicalUrl = '', canonicalUrl = '') {
  const url = absolute(canonicalUrl || path)
  const price = finite(product?.price)
  const rating = finite(product?.averageRating || product?.average_rating)
  const count = finite(product?.ratingCount || product?.rating_count || product?.reviewCount || product?.review_count)
  const sellerName = text(product?.sellerStoreName || product?.seller_store_name || product?.seller?.storeName || NAME)
  const sellerKey = text(product?.sellerKey || product?.seller_key || product?.seller?.key || 'digitalhood')
  const sellerUrl = sellerCanonicalUrl || absolute(`/seller/${encodeURIComponent(sellerKey)}`)
  const images = Array.from(new Set([
    product?.imageOriginal, product?.imageLarge, product?.image,
    ...(Array.isArray(product?.images) ? product.images.map((item) => typeof item === 'string' ? item : item?.src || item?.url) : []),
  ].filter(Boolean).map((item) => absolute(item))))
  const schema = {
    '@type': 'Product', '@id': `${url}#product`, url,
    name: cleanCatalogueText(product?.name, 240),
    description: cleanCatalogueText(product?.shortDescription || product?.short_description || product?.description || product?.name, 10000),
    image: images, productID: `woocommerce:${product?.id}`,
    ...(product?.sku ? { sku: product.sku } : {}),
    ...(product?.gtin || product?.ean ? { gtin: product.gtin || product.ean } : {}),
    ...(product?.mpn ? { mpn: product.mpn } : {}),
    ...(rating && count && rating > 0 && count > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating, ratingCount: count, bestRating: 5, worstRating: 1 } } : {}),
  }
  if (price !== null && price >= 0) {
    schema.offers = {
      '@type': 'Offer', '@id': `${url}#offer`, url, price: price.toFixed(2),
      priceCurrency: 'ZMW', availability: availability(product),
      ...(condition(product) ? { itemCondition: condition(product) } : {}),
      seller: { '@type': 'Organization', '@id': `${sellerUrl}#seller`, name: sellerName, url: sellerUrl },
    }
  }
  return [schema, {
    '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${SITE}/shop` },
      { '@type': 'ListItem', position: 3, name: text(product?.name) },
    ],
  }]
}

async function productSeo(slug, options = {}) {
  const product = await fetchPublicProduct(slug)
  if (!product || (product.status && product.status !== 'publish')) return null
  const productSellerKey = text(product?.sellerKey || product?.seller_key || product?.seller?.key)
  if (options.sellerKey && productSellerKey !== text(options.sellerKey)) return null
  const canonicalSlug = product.slug || slug
  const path = `/product/${encodeURIComponent(canonicalSlug)}`
  const canonicalUrl = options.canonicalUrl || absolute(path)
  if (isTestCatalogueListing({ id: product.id, slug: canonicalSlug })) {
    return { ...base(path), title: 'Product unavailable', canonicalUrl, noindex: true, statusCode: 404 }
  }

  const pilot = getPilotProductContent(canonicalSlug)
  const title = pilot?.title || cleanCatalogueText(product.name, 240)
  const description = pilot?.description || shortDescription(product.shortDescription || product.short_description || product.description, 420) || `View ${title} on DigitalHood Marketplace Zambia.`
  const image = absolute(product.imageOriginal || product.imageLarge || product.image, IMAGE)
  const stock = availability(product)
  const category = Array.isArray(product.categories)
    ? product.categories.find((entry) => /^[a-z0-9-]+$/.test(entry?.slug || '') && entry.slug !== 'categorizes')
    : null
  const sellerDomain = productSellerKey && !options.sellerCanonicalUrl
    ? await fetchJson(`${API}/api/public/storefront-hosts/seller/${encodeURIComponent(productSellerKey)}`).catch(() => null)
    : null
  const sellerCanonicalUrl = options.sellerCanonicalUrl || sellerDomain?.domain?.url || ''
  return {
    title, description: shortDescription(description, 165), path, canonicalUrl, image,
    type: 'product', noindex: false,
    graph: productGraph({ ...product, name: title, shortDescription: description }, path, sellerCanonicalUrl, canonicalUrl),
    product: {
      name: title, description, image, alt: title, price: finite(product.price),
      inStock: stock === 'https://schema.org/InStock' ? true : stock === 'https://schema.org/OutOfStock' ? false : undefined,
      variable: product.type === 'variable',
      categoryName: category?.name, categoryPath: category ? `/category/${category.slug}` : undefined,
    },
  }
}

async function sellerSeo(key, options = {}) {
  let seller
  try {
    const data = await fetchJson(`${API}/api/public/sellers/${encodeURIComponent(key)}`)
    if (data === null) return null
    seller = data?.seller
    if (!seller?.key) throw new Error('Incomplete seller profile')
  } catch (cause) {
    // Reuse the HTTP retry path instead of telling crawlers to remove a valid seller.
    throw Object.assign(new Error('Seller profile temporarily unavailable', { cause }), { statusCode: 503 })
  }
  const path = options.canonicalPath || `/seller/${encodeURIComponent(seller.key)}`
  const suffix = process.env.SELLER_STOREFRONT_SUFFIX || process.env.VITE_SELLER_STOREFRONT_SUFFIX || 'store.digitalhood.info'
  // The branded homepage remains self-canonical. Central seller profiles
  // prefer the same active hostname without redirecting marketplace shoppers.
  const mapping = options.canonicalUrl ? null : await resolveSellerDomainForKey(seller.key, { apiBase: API, suffix })
  const url = options.canonicalUrl || getActiveSellerCanonical(mapping, seller.key, suffix) || absolute(path)
  const description = text(seller.tagline || seller.description || `Shop products from ${seller.storeName} on DigitalHood Marketplace Zambia.`)
  const graph = [
    { '@type': 'ProfilePage', '@id': `${url}#profile`, url, name: `${text(seller.storeName)} on DigitalHood`, description, mainEntity: { '@id': `${url}#seller` } },
    { '@type': 'Organization', '@id': `${url}#seller`, name: text(seller.storeName), url, description, ...(seller.profilePhotoUrl ? { image: absolute(seller.profilePhotoUrl) } : {}) },
  ]
  return { title: text(seller.storeName), description, path, canonicalUrl: url, image: absolute(seller.profilePhotoUrl, IMAGE), type: 'profile', noindex: false, graph }
}

export async function buildServerSeo(pathname, options = {}) {
  const path = normalize(pathname)
  const service = buildServiceSeo(path)
  if (service) return service
  if (path === '/sell') return buildSellPageSeo()
  const product = path.match(/^\/product\/([^/]+)$/)
  if (product) {
    const slug = decode(product[1])
    if (isTestCatalogueListing({ id: slug, slug })) {
      return { ...base(path), title: 'Product unavailable', canonicalUrl: options.canonicalUrl, noindex: true, statusCode: 404 }
    }
    const seo = slug ? await productSeo(slug, options) : null
    return seo || { ...base(path), title: 'Product unavailable', canonicalUrl: options.canonicalUrl, noindex: true, statusCode: 404 }
  }
  const seller = path.match(/^\/(?:seller|stores)\/([^/]+)$/)
  if (seller) {
    const key = decode(seller[1])
    return key ? (await sellerSeo(key, options)) || { ...base(path), noindex: true } : { ...base(path), noindex: true }
  }
  if (path === '/') {
    const graph = [
      { '@type': 'OnlineStore', '@id': `${SITE}/#organization`, name: NAME, legalName: 'DigitalHood Creations Limited', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: IMAGE }, description: DEFAULT_DESCRIPTION, email: 'contact@digitalhood.info', telephone: '+260 971 047 570', address: { '@type': 'PostalAddress', addressLocality: 'Lusaka', addressRegion: 'Lusaka', addressCountry: 'ZM' } },
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'DigitalHood Marketplace', alternateName: ['DigitalHood', 'DigitalHood Zambia'], inLanguage: 'en-ZM', publisher: { '@id': `${SITE}/#organization` } },
    ]
    return { ...base('/'), graph }
  }
  // Search results and refined filters change with user input and are not stable
  // indexable catalogue landing pages.
  if (path === '/search') return { ...base(path), title: 'Search DigitalHood products', noindex: true }
  const querySeo = getBrowseQuerySeo(path, options.search || '')
  if (querySeo && getStorefrontInitialPage(path)) {
    const page = base(path)
    return {
      ...page,
      path: querySeo.canonicalPath,
      noindex: page.noindex || querySeo.noindex,
      title: querySeo.indexablePage ? `${page.title} — Page ${querySeo.page}` : page.title,
      description: querySeo.indexablePage
        ? `${page.description} Browse page ${querySeo.page} of the catalogue.`
        : page.description,
    }
  }
  return base(path)
}

function head(seo) {
  const title = seo.title.toLowerCase().includes(NAME.toLowerCase()) ? seo.title : `${seo.title} | ${NAME}`
  const canonical = seo.canonicalUrl || absolute(seo.path)
  const robots = seo.noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large'
  const ld = seo.noindex || !seo.graph?.length ? '' : `<script type="application/ld+json" data-digitalhood-json-ld="page" data-digitalhood-ssr-path="${esc(seo.path)}">${json({ '@context': 'https://schema.org', '@graph': seo.graph })}</script>`
  return `${START}\n<title>${esc(title)}</title>\n<meta name="description" content="${esc(seo.description)}" />\n<meta name="robots" content="${robots}" />\n<meta name="googlebot" content="${robots}" />\n<link rel="canonical" href="${esc(canonical)}" />\n<meta property="og:title" content="${esc(title)}" />\n<meta property="og:description" content="${esc(seo.description)}" />\n<meta property="og:type" content="${esc(seo.type || 'website')}" />\n<meta property="og:url" content="${esc(canonical)}" />\n<meta property="og:image" content="${esc(seo.image || IMAGE)}" />\n<meta property="og:locale" content="en_ZM" />\n<meta property="og:site_name" content="DigitalHood" />\n<meta name="twitter:card" content="summary_large_image" />\n<meta name="twitter:title" content="${esc(title)}" />\n<meta name="twitter:description" content="${esc(seo.description)}" />\n<meta name="twitter:image" content="${esc(seo.image || IMAGE)}" />\n${ld}\n${END}`
}

export function injectSeo(html, seo) {
  const pattern = new RegExp(`${START}[\\s\\S]*?${END}`)
  const markup = head(seo)
  return pattern.test(html) ? html.replace(pattern, () => markup) : html.replace('</head>', () => `${markup}\n</head>`)
}

let cachedIndex = null
export async function getIndexHtml(distDir) {
  if (cachedIndex) return cachedIndex
  cachedIndex = await fs.readFile(path.join(distDir, 'index.html'), 'utf8')
  return cachedIndex
}
