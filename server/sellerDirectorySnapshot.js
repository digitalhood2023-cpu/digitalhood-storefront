import { normalizeStorefrontSellers } from '../shared/storefrontInitialPages.js'
import { withDeadline } from './withDeadline.js'

const PAGE_SIZE = 12
export const SELLER_DIRECTORY_RETRY_SECONDS = 30

function publicSellerLinks(data) {
  if (data?.success !== true || !Array.isArray(data.stores)) {
    throw new Error('Seller directory returned an invalid response.')
  }

  const sellers = normalizeStorefrontSellers(data.stores)
  if (!sellers.length && (data.stores.length || (data.total !== 0 && data.total !== '0'))) {
    throw new Error('Seller directory contained no usable links.')
  }
  return sellers
}

export function createSellerDirectorySnapshot({
  apiBase,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  freshMs = 60_000,
  staleMs = 15 * 60_000,
  timeoutMs = 8000,
} = {}) {
  const endpoint = `${apiBase.replace(/\/+$/, '')}/api/public/sellers?sort=featured&page=1&per_page=${PAGE_SIZE}`
  let snapshot
  let pending
  let failure

  async function refresh() {
    try {
      const sellers = await withDeadline(timeoutMs, async signal => {
        const response = await fetchImpl(endpoint, {
          headers: { Accept: 'application/json' },
          signal,
        })
        if (!response.ok) throw new Error(`Seller directory returned HTTP ${response.status}.`)
        return publicSellerLinks(await response.json())
      })
      snapshot = { sellers, at: now() }
      failure = undefined
      return sellers
    } catch (error) {
      failure = { error, retryAt: now() + SELLER_DIRECTORY_RETRY_SECONDS * 1000 }
      throw error
    }
  }

  return {
    async get() {
      if (snapshot && now() - snapshot.at < freshMs) return snapshot.sellers

      try {
        if (failure && now() < failure.retryAt) throw failure.error
        pending ??= refresh().finally(() => { pending = undefined })
        if (snapshot && now() - snapshot.at <= staleMs) {
          void pending.catch(() => {})
          return snapshot.sellers
        }
        return await pending
      } catch (error) {
        if (snapshot && now() - snapshot.at <= staleMs) return snapshot.sellers
        throw error
      }
    },
  }
}
