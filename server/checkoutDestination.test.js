import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const checkout = readFileSync(new URL('../src/pages/CheckoutPage.tsx', import.meta.url), 'utf8')

test('new guest checkouts and new saved-address forms never invent Lusaka', () => {
  assert.match(checkout, /city: '',\s*province: '',/)
  assert.match(checkout, /city: current\.city \|\| ''|city: '',\s*province: '',/);
  assert.match(checkout, /city: address\.city \|\| '',\s*province: address\.province \|\| ''/)
  assert.doesNotMatch(checkout, /city: (?:current\.city \|\| |address\.city \|\| )?'Lusaka'/)
  assert.doesNotMatch(checkout, /province: (?:current\.province \|\| |address\.province \|\| )?'Lusaka'/)
  // Do not backfill missing signed-in destinations with a guessed city.
  assert.doesNotMatch(checkout, /(?:city|province):[\\s\\S]{0,160}\\|\\| 'Lusaka'/)
  assert.match(checkout, /city: defaultSavedAddress\\.city \\|\\| '',\\s*province: defaultSavedAddress\\.province \\|\\| ''/)
  assert.match(checkout, /city: current\\.city \\|\\| legacyShipping\\.city \\|\\| legacyBilling\\.city \\|\\| ''/)
  assert.match(checkout, /province: current\\.province \\|\\| legacyShipping\\.province \\|\\| legacyBilling\\.province \\|\\| ''/)
})

test('delivery location must be known before checkout displays a fee or mounts card payment', () => {
  assert.match(checkout, /const hasDeliveryLocation = Boolean\(formData\.city\.trim\(\) && formData\.province\.trim\(\)\)/)
  assert.match(checkout, /hasDeliveryLocation \? \(/)
  assert.match(checkout, /Enter your delivery city and province to see charges and timing/)
  assert.match(checkout, /hasDeliveryLocation\s*\? deliveryFee === 0 \? 'Free' : formatPrice\(deliveryFee\)\s*: 'Enter city and province'/)
  assert.match(checkout, /hasDeliveryLocation \? formatPrice\(finalTotal\) : 'Calculated after address'/)
  assert.match(checkout, /paymentMethod === 'card' && hasDeliveryLocation && \(/)
  assert.match(checkout, /paymentMethod === 'card' && !hasDeliveryLocation && \(/)
})

test('actual order creation and the server quote guard still revalidate delivery cost', () => {
  assert.match(checkout, /const shipping = getShippingDetails\(\{[\s\S]{0,150}city: formData\.city,[\s\S]{0,120}province: formData\.province/)
  assert.match(checkout, /shippingLines: \[[\s\S]{0,300}total: String\(deliveryFee\)/)
  assert.match(checkout, /paymentMethod === 'mobile' && !isCheckoutAmountAligned/)
  assert.match(checkout, /onCreatePayment=\{createCardPaymentOnSubmit\}/)
})
