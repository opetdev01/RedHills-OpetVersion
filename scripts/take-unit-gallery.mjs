/**
 * Take the unit types' gallery pictures into assets/units/ (Nour, 2026-11-25).
 *
 *   node scripts/take-unit-gallery.mjs "\\CubeMainNas\Cube CDS\OPETShare\OPET-RedHills\gallery"
 *
 * The delivery has one folder per type — 01 for Type A, 02 for Type B, 03 for
 * Type C — of PNG renders, the type's own overall view first (named after its
 * folder: 01.png). Each is written as a WebP no wider than WIDTH (a serving
 * choice, not a measurement: the popup is never wider), its own proportions
 * kept, into assets/units/type-a/ … type-c/, numbered in the delivery's order:
 * the overall view, then the rest by name. The delivery is only read.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import ffmpeg from 'ffmpeg-static'

const FOLDERS = { '01': 'type-a', '02': 'type-b', '03': 'type-c' }
/** The widest a gallery picture is served. */
const WIDTH = 1920

const from = process.argv[2]
if (!from) {
  console.error('Say where the delivery is: node scripts/take-unit-gallery.mjs "<folder with 01, 02, 03>"')
  process.exit(1)
}
const root = path.join(import.meta.dirname, '..')

for (const [folder, type] of Object.entries(FOLDERS)) {
  const source = path.join(from, folder)
  const pictures = readdirSync(source)
    .filter((name) => /\.(png|jpe?g|webp)$/i.test(name))
    .sort((a, b) => {
      const first = (name) => (path.parse(name).name === folder ? 0 : 1)
      return first(a) - first(b) || a.localeCompare(b)
    })
  const out = path.join(root, 'assets', 'units', type)
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  pictures.forEach((name, i) => {
    const to = path.join(out, `${String(i + 1).padStart(2, '0')}.webp`)
    execFileSync(ffmpeg, [
      '-v', 'error', '-y', '-i', path.join(source, name),
      '-vf', `scale='min(${WIDTH},iw)':-2`,
      '-c:v', 'libwebp', '-quality', '82', '-frames:v', '1', to,
    ])
  })
  console.log(`${type}: ${pictures.length} picture(s) from ${folder}`)
}
