// Canonical and navigation rules shared by the storefront server and browser.
// Only unfiltered, real catalogue page URLs should be eligible for indexing.
// This does not prove a page has products; product-count validation is separate.
export const MAX_CATALOGUE_PAGE = 1000

const TRACKING_PARAM = /^(?:utm_[a-z0-9_]+|gclid|fbclid|msclkid|gbraid|wbraid)$/i
const BROWSE_ROUTE = /^(?:\/shop|\/category\/[a-z0-9_-]+)$/i

export function readNavigableBrowsePage(value) {
  if (value == null || value === '') return 1
  if (!/^[1-9][0-9]{0,6}$/.test(String(value))) return null
  const number = Number(value)
  return number <= 1_000_000 ? number : null
}

export function readBrowsePage(value) {
  const number = readNavigableBrowsePage(value)
  return number !== null && number <= MAX_CATALOGUE_PAGE ? number : null
}

export function buildBrowsePageHref(pathname, search, page) {
  // Browsing may have more pages than the conservative SEO indexing cap.
  // Keep the link functional; excessive/unknown URLs remain noindex in SEO.
  const requested = readNavigableBrowsePage(String(page))
  if (requested === null) throw new RangeError('Invalid catalogue page number')
  const params = new URLSearchParams(search)
  params.delete('page')
  if (requested > 1) params.set('page', String(requested))
  const query = params.toString()
  return String(pathname || '/shop') + (query ? '?' + query : '')
}

export function getBrowseQuerySeo(pathname, search = '') {
  if (!BROWSE_ROUTE.test(String(pathname || ''))) return null
  const params = new URLSearchParams(search)
  const rawPages = params.getAll('page')
  const parsed = readBrowsePage(rawPages[0])
  const invalidPage = rawPages.length > 1 || parsed === null
  const hasRefinements = [...params.keys()].some(key => key !== 'page' && !TRACKING_PARAM.test(key))
  const noindex = invalidPage || hasRefinements
  const page = parsed ?? 1
  return {
    page,
    noindex,
    canonicalPath: noindex ? pathname : (page > 1 ? pathname + '?page=' + page : pathname),
    indexablePage: !noindex && page > 1,
  }
}
