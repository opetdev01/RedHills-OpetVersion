#!/usr/bin/env node
/**
 * Take the UI team's Region site drawing into the site outline and its logo.
 *
 *   node scripts/take-site-logo.mjs <site SVG>
 *
 * Nour's "Red Hills Site location 3" (2026-11-23), on the Region picture's
 * canvas: the site's outline (orange, a white edge inside, an orange shadow),
 * and over it the "Red Hills" wordmark in blue, joined to the site by an orange
 * dashed line.
 *
 * Writes:
 *   - assets/layers/L1.1-site-outline.svg  the outline alone, as she drew it,
 *     on the layers' canvas. Then run `npm run layers`.
 *   - src/ui/site-logo.svg  the wordmark and its line, with the wordmark's shadow;
 *     and the two apart on the same box, src/ui/site-logo-word.svg and
 *     site-logo-line.svg, so the wordmark can move on hover while its line stays.
 *   - src/ui/site-logo.css  where they stand against the site outline, in parts
 *     of the site's button on the map — a circle round the middle of the
 *     outline's box as `npm run layers` measured it, as wide as that box's
 *     shorter side — so they stay where she drew them at every zoom.
 *     Drawn by src/ui/SiteLogo.css.
 *
 * So, after a new drawing: run this, then `npm run layers`, then this again (the
 * second run places the wordmark against the outline just measured).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const [siteFile] = process.argv.slice(2)
if (!siteFile) {
  console.error('Usage: node scripts/take-site-logo.mjs <site SVG>')
  process.exit(1)
}
const svg = readFileSync(siteFile, 'utf8')
const f = (v) => +v.toFixed(4)
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
const canvas = { w: Number(attr(svg.match(/<svg[^>]*>/)[0], 'width')), h: Number(attr(svg.match(/<svg[^>]*>/)[0], 'height')) }

/** A path's drawn box: every point on its lines and curves (M, L, H, V, C, Z; absolute). */
function pathBox(d) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  const add = (x, y) => {
    box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y)
    box.x1 = Math.max(box.x1, x); box.y1 = Math.max(box.y1, y)
  }
  let x = 0, y = 0
  for (const [, cmd, args] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/gi)) {
    const n = (args.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number)
    if (cmd !== cmd.toUpperCase()) throw new Error(`${siteFile}: relative path commands are not read (${cmd})`)
    if (cmd === 'M' || cmd === 'L') for (let i = 0; i < n.length; i += 2) { x = n[i]; y = n[i + 1]; add(x, y) }
    else if (cmd === 'H') for (const v of n) { x = v; add(x, y) }
    else if (cmd === 'V') for (const v of n) { y = v; add(x, y) }
    else if (cmd === 'C') {
      for (let i = 0; i < n.length; i += 6) {
        const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6)
        for (let t = 0; t <= 1; t += 1 / 64) {
          const u = 1 - t
          add(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3)
        }
        x = x3; y = y3
      }
    }
  }
  return box
}

// The outline: the first shadowed group, its shadow and the shape its edge is drawn from.
const body = svg.slice(0, svg.indexOf('<defs>'))
const defs = svg.slice(svg.indexOf('<defs>') + '<defs>'.length, svg.indexOf('</defs>'))
const groups = [...body.matchAll(/<g filter="url\(#([^)]+)\)">[\s\S]*?<\/g>/g)]
if (groups.length !== 2) throw new Error(`${siteFile}: expected the outline and the wordmark, each with its shadow`)
const filterOf = (id) => defs.match(new RegExp(`<filter id="${id}"[\\s\\S]*?</filter>`))[0]
const [outline, wordmark] = groups
const shape = defs.match(/<path id="[^"]+" d="[^"]+"\/>/)?.[0]
if (!shape) throw new Error(`${siteFile}: the outline's shape is missing`)
const site = pathBox(attr(shape, 'd'))

// The line from the site to the wordmark: the stroke drawn between the two groups.
const line = body.slice(outline.index + outline[0].length, wordmark.index).match(/<path[^>]*stroke=[^>]*>/)?.[0]
if (!line) throw new Error(`${siteFile}: no line between the site and its wordmark`)

// Onto the layers' canvas, as every other Region layer is drawn.
const layerFile = path.join(root, 'assets', 'layers', 'L1.1-site-outline.svg')
const layerSvg = readFileSync(layerFile, 'utf8').match(/<svg[^>]*>/)[0]
const layer = { w: Number(attr(layerSvg, 'width')), h: Number(attr(layerSvg, 'height')) }
writeFileSync(
  layerFile,
  `<svg width="${layer.w}" height="${layer.h}" viewBox="0 0 ${layer.w} ${layer.h}" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
<!-- ${path.basename(siteFile)} (Nour, 2026-11-23): the site outline; written by scripts/take-site-logo.mjs -->
<g transform="scale(${f(layer.w / canvas.w)} ${f(layer.h / canvas.h)})">
${outline[0]}
</g>
<defs>
${filterOf(outline[1])}
${shape}
</defs>
</svg>
`,
)

