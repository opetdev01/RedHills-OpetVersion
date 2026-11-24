/**
 * Moves each building outline from the old masterplan renders onto the new ones
 * (2026-11-24), through the homography read from the two renders own features
 * by scripts/match-masterplan-renders.py (needs opencv-python-headless).
 *
 *   node scripts/move-building-outlines.mjs <old outlines folder> <out folder>
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import path from 'node:path'
const H = JSON.parse(readFileSync('.capture/retrace/homographies.json', 'utf8'))
const [src, dst] = process.argv.slice(2)
const nums = (s) => (s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)
function pathPoints(d) {
  const pts = []; let x = 0, y = 0, sx = 0, sy = 0
  for (const [, cmd, args] of d.matchAll(/([MmLlHhVvCcZz])([^MmLlHhVvCcZz]*)/g)) {
    const a = nums(args), rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase()
    if (C === 'Z') { x = sx; y = sy; continue }
    if (C === 'M' || C === 'L') for (let i = 0; i < a.length; i += 2) { x = rel ? x + a[i] : a[i]; y = rel ? y + a[i + 1] : a[i + 1]; if (C === 'M' && i === 0) { sx = x; sy = y } pts.push([x, y]) }
    if (C === 'H') for (const v of a) { x = rel ? x + v : v; pts.push([x, y]) }
    if (C === 'V') for (const v of a) { y = rel ? y + v : v; pts.push([x, y]) }
    if (C === 'C') for (let i = 0; i < a.length; i += 6) {
      const p0 = [x, y], c = (k) => rel ? [x + a[i + k], y + a[i + k + 1]] : [a[i + k], a[i + k + 1]]
      const [p1, p2, p3] = [c(0), c(2), c(4)]
      for (const t of [0.25, 0.5, 0.75, 1]) { const u = 1 - t; pts.push([0, 1].map((j) => u*u*u*p0[j] + 3*u*u*t*p1[j] + 3*u*t*t*p2[j] + t*t*t*p3[j])) }
      ;[x, y] = p3
    }
  }
  return pts
}
const apply = (m, [x, y]) => { const w = m[2][0]*x + m[2][1]*y + m[2][2]; return [(m[0][0]*x + m[0][1]*y + m[0][2]) / w, (m[1][0]*x + m[1][1]*y + m[1][2]) / w] }
for (const frame of ['masterplan-1', 'masterplan-2', 'masterplan-3']) {
  mkdirSync(path.join(dst, frame), { recursive: true })
  for (const file of readdirSync(path.join(src, frame))) {
    const svg = readFileSync(path.join(src, frame, file), 'utf8')
    const head = svg.match(/<svg[^>]*>/)[0]
    const shapes = [...svg.matchAll(/<(polygon|path)\b([^>]*?)\/?>/g)].map(([, tag, attrs]) => {
      const pts = tag === 'polygon' ? (() => { const n = nums(attrs.match(/points="([^"]*)"/)[1]); return n.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []) })() : pathPoints(attrs.match(/\bd="([^"]*)"/)[1])
      const moved = pts.map((p) => apply(H[frame], p).map((v) => Math.round(v * 10) / 10).join(',')).join(' ')
      const fill = attrs.match(/fill="[^"]*"/)?.[0] ?? 'fill="#6D0000"', op = attrs.match(/fill-opacity="[^"]*"/)?.[0] ?? ''
      return `<polygon ${fill} ${op} points="${moved}"/>`
    })
    writeFileSync(path.join(dst, frame, file), `${head}\n${shapes.join('\n')}\n</svg>\n`)
  }
}
console.log('done')
