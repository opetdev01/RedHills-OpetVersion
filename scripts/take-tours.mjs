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
 * the last up to the roof.
 *
 * And the rest of what their page shows round the model: the black base under
 * the site (`groundOf`, from base.json and the page's settings) as plane.json,
 * and the sky, sky.jpg, with how the page turns it and its grey under the
 * horizon in project/tour-sky.json. Nothing in a package is run; it is only read.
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

/** A number their page gives a setting by default: `params.get("<name>") ?? <number>`. */
function pageDefault(page, name) {
  const found = new RegExp(`params\\.get\\("${name}"\\) \\?\\? (-?[\\d.]+)`).exec(page)
  return found ? Number(found[1]) : undefined
}

/** `a ± b`, as their page writes some figures. */
const figure = (text) => text.split(/(?=[-+]\s)/).reduce((sum, part) => sum + Number(part.replace(/\s+/g, '')), 0)

/**
 * The ground the team's page draws under the model, all of it in one black
 * (`0x050505`), as the engine's plane.json, a list of four-cornered faces (a
 * triangle repeats its last corner). As their page builds it from base.json:
 *
 * - **the base**: a wall down each step of the site's edge, from just under the
 *   ground (the lowest within 1 m, less 5 cm) to a flat bottom at BASE_Z, and
 *   that bottom;
 * - **the fill** (where the page has one): a column under each 1 m cell of
 *   the ground, FILL_DROP under the ground (just under the ground floor inside
 *   the building, which is hollow), down to BASE_Z, with its sides where a
 *   neighbour is lower;
 * - **the solids** (where the page has them): each a plan with a sloped top,
 *   down to BASE_Z.
 *
 * Their page draws as many black pieces as it says `0x050505`; a page with a
 * piece this does not know stops the take, so nothing is left out unnoticed.
 */
function groundOf(page, base, outline, groundFloor) {
  const black = page.match(/0x050505/g)?.length ?? 0
  const baseZ = pageDefault(page, 'basez')
  if (baseZ === undefined) throw new Error('the page gives no BASE_Z')
  const quads = []
  const quad = (a, b, c, d) => quads.push([a, b, c, d])
  let pieces = 0

  const { perimeter, centre, turn_deg: turn, rect, grid } = base
  const n = perimeter.length
  const top = perimeter.map((_, i) => Math.min(...[-2, -1, 0, 1, 2].map((k) => perimeter[(i + k + n) % n][2])) - 0.05)
  for (let i = 0; i < n; i++) {
    const [a, b] = [perimeter[i], perimeter[(i + 1) % n]]
    quad([a[0], a[1], top[i]], [b[0], b[1], top[(i + 1) % n]], [b[0], b[1], baseZ], [a[0], a[1], baseZ])
  }
  const middle = [perimeter.reduce((s, p) => s + p[0], 0) / n, perimeter.reduce((s, p) => s + p[1], 0) / n, baseZ]
  for (let i = 0; i < n; i++) {
    const [a, b] = [perimeter[i], perimeter[(i + 1) % n]]
    quad(middle, [a[0], a[1], baseZ], [b[0], b[1], baseZ], [b[0], b[1], baseZ])
  }
  pieces++

  const t = (turn * Math.PI) / 180
  const [ct, st] = [Math.cos(t), Math.sin(t)]
  const world = (lx, ly, z) => [centre[0] + lx * ct - ly * st, centre[1] + lx * st + ly * ct, z]
  const inside = (x, y, poly) => {
    let within = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [poly[i], poly[j]]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) within = !within
    }
    return within
  }

  const fill = /const FILL_DROP = ([\d.]+), UNDER_BUILDING = FLOORS\[0\]\.z0 - ([\d.]+);/.exec(page)
  if (fill) {
    const [drop, underBuilding] = [Number(fill[1]), groundFloor - Number(fill[2])]
    const { x0, y0, cell, w, h, z } = grid
    const inRect = (lx, ly) => lx > rect[0] && lx < rect[1] && ly > rect[2] && ly < rect[3]
    const tops = []
    for (let j = 0; j < h; j++) {
      tops.push([])
      for (let i = 0; i < w; i++) {
        const [lx, ly] = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell]
        if (!inRect(lx, ly)) {
          tops[j].push(null)
          continue
        }
        let ground = z[j][i]
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) if (z[j + dj]?.[i + di] !== undefined) ground = Math.min(ground, z[j + dj][i + di])
        let zt = ground - drop
        const [wx, wy] = world(lx, ly, 0)
        if (inside(wx, wy, outline)) zt = Math.min(zt, underBuilding)
        tops[j].push(Math.max(baseZ, zt))
      }
    }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const zt = tops[j][i]
        if (zt === null) continue
        const [ax, bx] = [Math.max(rect[0], x0 + i * cell), Math.min(rect[1], x0 + (i + 1) * cell)]
        const [ay, by] = [Math.max(rect[2], y0 + j * cell), Math.min(rect[3], y0 + (j + 1) * cell)]
        quad(world(ax, ay, zt), world(bx, ay, zt), world(bx, by, zt), world(ax, by, zt))
        const side = (next, [pa, pb], [qa, qb]) => {
          const low = next === null || next === undefined ? baseZ : next
          if (low < zt) quad(world(pa, pb, low), world(qa, qb, low), world(qa, qb, zt), world(pa, pb, zt))
        }
        side(i + 1 < w ? tops[j][i + 1] : null, [bx, ay], [bx, by])
        side(i > 0 ? tops[j][i - 1] : null, [ax, by], [ax, ay])
        side(j + 1 < h ? tops[j + 1][i] : null, [bx, by], [ax, by])
        side(j > 0 ? tops[j - 1][i] : null, [ax, ay], [bx, ay])
      }
    pieces++
  }

  const solids = /const SOLIDS = \[([\s\S]*?)\n\];/.exec(page)
  if (solids) {
    const each = [...solids[1].matchAll(/\{\s*poly:\s*(\[[^\n]*?\]\]),\s*a:\s*([-\d.\s+]+?),\s*b:\s*([-\d.\s+]+?)\s*\}/g)]
    for (const [, polyText, aText, bText] of each) {
      const [poly, a, b] = [JSON.parse(polyText), figure(aText), figure(bText)]
      const at = ([lx, ly], high) => world(lx, ly, high ? Math.max(baseZ, a * lx + b) : baseZ)
      for (let i = 1; i + 1 < poly.length; i++) quad(at(poly[0], 1), at(poly[i], 1), at(poly[i + 1], 1), at(poly[i + 1], 1))
      for (let i = 0; i < poly.length; i++) {
        const [p, q] = [poly[i], poly[(i + 1) % poly.length]]
        quad(at(p, 0), at(q, 0), at(q, 1), at(p, 1))
      }
    }
    if (each.length === 0) throw new Error('the page has SOLIDS this script cannot read')
    pieces++
  }

  if (pieces !== black) throw new Error(`the page draws ${black} black pieces under the model, and this script knows ${pieces}`)
  const round = (v) => Math.round(v * 100) / 100
  return { rgb: [5, 5, 5], quads: quads.map((q) => q.map((p) => p.map(round))) }
}

