import test from 'node:test'
import assert from 'node:assert/strict'
import { assessProduct, auditCatalogue, toCsv } from '../scripts/catalogue-quality-audit.mjs'

test('review flags identify supplier placeholders and suspicious category assignments without changing records', () => {
  const source = {
    id: 6317, slug: 'non-test-slug', name: 'USB-C charger [xlmodel]-[photo]-[0000]',
    description: '<p>Fast &amp;amp; cheap</p>', price: '0',
    categories: [{ slug: 'screen-protectors' }], images: [],
  }
  const original = JSON.stringify(source)
  const row = assessProduct(source)
  for (const flag of [
    'KNOWN_TEST_ITEM', 'SUPPLIER_SHORTCODE', 'DOUBLE_ESCAPED_ENTITY',
    'REVIEW_SCREEN_PROTECTOR_CATEGORY', 'MISSING_SKU', 'MISSING_PRODUCT_PHOTO',
    'REVIEW_PUBLIC_PRICE', 'THIN_DESCRIPTION'
  ]) assert.ok(row.flags.includes(flag), flag)
  assert.equal(JSON.stringify(source), original, 'the audit may not mutate product data')
})

test('read-only catalogue audit paginates, checks totals and produces formula-safe CSV', async () => {
  const requested = []
  const response = (data) => Response.json(data)
  const fixture = [
    { id: 1, slug: 'phone', name: 'Samsung Galaxy S25', sku: 'SM-S25', price: '100', description: 'New smartphone with storage and connectivity details.', images: [{ src: 'https://example.test/a.jpg' }], categories: [{ slug: 'smartphones' }] },
    { id: 2, slug: 'bad', name: '=HYPERLINK("x")', price: '25', description: '', categories: [{ slug: 'pc-laptops' }] },
    { id: 3, slug: 'receiver', name: 'Bluetooth receiver for cars', price: '50', description: 'Compatible Bluetooth audio receiver with charging cable.', categories: [{ slug: 'pc-laptops' }] },
  ]
  const fakeFetch = async (url, options) => {
    assert.equal(options.cache, 'no-store')
    assert.equal(options.headers.Accept, 'application/json')
    requested.push(url)
    const page = Number(new URL(url).searchParams.get('page'))
    return response({ products: page === 1 ? fixture.slice(0,2) : fixture.slice(2), total: 3, totalPages: 2 })
  }
  const result = await auditCatalogue({ baseUrl: 'https://api.example.test', fetchImpl: fakeFetch })
  assert.equal(result.scanned, 3)
  assert.equal(result.flagged, 2)
  assert.equal(requested.length, 2)
  assert.ok(result.counts.REVIEW_LAPTOP_CATEGORY >= 1)
  const csv = toCsv(result.rows)
  assert.ok(csv.includes("'=HYPERLINK"), 'untrusted product titles cannot trigger spreadsheet formulas')
  assert.ok(csv.startsWith('id,slug,sku,name,categories,flags,public_url'))
})

test('failed or changing catalogue responses cannot produce partial misleading audit files', async () => {
  await assert.rejects(
    auditCatalogue({fetchImpl: async () => new Response('Forbidden', {status:403})}),
    /HTTP 403/
  )
  await assert.rejects(
    auditCatalogue({fetchImpl: async () => Response.json({products: [],total:0,totalPages:21})}),
    /audit cap/
  )
  let page = 0
  await assert.rejects(
    auditCatalogue({fetchImpl: async () => {
      page++
      return Response.json({ products: [{id: page}], total:page===1?2:3, totalPages:2 })
    }}),
    /pagination changed/
  )
})
