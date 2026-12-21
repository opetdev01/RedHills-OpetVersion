/**
 * Take a gallery several buildings share into assets/units/ (the user, 2026-12-21: the
 * buildings marked red share gallery 01, the ones marked blue gallery 02, the hotel its own;
 * which building wears which is project/galleries.ts).
 *
 *   node scripts/take-shared-gallery.mjs "<the gallery folder>"
 *
 * The delivery is Y:\OPETShare\OPET-RedHills\gallery\, one folder a gallery: 01, 02 and
 * hotel (the hotel's in two sub-folders, 00 and 01, some files with no extension). Each
 * picture is written twice as a WebP, its own proportions kept, as
 * scripts/take-building-gallery.mjs does: for a wide screen into assets/units/<name>/, and
 * smaller for a phone into its phone/ folder. The order is chosen by eye, below: the wide
 * renders first, then the fronts, then the details. A picture the order does not name is
 * left out and said so; the delivery is only read.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import ffmpeg from 'ffmpeg-static'

/** How wide and how fine a picture is served, to a wide screen and to a phone (as the buildings' own). */
const SERVED = [
  { folder: '', width: 1920, quality: 78 },
  { folder: 'phone', width: 1200, quality: 72 },
]

/** Each gallery folder: where it goes, and its pictures in the order shown (read by eye, 2026-12-21). */
const GALLERIES = {
  '01': {
    to: 'gallery-01',
    order: [
      '01.png',
      '011.jpg',
      'Wide limestone villa with pool and palms.png',
      'Pale Limestone Facade with Blue Parasols.png',
      'Limestone arches beside the pool.png',
      'Ground-Floor Terrace by the Pool.png',
      'Stone arch balcony in warm daylight.png',
      'Rooftop pergola with striped wall shadows.png',
      'Thicker Square Timber Pergola Rafters.png',
    ],
  },
  '02': {
    to: 'gallery-02',
    order: [
      '02.png',
      '022.jpg',
      'Three-Level Limestone Villa by the Pool.png',
      'Twin Arches and Curved Pool-2.png',
      'Three women at the twin arches-1.png',
      'Ground-floor poolside seating detail-1.png',
      'Sunlit arched balcony detail.png',
      'Recessed stone arch balcony detail-2.png',
      'Sunlit mid-floor arched balcony detail-1.png',
      'Black-framed window at stone-plaster junction-3.png',
      'Recessed terrace with striped timber shadows.png',
    ],
  },
  hotel: {
    to: 'hotel',
    order: ['00/hotel.png', '01/hotel02.png', '01/01', '00/02', '01/03', '00/03', '01/02', '00/01'],
  },
}

const from = process.argv[2]
const gallery = from && GALLERIES[path.basename(path.resolve(from))]
if (!gallery) {
  console.error(`Say which gallery folder to take (${Object.keys(GALLERIES).join(', ')}): node scripts/take-shared-gallery.mjs "<folder>"`)
  process.exit(1)
}
const root = path.join(import.meta.dirname, '..')

const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(path.join(dir, name)).isDirectory() ? walk(path.join(dir, name)).map((inner) => `${name}/${inner}`) : [name]))
const delivered = walk(from)
for (const name of delivered) if (!gallery.order.includes(name)) console.log(`  ${name}: not in the order, left out`)
for (const name of gallery.order) if (!delivered.includes(name)) throw new Error(`${name} is in the order but was not delivered.`)

const out = path.join(root, 'assets', 'units', gallery.to)
rmSync(out, { recursive: true, force: true })
for (const { folder: size, width, quality } of SERVED) {
  mkdirSync(path.join(out, size), { recursive: true })
  gallery.order.forEach((name, i) => {
    execFileSync(ffmpeg, [
      '-v', 'error', '-y', '-i', path.join(from, name),
      '-vf', `scale='min(${width},iw)':-2`,
      '-c:v', 'libwebp', '-quality', String(quality), '-frames:v', '1',
      path.join(out, size, `${String(i + 1).padStart(2, '0')}.webp`),
    ])
  })
}
console.log(`${path.basename(path.resolve(from))} -> assets/units/${gallery.to}: ${gallery.order.length} pictures`)
