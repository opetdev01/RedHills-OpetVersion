/**
 * A second publish reaches the map (2026-12-30, src/overwriting-fetch.ts):
 * the store's pointer is written over the first one's, which the storage
 * refuses unless asked. A stand-in storage here refuses as it does.
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'
import { overwritingFetch } from '../src/overwriting-fetch.ts'

function standInStorage() {
  const kept = new Set<string>()
  const real = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const name = new URL(address).pathname.slice(1)
    if (init?.method === 'PUT') {
      if (kept.has(name) && new Headers(init.headers).get('x-allow-overwrite') !== '1') {
        return Response.json({ error: { code: 'bad_request', message: 'This blob already exists' } }, { status: 400 })
      }
      kept.add(name)
      return Response.json({ pathname: name })
    }
    return new Response(null, { status: 404 })
  }) as typeof fetch
  return () => {
    globalThis.fetch = real
  }
}

const layer = (at: string) => ({ v: 1 as const, publishedAt: at, texts: { 'panorama.name.01': { en: 'Sunset deck', de: 'Sonnendeck' } } })

test('a second publish writes over the pointer the map reads', async () => {
  const done = standInStorage()
  try {
    const store = blobContentStore({ token: 'vercel_blob_rw_stand-in_x', access: 'private' }, { fetch: overwritingFetch })
    await store.publish(layer('2026-12-30T09:00:00.000Z'))
    await store.publish(layer('2026-12-30T09:05:00.000Z'))
  } finally {
    done()
  }
})

test('without asking, the storage refuses the second publish', async () => {
  const done = standInStorage()
  try {
    const store = blobContentStore({ token: 'vercel_blob_rw_stand-in_x', access: 'private' }, { fetch: (input, init) => globalThis.fetch(input, init) })
    await store.publish(layer('2026-12-30T09:00:00.000Z'))
    await assert.rejects(store.publish(layer('2026-12-30T09:05:00.000Z')), /pointer/)
  } finally {
    done()
  }
})
