import test from 'node:test'
import assert from 'node:assert/strict'
import { isConfirmedNotFound } from '../shared/responseStatus.js'

test('only authoritative missing-resource HTTP responses can mark product/seller unavailable', () => {
  assert.equal(isConfirmedNotFound({ status: 404 }), true)
  assert.equal(isConfirmedNotFound({ statusCode: 410 }), true)
  for (const value of [{ status: 403 }, { status: 429 }, { status: 500 }, { status: 503 }, { status: 200 }, new Error('Network disconnected'), null, undefined, { message: '404 Not Found' }]) {
    assert.equal(isConfirmedNotFound(value), false)
  }
})
