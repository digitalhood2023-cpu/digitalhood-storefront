import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isCheckoutAmountAligned } from '../shared/checkoutAmount.js'

test('allows a matching server quote in ZMW without treating a UI estimate as authority', () => {
  assert.equal(isCheckoutAmountAligned(499, 'ZMW', 499), true)
  assert.equal(isCheckoutAmountAligned(499.001, 'zmw', 499), true)
  assert.equal(isCheckoutAmountAligned(1250.000001, 'ZMW', 1250), true)
})

test('fails closed for currency, missing totals, changed amounts and malformed numeric values', () => {
  for (const [authoritative, currency, display] of [
    [499.01, 'ZMW', 499],
    [498.99, 'ZMW', 499],
    [499, 'USD', 499],
    [499, '', 499],
    [0, 'ZMW', 499],
    [0, 'ZMW', 0],
    [NaN, 'ZMW', 499],
    [Infinity, 'ZMW', 499],
    [499, 'ZMW', NaN],
    [-1, 'ZMW', -1],
    [1e15, 'ZMW', 1e15],
  ]) assert.equal(isCheckoutAmountAligned(authoritative, currency, display), false,
    JSON.stringify({authoritative, currency, display}))
})

test('mobile request follows a quote check and reused card orders never manufacture a matching amount', () => {
  const src = readFileSync(new URL('../src/pages/CheckoutPage.tsx', import.meta.url), 'utf8')
  const mobile = src.indexOf("if (paymentMethod === 'mobile' && !isCheckoutAmountAligned")
  const provider = src.indexOf('await initiateLencoMobileMoney({')
  assert.ok(mobile > 0 && provider > mobile, 'a matching server order quote must be checked before Mobile Money')
  assert.match(src, /createdOrderQuoteRef\.current\?\.amount \?\? NaN/)
  assert.match(src, /createdOrderQuoteRef\.current\?\.currency \?\? ''/)
  assert.match(src, /createdOrderQuoteRef\.current = \{ amount: orderAmount, currency: orderCurrency \}/)
  assert.match(src, /createdOrderQuoteRef\.current = null/)
})
