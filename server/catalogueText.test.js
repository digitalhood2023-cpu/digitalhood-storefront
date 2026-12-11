import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanCatalogueText, stripSupplierMarkers } from '../shared/catalogueText.js'

test('supplier placeholder removal keeps customer-relevant words intact', () => {
  assert.equal(
    cleanCatalogueText('Clear &amp;amp; Flexible Case [xlmodel]-[photo]-[0000] for iPhone'),
    'Clear & Flexible Case for iPhone'
  )
  assert.equal(cleanCatalogueText('USB-C 20W <strong>fast charger</strong>'), 'USB-C 20W fast charger')
  assert.equal(cleanCatalogueText('M&amp;M &lt; 10'), 'M&M < 10')
})

test('rich HTML cleanup removes only markers, retaining formatting for the HTML sanitizer', () => {
  const html = stripSupplierMarkers('<p>Clear [xlmodel]-[photo]-[0000] case</p>')
  assert.equal(html.replace(/\s+/g, ' '), '<p>Clear case</p>')
})

test('script content is not copied into SEO text', () => {
  const result = cleanCatalogueText('A <script>alert(1)</script> phone &quot;case&quot;', 100)
  assert.equal(result, 'A phone "case"')
  assert.equal(cleanCatalogueText('One Two Three', 7), 'One Two')
})
