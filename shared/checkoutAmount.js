// A storefront-side guard, not a payment authority. The server must still
// calculate products, shipping, discounts and actual provider amounts.
export function isCheckoutAmountAligned(orderAmount, currency, displayedTotal) {
  if (!Number.isFinite(orderAmount) || !Number.isFinite(displayedTotal) ||
      orderAmount <= 0 || displayedTotal <= 0 || orderAmount > 1e12 || displayedTotal > 1e12) {
    return false
  }
  if (String(currency || '').trim().toUpperCase() !== 'ZMW') return false
  // Preserve the storefront's previous half-ngwee tolerance for fractional
  // arithmetic; genuine one-ngwee differences are treated as a new quote.
  return Math.abs(orderAmount - displayedTotal) <= 0.005
}
