// Canonical preference for duplicate seller home/profile pages. A hostname
// may be used only when the authoritative public mapping proves it belongs
// to the same approved seller, is active and is the canonical hostname.
export function getActiveSellerCanonical(payload, sellerKey, suffix = 'store.digitalhood.info') {
  const key = String(sellerKey || '').trim()
  const domain = payload?.domain
  if (!key || payload?.success !== true || payload?.seller?.key !== key ||
      domain?.publicSellerKey !== key || domain?.kind !== 'canonical' ||
      domain?.isCanonical !== true || domain?.availability !== 'active') return ''
  try {
    const normalizedSuffix = String(suffix || 'store.digitalhood.info').toLowerCase().trim().replace(/^\.+|\.+$/g, '')
    const canonical = new URL(domain.canonicalUrl)
    const current = new URL(domain.url)
    const ending = '.' + normalizedSuffix
    const hostname = canonical.hostname
    const label = hostname.endsWith(ending) ? hostname.slice(0, -ending.length) : ''
    if (label.length < 3 || label.length > 63 || label.startsWith('xn--') ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label) ||
        hostname !== domain.hostname || hostname !== domain.canonicalHostname) return ''
    for (const url of [canonical, current]) {
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          url.hostname !== hostname || url.pathname !== '/' || url.search || url.hash) return ''
    }
    return canonical.origin + '/'
  } catch {
    return ''
  }
}
