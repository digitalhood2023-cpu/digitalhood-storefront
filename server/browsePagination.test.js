import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBrowsePageHref, getBrowseQuerySeo, readBrowsePage, readNavigableBrowsePage } from '../shared/browsePagination.js'

test('valid canonical pages are well-defined and cannot be forged from decimals or huge values', () => {
  for (const [input, expected] of [[null, 1], ['', 1], ['1', 1], ['2', 2], ['1000', 1000], ['0', null], ['2.5', null], ['1e3', null], ['9999', null], ['-1', null], ['02', null], ['Infinity', null]]) {
    assert.equal(readBrowsePage(input), expected)
  }
})

test('only bare shop/category pages become indexable self-canonical pagination', () => {
  assert.deepEqual(getBrowseQuerySeo('/shop', '?page=2'), {
    page: 2, canonicalPath: '/shop?page=2', indexablePage: true, noindex: false,
  })
  assert.deepEqual(getBrowseQuerySeo('/category/pc-laptops', '?page=3&utm_source=review'), {
    page: 3, canonicalPath: '/category/pc-laptops?page=3', indexablePage: true, noindex: false,
  })
  assert.deepEqual(getBrowseQuerySeo('/category/pc-laptops', '?page=1'), {
    page: 1, canonicalPath: '/category/pc-laptops', indexablePage: false, noindex: false,
  })
  assert.deepEqual(getBrowseQuerySeo('/shop', '?utm_source=campaign'), {
    page: 1, canonicalPath: '/shop', indexablePage: false, noindex: false,
  })
  for (const q of ['?q=iphone', '?sort=price-high', '?page=3&colour=black', '?page=2&page=3', '?page=-2', '?page=1001', '?foo=bar']) {
    const state = getBrowseQuerySeo('/shop', q)
    assert.equal(state.noindex, true, q)
    assert.equal(state.canonicalPath, '/shop', q)
  }
  assert.equal(getBrowseQuerySeo('/product/something', '?page=2'), null)
  assert.equal(getBrowseQuerySeo('/collections/trending', '?page=2'), null)
})

test('pagination links are real URLs that preserve selected filters without duplicating page keys', () => {
  assert.equal(buildBrowsePageHref('/category/iphone', '?sort=newest&page=2&colour=black', 3), '/category/iphone?sort=newest&colour=black&page=3')
  assert.equal(buildBrowsePageHref('/shop', '?q=charger&page=2&page=8', 1), '/shop?q=charger')
  assert.equal(buildBrowsePageHref('/shop', '', 2), '/shop?page=2')
  assert.equal(readNavigableBrowsePage('1001'), 1001)
  assert.equal(readBrowsePage('1001'), null)
  assert.equal(buildBrowsePageHref('/shop', '', 1001), '/shop?page=1001')
  assert.throws(() => buildBrowsePageHref('/shop', '', 1_000_001), RangeError)
})
