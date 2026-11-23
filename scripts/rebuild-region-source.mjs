#!/usr/bin/env node
/**
 * The region's base render, rebuilt from its own served tiles (2026-11-23).
 *
 *   node scripts/rebuild-region-source.mjs
 *
 * The render ("redhills big map2") was tiled on another machine and is not on
 * this one or on the share, but `npm run assets` re-measures every frame and
 * writes nothing while one render is missing. The tiles at the region's
 * deepest zoom are the render at its own size, so stitching them gives it back
 * (as WebP once already: a little softer than the original). Its size, tile
 * size and depth are read from project/data/frames.json and assets.json.
 * Replace assets/source/region-day.png with the original whenever it is found.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

sharp.cache(false)
const root = path.join(import.meta.dirname, '..')
const frames = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'frames.json'), 'utf8'))
const assets = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'assets.json'), 'utf8'))
const { width, height } = frames.region
const { path: tiles, tileSize, maxZoom } = assets.region.day
const across = Math.ceil(width / tileSize)
const down = Math.ceil(height / tileSize)
const pieces = []
for (let x = 0; x < across; x++) {
  for (let y = 0; y < down; y++) {
    pieces.push({ input: path.join(root, 'public', tiles, String(maxZoom), String(x), `${y}.webp`), left: x * tileSize, top: y * tileSize })
  }
}
const whole = await sharp({ create: { width: across * tileSize, height: down * tileSize, channels: 3, background: '#000' }, limitInputPixels: false })
  .composite(pieces)
  .png()
  .toBuffer()
await sharp(whole, { limitInputPixels: false }).extract({ left: 0, top: 0, width, height }).png({ compressionLevel: 6 }).toFile(path.join(root, 'assets', 'source', 'region-day.png'))
console.log(`assets/source/region-day.png: ${width}×${height}, from ${across}×${down} tiles at zoom ${maxZoom}`)