// The wordmark and its line, cut to the wordmark's shadow and the line's ends.
const mark = filterOf(wordmark[1])
const shadow = Object.fromEntries(['x', 'y', 'width', 'height'].map((k) => [k, Number(attr(mark.match(/<filter[^>]*>/)[0], k))]))
const pad = Number(attr(line, 'stroke-width') ?? 0) / 2
const lb = pathBox(attr(line, 'd'))
const box = {
  x0: Math.min(shadow.x, lb.x0 - pad),
  y0: Math.min(shadow.y, lb.y0 - pad),
  x1: Math.max(shadow.x + shadow.width, lb.x1 + pad),
  y1: Math.max(shadow.y + shadow.height, lb.y1 + pad),
}
const w = box.x1 - box.x0, h = box.y1 - box.y0
writeFileSync(
  path.join(root, 'src', 'ui', 'site-logo.svg'),
  `<svg width="${f(w)}" height="${f(h)}" viewBox="${f(box.x0)} ${f(box.y0)} ${f(w)} ${f(h)}" fill="none" xmlns="http://www.w3.org/2000/svg">
<!-- ${path.basename(siteFile)} (Nour, 2026-11-23): the Red Hills wordmark over the site, and the line joining them; written by scripts/take-site-logo.mjs -->
${line}
${wordmark[0]}
<defs>
${mark}
</defs>
</svg>
`,
)

// The same two apart (Nour, 2026-11-23: on hover the wordmark moves, its line stays), on the same box so they lie on each other.
const part = (name, what, drawing) =>
  writeFileSync(
    path.join(root, 'src', 'ui', name),
    `<svg width="${f(w)}" height="${f(h)}" viewBox="${f(box.x0)} ${f(box.y0)} ${f(w)} ${f(h)}" fill="none" xmlns="http://www.w3.org/2000/svg">
<!-- ${path.basename(siteFile)} (Nour, 2026-11-23): ${what}; written by scripts/take-site-logo.mjs -->
${drawing}
</svg>
`,
  )
part('site-logo-line.svg', 'the line from the site to the wordmark', line)
part('site-logo-word.svg', 'the Red Hills wordmark over the site', `${wordmark[0]}
<defs>
${mark}
</defs>`)

// The outline's box as the map measured it (its white edge outside the shape included).
const measured = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'layer-assets.json'), 'utf8'))['L1.1-site-outline']?.target
const k = canvas.w / layer.w
const at = measured && { x0: measured.x * k, y0: measured.y * k, x1: (measured.x + measured.width) * k, y1: (measured.y + measured.height) * k }
const centred = at && Math.abs((at.x0 + at.x1) / 2 - (site.x0 + site.x1) / 2) < 0.02 * (site.x1 - site.x0) && Math.abs((at.y0 + at.y1) / 2 - (site.y0 + site.y1) / 2) < 0.02 * (site.y1 - site.y0)
if (!centred) {
  console.log('The site outline is new: run `npm run layers`, then this again, to place the wordmark.')
  process.exit(0)
}
// The site's button: a circle round the measured box's middle, as wide as its shorter side.
const side = Math.min(at.x1 - at.x0, at.y1 - at.y0)
const cx = (at.x0 + at.x1) / 2, cy = (at.y0 + at.y1) / 2
writeFileSync(
  path.join(root, 'src', 'ui', 'site-logo.css'),
  `/*
 * Generated by scripts/take-site-logo.mjs from ${path.basename(siteFile)} — do not edit.
 * Where the wordmark and its line stand, in parts of the site's button on the
 * map (a circle round the outline's middle). Drawn by src/ui/SiteLogo.css.
 */
.layer-way[data-layer='L1.1-site-outline'] {
  --logo-left: ${f(50 + ((box.x0 - cx) / side) * 100)}%;
  --logo-top: ${f(50 + ((box.y0 - cy) / side) * 100)}%;
  --logo-width: ${f((w / side) * 100)}%;
  --logo-height: ${f((h / side) * 100)}%;
}
`,
)
console.log(`site outline as measured ${f(at.x1 - at.x0)} × ${f(at.y1 - at.y0)} at ${f(at.x0)}, ${f(at.y0)}; wordmark and line ${f(w)} × ${f(h)} at ${f(box.x0)}, ${f(box.y0)}`)
