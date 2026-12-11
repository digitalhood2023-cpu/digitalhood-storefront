import { escapeHtml as esc } from './liteStorefront.js'
import { getPilotProductContent } from '../shared/pilotProductContent.js'
import { isTestCatalogueListing } from '../shared/publicCataloguePolicy.js'
import { buildBrowsePageHref, MAX_CATALOGUE_PAGE } from '../shared/browsePagination.js'
import {
  getStorefrontFeaturedProducts,
  getStorefrontInitialPage,
  normalizeStorefrontSellers,
  storefrontSellerPreloadId,
} from '../shared/storefrontInitialPages.js'

export { getStorefrontInitialPage, storefrontCategoryPaths } from '../shared/storefrontInitialPages.js'

const styles = `<style data-dh-initial-styles>
.dh-initial{--bg:#f8fafc;--fg:#172033;--muted:#475569;--border:#dbe1ea;--panel:#fff;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,sans-serif;min-height:100vh;min-height:100svh}
.dh-initial *{box-sizing:border-box}.dh-initial a{color:inherit;text-underline-offset:.2em}.dh-initial a:focus-visible{outline:2px solid currentColor;outline-offset:4px}
.dh-initial header,.dh-initial main,.dh-initial footer{max-width:1060px;margin:auto;padding:16px 20px}.dh-initial header,.dh-initial footer{border-bottom:1px solid var(--border)}
.dh-initial header,.dh-initial nav,.dh-initial footer{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px}.dh-initial header>a{font-weight:750}.dh-initial header nav{margin-left:auto}
.dh-initial main{padding-top:clamp(24px,6vw,64px);padding-bottom:36px}.dh-initial h1{font-size:clamp(30px,5vw,50px);line-height:1.14;margin:0 0 12px;overflow-wrap:anywhere}.dh-initial h2{font-size:20px;margin:24px 0 8px}.dh-initial p{max-width:64ch;margin:10px 0 14px;color:var(--muted)}
.dh-initial ul{padding-left:22px;margin:0}.dh-initial li{margin:4px 0}.dh-initial .dh-initial-product{display:grid;grid-template-columns:minmax(160px,280px) 1fr;align-items:start;gap:20px 32px}.dh-initial img{display:block;width:100%;height:auto;background:var(--panel);border:1px solid var(--border);border-radius:12px;aspect-ratio:1;object-fit:contain}.dh-initial .dh-initial-price{color:var(--fg);font-weight:700}.dh-initial footer{font-size:14px;border-top:1px solid var(--border);border-bottom:0}
@media(max-width:600px){.dh-initial header nav{margin-left:0}.dh-initial .dh-initial-product{grid-template-columns:1fr}.dh-initial img{max-width:220px;grid-row:2}}
@media(prefers-color-scheme:dark){html:not([data-theme=light]) .dh-initial{--bg:#0f172a;--fg:#f1f5f9;--muted:#cbd5e1;--border:#475569;--panel:#172033}}
html[data-theme=dark] .dh-initial{--bg:#0f172a;--fg:#f1f5f9;--muted:#cbd5e1;--border:#475569;--panel:#172033}
#dh-startup .dh-startup-heading{color:#15125f;font-size:28px;font-weight:700;margin:0 0 12px}
</style>`

const money = new Intl.NumberFormat('en-ZM', { style: 'currency', currency: 'ZMW', currencyDisplay: 'code' })

