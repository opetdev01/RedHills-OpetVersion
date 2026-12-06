#!/usr/bin/env node
/**
 * The picture a shared link shows (the review, 2026-12-06: "the link has no picture
 * and no description when it is sent"): the masterplan's first view, cut to the
 * social card's shape and written beside what the site serves.
 *
 *   node scripts/write-share-card.mjs
 *
 * Read from the delivered render (assets/source/, not in the repository), so run it
 * again when the render is re-exported. The card's shape is the one the social apps
 * ask for, not a measurement of the artwork.
 */
import path from 'node:path'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '..')
const CARD = { width: 1200, height: 630 }
const out = path.join(root, 'public', 'share-card.jpg')
await sharp(path.join(root, 'assets', 'source', 'masterplan-1-day.jpg'))
  .resize({ ...CARD, fit: 'cover', position: 'attention' })
  .jpeg({ quality: 78, mozjpeg: true })
  .toFile(out)
console.log(`written ${path.relative(root, out)}`)
