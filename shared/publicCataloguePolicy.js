const testListingIds = new Set([6317, 27769])
const testListingSlugs = new Set(['paypal-trial', 'tesyt-prodoct'])

export function isTestCatalogueListing({ id, slug } = {}) {
  return testListingIds.has(Number(id)) || testListingSlugs.has(String(slug || '').toLowerCase())
}
