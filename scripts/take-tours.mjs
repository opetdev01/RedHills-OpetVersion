/**
 * Takes the 3D team's tour packages in (2026-11-25): one zip per unit type for a
 * PC and one, lighter, for a phone, in `<folder>/PCVersions` and
 * `<folder>/MobileVersions`, named `RedHills_Type0<n>...zip`. Type 01, 02 and 03
 * are this project's type-a, type-b and type-c.
 *
 *   node scripts/take-tours.mjs "Y:\OPETShare\OPET-RedHills\Gaussians"
 *   node scripts/measure-tours.mjs
 *
 * Each package is the team's own web page round its model, `building.sog`, which
 * `npx map-tour` does not find by that name, so the model is taken out alone and
 * unpacked with it: the PC's to assets/tour/<type>/scene.sog, the phone's to
 * assets/tour/<type>/phone/scene.sog (src/tour-files.ts serves a phone that one).
 *
 * The floors are the team's too, not measured here: the building's outline
 * (`building_outline.json`, anticlockwise, the model's metres) and each floor's
 * height, which their page lists as `const FLOORS = [[name, z0], ...]` with the
 * roof last. Written as the engine's floors.json, each floor up to the next and
 * the last up to the roof. Nothing in a package is run; it is only read.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'

const root = path.join(import.meta.dirname, '..')
const tours = path.join(root, 'assets', 'tour')
const mapTour = path.join(root, 'node_modules', 'map-engine', 'dist', 'tools', 'asset-pipeline', 'tour-cli.js')
const TYPES = { 1: 'type-a', 2: 'type-b', 3: 'type-c' }
const KINDS = [
  { folder: 'PCVersions', inside: '' },
  { folder: 'MobileVersions', inside: 'phone' },
]

const from = process.argv[2]
if (!from) {
  console.error('Usage: node scripts/take-tours.mjs <folder with PCVersions and MobileVersions>')
  process.exit(1)
}

/** The team's floors, read from their page and outline. */
function floorsOf(files) {
  const named = (name) => Object.keys(files).find((each) => each.endsWith(`/${name}`) || each === name)
  const page = strFromU8(files[named('index.html')])
  const listed = /const FLOORS = (\[[^\n]*\])/.exec(page)
  if (!listed) throw new Error('the page lists no FLOORS')
  const levels = JSON.parse(listed[1])
  const footprint = JSON.parse(strFromU8(files[named('building_outline.json')]))
  // The last is the roof: the top of the floor under it.
  const floors = levels.slice(0, -1).map(([, z0], i) => ({ id: String(i), z0, z1: levels[i + 1][1], outlines: [footprint] }))
  return { buildings: [{ footprint, floors }], unitSets: {}, wallSets: {} }
}

const taken = {}
for (const { folder, inside } of KINDS) {
  for (const zip of readdirSync(path.join(from, folder)).filter((name) => name.endsWith('.zip')).sort()) {
    const type = TYPES[Number(/Type0?(\d+)/i.exec(zip)?.[1])]
    if (!type) throw new Error(`${zip}: no unit type in its name`)
    const files = unzipSync(readFileSync(path.join(from, folder, zip)))
    const model = Object.keys(files).find((name) => name.endsWith('/building.sog') || name === 'building.sog')
    if (!model) throw new Error(`${zip}: no building.sog`)
    const scratch = mkdtempSync(path.join(tmpdir(), 'take-tour-'))
    try {
      writeFileSync(path.join(scratch, 'building.sog'), files[model])
      const to = path.join(tours, type, inside)
      mkdirSync(to, { recursive: true })
      const run = spawnSync(process.execPath, [mapTour, path.join(scratch, 'building.sog'), to], { stdio: 'inherit' })
      if (run.status !== 0) throw new Error(`${zip}: map-tour failed`)
    } finally {
      rmSync(scratch, { recursive: true, force: true })
    }
    const floors = JSON.stringify(floorsOf(files))
    if (taken[type] && taken[type] !== floors) console.warn(`${zip}: its floors differ from the PC package's; the PC's are kept`)
    if (!inside) {
      taken[type] = floors
      writeFileSync(path.join(tours, type, 'floors.json'), `${floors}\n`)
      const { floors: levels } = JSON.parse(floors).buildings[0]
      console.log(`${type}: ${levels.length} floors, ${levels.map((f) => f.z0).join(' / ')} to ${levels.at(-1).z1} m`)
    }
    console.log(`${zip} -> assets/tour/${type}${inside ? `/${inside}` : ''}/scene.sog`)
  }
}
