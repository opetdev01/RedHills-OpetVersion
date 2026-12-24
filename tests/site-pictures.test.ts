/**
 * The project's own pictures the client replaces from the dashboard
 * (2026-12-23, src/site-pictures.ts): every gallery picture and every
 * masterplan panorama has a key the published layer accepts, and a replaced
 * panorama is swapped in at its own widths.
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import panoramaAssets from '../project/data/panorama-assets.json' with { type: 'json' }
import { redHillsMapPresentation } from '../project/presentation.ts'
import { contentLayerSchema } from '../node_modules/map-engine/dist/src/engine/schema/content-layer.js'
import { galleryKey, isSitePicture, panoramaKey, sitePicturesOf, withSwappedPanoramas } from '../src/site-pictures.ts'

const UNITS = new URL('../assets/units/', import.meta.url)
const galleryKeys = readdirSync(UNITS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((folder) =>
    readdirSync(new URL(`${folder.name}/`, UNITS))
      .filter((file) => file.endsWith('.webp'))
      .map((file) => galleryKey(folder.name, file.replace(/\.webp$/, ''))),
  )
const panoramaIds = Object.keys(redHillsMapPresentation.panoramas?.names ?? {})

const made = (hash: string) => ({
  path: `api/picture?p=content/pictures/${hash}/8192.webp`,
  widths: [
    { width: 4096, path: `api/picture?p=content/pictures/${hash}/4096.webp` },
    { width: 8192, path: `api/picture?p=content/pictures/${hash}/8192.webp` },
  ],
})

test('every gallery picture and masterplan panorama has a key the published layer takes', () => {
  assert.ok(galleryKeys.length > 0 && panoramaIds.length > 0)
  const keys = [...galleryKeys, ...panoramaIds.map(panoramaKey)]
  for (const key of keys) assert.ok(isSitePicture(key), key)
  const pictures = Object.fromEntries(keys.map((key) => [key, made('a'.repeat(64))]))
  const layer = contentLayerSchema.safeParse({ v: 1, publishedAt: new Date().toISOString(), texts: {}, pictures })
  assert.ok(layer.success, layer.success ? '' : JSON.stringify(layer.error.issues.slice(0, 3)))
})

test('only this project\u2019s own pictures are taken from a layer, and a panorama is swapped at its widths', () => {
  const id = panoramaIds[0]!
  const swaps = sitePicturesOf({ [panoramaKey(id)]: made('b'.repeat(64)), 'card/hotel/picture': made('c'.repeat(64)) })
  assert.deepEqual(Object.keys(swaps), [panoramaKey(id)])
  const swapped = withSwappedPanoramas(panoramaAssets, swaps)
  const delivered = (panoramaAssets as Record<string, { widths: { width: number }[] }>)[id]!
  assert.equal(swapped[id as keyof typeof swapped].path, made('b'.repeat(64)).path)
  assert.deepEqual(
    swapped[id as keyof typeof swapped].widths.map((each) => each.width),
    delivered.widths.map((each) => each.width),
  )
  const other = panoramaIds[1]!
  assert.deepEqual(swapped[other as keyof typeof swapped], (panoramaAssets as Record<string, unknown>)[other])
})

test("every 360° view's name is a text the published layer keeps and every language says", async () => {
  const names = Object.values(redHillsMapPresentation.panoramas?.names ?? {})
  assert.ok(names.length > 0)
  const languages = ['en', 'de', 'ar', 'fr']
  const catalogues = await Promise.all(languages.map(async (tag) => (await import(`../project/strings/${tag}.json`, { with: { type: 'json' } })).default as Record<string, string>))
  for (const name of names) for (const [at, words] of catalogues.entries()) assert.ok(words[name]?.trim(), `${name} has no ${languages[at]}`)
  const texts = Object.fromEntries(names.map((name) => [name, Object.fromEntries(languages.map((tag) => [tag, 'A new name']))]))
  assert.ok(contentLayerSchema.safeParse({ v: 1, publishedAt: new Date().toISOString(), texts }).success)
})
