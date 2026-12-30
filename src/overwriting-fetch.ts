/**
 * The edit server's way to the published-edits store (2026-12-30).
 *
 * The engine's store writes each publish twice: a new version under its own
 * name, then the pointer the map reads (`content/current.json`) over the one
 * before. Vercel's storage now refuses to write over a file unless asked to
 * (`x-allow-overwrite`), and the engine's content store does not ask, so every
 * publish after the first stopped at the pointer and never reached the map.
 * This asks, for the store's own files only. A bug in the engine: when its
 * content store sends the flag itself, delete this and pass `fetch` again.
 * Asked of the engine: send `x-allow-overwrite: 1` where blob-content-store
 * writes the pointer and a picture.
 */
const STORE_FILE = /^https:\/\/blob\.vercel-storage\.com\/content\//

export const overwritingFetch: typeof fetch = (input, init) => {
  const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (init?.method !== 'PUT' || !STORE_FILE.test(address)) return fetch(input, init)
  const headers = new Headers(init.headers)
  headers.set('x-allow-overwrite', '1')
  return fetch(input, { ...init, headers })
}