function safeImage(value) {
  if (/^\/(?!\/)[a-z0-9/_%.-]+$/i.test(value || '')) return value
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

function plain(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function productLinks(page, products, limit = 6) {
  const links = new Map()
  const candidates = products ?? getStorefrontFeaturedProducts(page.path)
  for (const listing of candidates) {
    if (!listing || isTestCatalogueListing(listing)) continue
    const slug = plain(listing.slug)
    if (!/^[\p{L}\p{N}_-]{1,200}$/u.test(slug)) continue
    const title = getPilotProductContent(slug)?.title || plain(listing.name)
    if (title) links.set(slug, { href: `/product/${encodeURIComponent(slug)}`, label: title })
    if (links.size >= limit) break
  }
  return [...links.values()]
}

function linkList(links) {
  return `<ul>${links.map(({ href, label }) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join('')}</ul>`
}

function renderLanding(page, products, pageNumber = 1, totalPages = null) {
  const laterPage = Number.isSafeInteger(pageNumber) && pageNumber > 1 && pageNumber <= 1_000_000
  // Products from an authoritative page-specific snapshot are displayed only
  // for the page requested. Page one keeps its existing static fallback if the
  // catalogue is unreachable, while later pages never show page-one products.
  const hasSnapshot = Array.isArray(products)
  const listings = hasSnapshot
    ? productLinks(page, products, 48)
    : laterPage ? [] : productLinks(page)
  const heading = laterPage ? `${page.heading} — Page ${pageNumber}` : page.heading
  const description = laterPage
    ? `${page.description} This is catalogue page ${pageNumber}; browse the product listings below.`
    : page.description

  const validPages = Number.isSafeInteger(totalPages) && totalPages >= 1 && totalPages <= 10_000
  const initialPagination = validPages && pageNumber <= totalPages
    ? [
        pageNumber > 1
          ? { href: buildBrowsePageHref(page.path, '', pageNumber - 1), label: 'Previous catalogue page' }
          : null,
        pageNumber > 1
          ? { href: page.path, label: 'First catalogue page' }
          : null,
        pageNumber < totalPages && pageNumber < MAX_CATALOGUE_PAGE
          ? { href: buildBrowsePageHref(page.path, '', pageNumber + 1), label: 'Next catalogue page' }
          : null,
      ].filter(Boolean)
    : []

  return `<h1>${esc(heading)}</h1><p>${esc(description)}</p>
    <h2>Browse the marketplace</h2>${linkList(page.links)}
    ${listings.length ? `<h2>${hasSnapshot ? 'Products on this page' : 'Explore products'}</h2>${linkList(listings)}` : ''}
    ${initialPagination.length
      ? `<nav aria-label="Catalogue pagination">${linkList(initialPagination)}</nav>`
      : ''}`
}
function renderSellerDirectory(page, sellers) {
  const directory = sellers.length ? `<h2>Seller directory</h2><ul>${sellers.map(({ key, storeName, tagline }) =>
    `<li><a href="/seller/${encodeURIComponent(key)}">${esc(storeName)}</a>${tagline ? ` <span>${esc(tagline)}</span>` : ''}</li>`).join('')}</ul>` : ''

  return `<h1>${esc(page.heading)}</h1><p>${esc(page.description)}</p>${directory}
    <h2>Browse the marketplace</h2>${linkList(page.links)}`
}

function renderProduct(product) {
  const image = safeImage(product.image)
  const price = (typeof product.price === 'number' || plain(product.price)) ? Number(product.price) : NaN
  const priceText = Number.isFinite(price) && price >= 0 ? `${product.variable ? 'From ' : ''}${money.format(price)}` : ''
  const stock = product.inStock === true ? 'In stock' : product.inStock === false ? 'Out of stock' : ''
  const category = /^\/category\/[a-z0-9_-]+$/i.test(product.categoryPath) && plain(product.categoryName)
    ? [{ href: product.categoryPath, label: product.categoryName }]
    : []

  return `<div${image ? ' class="dh-initial-product"' : ''}>
    ${image ? `<img src="${esc(image)}" alt="${esc(plain(product.alt) || product.name)}" width="280" height="280" decoding="async">` : ''}
    <div><h1>${esc(product.name)}</h1>
    ${plain(product.description) ? `<p>${esc(product.description)}</p>` : ''}
    ${priceText ? `<p class="dh-initial-price">${esc(priceText)}</p>` : ''}
    ${stock ? `<p>${stock}</p>` : ''}
    ${category.length ? `<h2>Browse the category</h2>${linkList(category)}` : ''}</div></div>`
}

export function injectStorefrontInitialContent(html, pathname, { product, products, sellers, pageNumber = 1, totalPages = null } = {}) {
  const page = getStorefrontInitialPage(pathname)
  const isProduct = /^\/product\/[^/]+\/?$/.test(pathname) && plain(product?.name)
  if (!page && !isProduct) return html
  const litePath = isProduct ? `/lite${pathname.replace(/\/$/, '')}` : '/lite'
  const sellerDirectory = page?.path === '/shops' ? normalizeStorefrontSellers(sellers) : null
  const preload = sellerDirectory?.length
    ? `\n<script id="${storefrontSellerPreloadId}" type="application/json">${JSON.stringify(sellerDirectory).replace(/</g, '\\u003c')}</script>`
    : ''
  const main = sellerDirectory ? renderSellerDirectory(page, sellerDirectory)
    : page ? renderLanding(page, products, pageNumber, totalPages) : renderProduct(product)
  const content = `<div class="dh-initial" data-dh-initial>
    <header><a href="/">DigitalHood Marketplace</a><nav aria-label="Storefront"><a href="/shop">Shop</a><a href="/categories">Categories</a><a href="${esc(litePath)}">Low-data catalogue</a></nav></header>
    <main id="main-content">${main}</main>
    <footer><a href="/shipping">Shipping &amp; delivery</a><a href="/returns">Returns</a><a href="/warranty">Warranty</a><a href="/support">Help</a></footer>
    <noscript><style>#dh-startup{display:none!important}</style></noscript></div>`

  return html.replace('</head>', () => `${styles}\n</head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${content}</div>${preload}`)
    .replace('id="dh-app-shell"', 'id="dh-app-shell" style="display:none"')
    .replace('<h1>DigitalHood Marketplace</h1>', '<p class="dh-startup-heading">DigitalHood Marketplace</p>')
}
