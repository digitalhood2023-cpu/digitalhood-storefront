import assert from 'node:assert/strict'
import test from 'node:test'
import { createSellerDirectorySnapshot } from './sellerDirectorySnapshot.js'

const apiBase = 'https://directory.example'
const seller = { key: 'digitalhood', storeName: 'DigitalHood', tagline: 'Marketplace shop' }
const payload = stores => ({ success: true, stores, total: stores.length })

test('loads public seller links once for concurrent and warm requests', async () => {
  let fetchCount = 0
  const snapshot = createSellerDirectorySnapshot({
    apiBase,
    fetchImpl: async (url, options) => {
      fetchCount++
      assert.equal(url, `${apiBase}/api/public/sellers?sort=featured&page=1&per_page=12`)
      assert.ok(options.signal)
      return Response.json(payload([
        { ...seller, url: 'https://unrelated.example', extra: 'not used' },
        { key: '../not-a-seller', storeName: 'Invalid link' },
        { ...seller, storeName: 'Repeated key' },
      ]))
    },
  })

  assert.deepEqual(await Promise.all([snapshot.get(), snapshot.get(), snapshot.get()]), [[seller], [seller], [seller]])
  assert.deepEqual(await snapshot.get(), [seller])
  assert.equal(fetchCount, 1)
})

test('uses a recent seller snapshot during a failure and rejects without one', async () => {
  let time = 0
  const snapshot = createSellerDirectorySnapshot({
    apiBase, now: () => time, freshMs: 1000, staleMs: 2000,
    fetchImpl: async () => time === 0 ? Response.json(payload([seller])) : new Response(null, { status: 503 }),
  })

  assert.deepEqual(await snapshot.get(), [seller])
  time = 1500
  assert.deepEqual(await snapshot.get(), [seller])
  time = 2500
  await assert.rejects(snapshot.get(), /HTTP 503/)
})

test('distinguishes a confirmed empty directory from malformed payloads', async () => {
  for (const data of [{ success: false, stores: [] }, { success: true, total: 5, stores: [] }]) {
    const snapshot = createSellerDirectorySnapshot({ apiBase, fetchImpl: async () => Response.json(data) })
    await assert.rejects(snapshot.get(), /invalid response|no usable links/)
  }
  const empty = createSellerDirectorySnapshot({ apiBase, fetchImpl: async () => Response.json(payload([])) })
  assert.deepEqual(await empty.get(), [])
})

test('a stalled directory response releases concurrent readers and allows a later retry', { timeout: 1500 }, async () => {
  let time = 0
  const snapshot = createSellerDirectorySnapshot({
    apiBase, now: () => time, timeoutMs: 25,
    fetchImpl: () => time ? Response.json(payload([seller])) : new Promise(() => {}),
  })
  await Promise.all([assert.rejects(snapshot.get()), assert.rejects(snapshot.get())])
  time = 31_000
  assert.deepEqual(await snapshot.get(), [seller])
})

test('a recent directory stays available during a slow refresh', { timeout: 1500 }, async () => {
  let time = 0
  let release
  const snapshot = createSellerDirectorySnapshot({
    apiBase, now: () => time, freshMs: 100, staleMs: 500,
    fetchImpl: () => time ? new Promise(resolve => { release = resolve }) : Response.json(payload([seller])),
  })
  await snapshot.get()
  time = 150
  assert.deepEqual(await snapshot.get(), [seller])
  time = 501
  const expired = snapshot.get()
  release(Response.json(payload([])))
  assert.deepEqual(await expired, [])
})