/** The sky: their sky.jpg, turned as their page turns it, the page's grey under the horizon. */
function skyOf(page) {
  const grey = /scene\.background = new THREE\.Color\(0x([0-9a-f]{6})\)/i.exec(page)
  if (!grey) throw new Error('the page gives no background colour')
  return { skyTurn: pageDefault(page, 'skyYaw') ?? 0, below: `#${grey[1].toLowerCase()}` }
}

const taken = {}
const looks = {}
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
    const named = (name) => files[Object.keys(files).find((each) => each.endsWith(`/${name}`) || each === name)]
    const page = strFromU8(named('index.html'))
    const { footprint, floors: levels } = JSON.parse(floors).buildings[0]
    const ground = JSON.stringify(groundOf(page, JSON.parse(strFromU8(named('base.json'))), footprint, levels[0].z0))
    const look = JSON.stringify(skyOf(page))
    if (inside && looks[type] !== look) console.warn(`${zip}: its sky differs from the PC package's; the PC's is kept`)
    // Each model its own ground: the phone's base.json is fitted to the lighter model.
    writeFileSync(path.join(tours, type, inside, 'plane.json'), `${ground}\n`)
    console.log(`${type}${inside ? ` ${inside}` : ''}: ground of ${JSON.parse(ground).quads.length} faces`)
    if (!inside) {
      taken[type] = floors
      looks[type] = look
      writeFileSync(path.join(tours, type, 'floors.json'), `${floors}\n`)
      writeFileSync(path.join(tours, type, 'sky.jpg'), named('sky.jpg'))
      console.log(`${type}: sky ${look}`)
      const { floors: levels } = JSON.parse(floors).buildings[0]
      console.log(`${type}: ${levels.length} floors, ${levels.map((f) => f.z0).join(' / ')} to ${levels.at(-1).z1} m`)
    }
    console.log(`${zip} -> assets/tour/${type}${inside ? `/${inside}` : ''}/scene.sog`)
  }
}
const sky = Object.fromEntries(Object.entries(looks).sort().map(([type, look]) => [type, JSON.parse(look)]))
writeFileSync(path.join(root, 'project', 'tour-sky.json'), `${JSON.stringify(sky, null, 2)}\n`)
