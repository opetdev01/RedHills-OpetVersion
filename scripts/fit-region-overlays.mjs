#!/usr/bin/env node
/**
 * Move the Region's overlays from an old base picture onto a new, wider one.
 *
 *   node scripts/fit-region-overlays.mjs <old picture> <new picture>
 *
 * The UI team drew the Region's overlays — the site outline, each place's mark
 * and each place's road — over the 3840×2160 Region picture. On 2026-11-16 the
 * render team delivered a larger picture of the same imagery ("redhills big
 * map2.png", 14999×7499) whose middle *is* that picture, enlarged. This finds
 * where: the scale and offset at which the old picture lines up with the new
 * one, measured by matching the two pictures (normalised cross-correlation,
 * coarse to fine). Then every overlay in assets/layers/ drawn for the Region is
 * re-exported onto the new picture's canvas, its drawing untouched inside one
 * group carrying that scale and offset.
 *
 * Nothing is typed: the fit is read from the two pictures, the canvas from the
 * new one. It refuses a weak match, and an overlay already on the new canvas.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

sharp.cache(false)
const [oldPicture, newPicture] = process.argv.slice(2)
if (!oldPicture || !newPicture) {
  console.error('Usage: node scripts/fit-region-overlays.mjs <old picture> <new picture>')
  process.exit(1)
}
const layerDir = path.join(import.meta.dirname, '..', 'assets', 'layers')
const REGION_LAYERS = /^L1\.[123]-/ // the Region's overlays, by the delivery's own codes

const size = async (file) => {
  const { width, height } = await sharp(file, { limitInputPixels: false }).metadata()
  return { width, height }
}
const OLD = await size(oldPicture)
const NEW = await size(newPicture)

async function gray(file, width) {
  const { data, info } = await sharp(file, { limitInputPixels: false })
    .flatten({ background: '#000' }).resize(width).greyscale().raw().toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}
function ncc(big, tpl, ox, oy, step) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0
  for (let y = 0; y < tpl.h; y += step) {
    const by = y + oy
    if (by < 0 || by >= big.h) continue
    for (let x = 0; x < tpl.w; x += step) {
      const bx = x + ox
      if (bx < 0 || bx >= big.w) continue
      const a = big.data[by * big.w + bx], b = tpl.data[y * tpl.w + x]
      sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; n++
    }
  }
  if (n < ((tpl.w * tpl.h) / (step * step)) * 0.9) return -1 // the old picture must lie inside the new
  return (sab - (sa * sb) / n) / Math.sqrt((saa - (sa * sa) / n) * (sbb - (sb * sb) / n))
}
const range = (a, b, d) => {
  const out = []
  for (let v = a; v <= b + 1e-9; v += d) out.push(+v.toFixed(4))
  return out
}
/** k: new-picture pixels per working pixel. */
async function search(k, scales, xs, ys, stride) {
  const big = await gray(newPicture, Math.round(NEW.width / k))
  let best = { r: -2 }
  for (const s of scales) {
    const tpl = await gray(oldPicture, Math.round((OLD.width * s) / k))
    for (let tx = xs[0]; tx <= xs[1]; tx += stride)
      for (let ty = ys[0]; ty <= ys[1]; ty += stride) {
        const r = ncc(big, tpl, Math.round(tx / k), Math.round(ty / k), k >= 16 ? 1 : 2)
        if (r > best.r) best = { r, s, tx, ty }
      }
  }
  return best
}

console.log(`old ${OLD.width}×${OLD.height}, new ${NEW.width}×${NEW.height}; measuring the fit…`)
const maxScale = Math.min(NEW.width / OLD.width, NEW.height / OLD.height)
let fit = await search(32, range(1, maxScale, 0.05), [0, NEW.width - OLD.width], [0, NEW.height - OLD.height], 64)
fit = await search(8, range(fit.s - 0.06, fit.s + 0.06, 0.01), [fit.tx - 128, fit.tx + 128], [fit.ty - 128, fit.ty + 128], 16)
fit = await search(4, range(fit.s - 0.012, fit.s + 0.012, 0.002), [fit.tx - 24, fit.tx + 24], [fit.ty - 24, fit.ty + 24], 4)
fit = await search(2, range(fit.s - 0.003, fit.s + 0.003, 0.0005), [fit.tx - 8, fit.tx + 8], [fit.ty - 8, fit.ty + 8], 2)
console.log(`fit: ×${fit.s} at (${fit.tx}, ${fit.ty}), match ${fit.r.toFixed(3)}`)
if (fit.r < 0.9) {
  console.error('The pictures do not match well enough to move the overlays by measurement. Nothing was written.')
  process.exit(1)
}

const files = readdirSync(layerDir).filter((f) => REGION_LAYERS.test(f) && f.toLowerCase().endsWith('.svg'))
const rewritten = []
for (const file of files) {
  const svg = readFileSync(path.join(layerDir, file), 'utf8')
  const open = svg.match(/<svg\b[^>]*>/)
  const viewBox = open?.[0].match(/viewBox="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number)
  if (!open || !viewBox) {
    console.error(`${file} has no readable viewBox. Nothing was written.`)
    process.exit(1)
  }
  if (viewBox[2] === NEW.width && viewBox[3] === NEW.height) {
    console.error(`${file} is already on the new canvas. Nothing was written.`)
    process.exit(1)
  }
  if (viewBox[2] !== OLD.width || viewBox[3] !== OLD.height) {
    console.error(`${file} is drawn on ${viewBox[2]}×${viewBox[3]}, not the old picture's ${OLD.width}×${OLD.height}. Nothing was written.`)
    process.exit(1)
  }
  const tag = open[0]
    .replace(/\swidth="[^"]*"/, ` width="${NEW.width}"`)
    .replace(/\sheight="[^"]*"/, ` height="${NEW.height}"`)
    .replace(/viewBox="[^"]*"/, `viewBox="0 0 ${NEW.width} ${NEW.height}"`)
  const body = svg.slice(open.index + open[0].length).replace(/<\/svg>\s*$/, '')
  const shift = viewBox[0] || viewBox[1] ? ` translate(${-viewBox[0]} ${-viewBox[1]})` : ''
  rewritten.push([
    file,
    `${svg.slice(0, open.index)}${tag}\n<g transform="translate(${fit.tx} ${fit.ty}) scale(${fit.s})${shift}">${body}</g>\n</svg>\n`,
  ])
}
for (const [file, text] of rewritten) writeFileSync(path.join(layerDir, file), text, 'utf8')
console.log(`${rewritten.length} overlay(s) moved onto the new picture.`)
