/**
 * Take each building's own pictures into assets/units/ (the user, 2026-12-20).
 *
 *   node scripts/take-building-gallery.mjs "<folder with B01 … B10>"
 *
 * The delivery has one folder per building, of PNG renders. Each is written twice
 * as a WebP, its own proportions kept: for a wide screen into assets/units/b01/ …,
 * and smaller for a phone into assets/units/b01/phone/ …, under the same number.
 * The folders wear the client's numbers, the ones the visitor reads; the map's own ids
 * run otherwise (client B07 is our b01), so each folder goes to the building whose
 * catalogue name carries its number. A building not on the map (B06) is left out.
 * The widths are serving choices, not measurements. The order: the fronts (A, B…),
 * the view from the air, the sides, the backs; the first is the card's. Any other
 * folder (lifestyle, night) is left alone, and the delivery is only read.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import ffmpeg from 'ffmpeg-static'

/** How wide and how fine a picture is served, to a wide screen and to a phone. */
const SERVED = [
  { folder: '', width: 1920, quality: 78 },
  { folder: 'phone', width: 1200, quality: 72 },
]

const from = process.argv[2]
if (!from) {
  console.error('Say where the delivery is: node scripts/take-building-gallery.mjs "<folder with B01 … B10>"')
  process.exit(1)
}
const root = path.join(import.meta.dirname, '..')

const json = (file) => JSON.parse(readFileSync(path.join(root, 'project', file), 'utf8'))
const words = json('strings/en.json')
const data = json('data/buildings.json')
/** The client's number, as the name shows it, to the map's own id. */
const idOf = new Map((data.buildings ?? data).map(({ id, nameKey }) => [Number(/\d+/.exec(words[nameKey])?.[0]), id]))

/** "Arial" is the delivery's own spelling of the view from the air. */
const rank = (name) => (/back/i.test(name) ? 3 : /side/i.test(name) ? 2 : /a(e)?rial/i.test(name) ? 1 : 0)

for (const folder of readdirSync(from).filter((name) => /^B\d\d$/i.test(name)).sort()) {
  const id = idOf.get(Number(folder.slice(1)))
  if (!id) {
    console.log(`${folder}: not on the map, left out`)
    continue
  }
  const source = path.join(from, folder)
  const pictures = readdirSync(source)
    .filter((name) => /\.(png|jpe?g|webp)$/i.test(name))
    .sort((a, b) => rank(a) - rank(b) || a.replace(/\s/g, '').localeCompare(b.replace(/\s/g, '')))
  const out = path.join(root, 'assets', 'units', id)
  rmSync(out, { recursive: true, force: true })
  for (const { folder: size, width, quality } of SERVED) {
    mkdirSync(path.join(out, size), { recursive: true })
    pictures.forEach((name, i) => {
      execFileSync(ffmpeg, [
        '-v', 'error', '-y', '-i', path.join(source, name),
        '-vf', `scale='min(${width},iw)':-2`,
        '-c:v', 'libwebp', '-quality', String(quality), '-frames:v', '1',
        path.join(out, size, `${String(i + 1).padStart(2, '0')}.webp`),
      ])
    })
  }
  console.log(`${folder} -> ${id}: ${pictures.map((name) => path.parse(name).name).join(', ')}`)
}
