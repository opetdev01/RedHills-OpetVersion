import key from './panorama-key.json' with { type: 'json' }
import pictures from '@project/data/panorama-assets.json' with { type: 'json' }
import { panoramaFacing } from '@project/panorama-walk.ts'
import { onPage } from './page-watch.ts'
import { currentLabel } from './words.ts'
import minimapPicture from './panorama-minimap.webp?url'

/**
 * A walk through the 360° panoramas (the user, 2026-12-01: "spots inside, that take
 * me to the other tours, and the move from place to place as if I were walking").
 *
 * Inside an open panorama, a spot stands on the ground towards each panorama next to
 * it (one ahead, one back, round the site), with its name; it turns with the picture. Pressed, the view turns to
 * it and walks forward, the next panorama comes up close through a soft blur, and
 * the view steps back out — facing the way the visitor walked.
 *
 * Where the spots stand comes from the render team's key, measured, and the way
 * each picture faces (`project/panorama-walk.ts`). The names and what a press opens
 * are the engine's own: a spot presses that panorama's mark on the map, which stays
 * under the open screen, and the engine opens it.
 *
 * **A stopgap, from outside the engine.** Its panorama screen has no spots and does
 * not say where the visitor looks. That is read from the viewer itself, as React
 * holds it (its props: the view and the setter of the view), and the spots are
 * drawn by the viewer's own projection, so they sit on the picture exactly. When the
 * engine's screen gains linked panoramas, this file goes.
 */

type View = { yaw: number; pitch: number; fov: number }
type Viewer = { view: View; onView: (view: View) => void; picture: { path: string; widths: readonly { width: number; path: string }[] } }

const SCREEN = '.panorama-screen'
const MARKS = '.panorama-mark[data-panorama]'
/** How high the eye seems over the key's ground, as a share of the key's width: the spots lie lower the nearer they are. */
const EYE = 0.031
/** The spot of a panorama this near (a share of the key's width) is drawn at full size; farther, smaller. */
const FULL_AT = 0.063
/** The walk: turning and stepping in, the change under the blur, stepping out (ms). */
const IN_MS = 650
const CHANGE_MS = 320
const OUT_MS = 900
/** How close the step in comes, as the viewer's narrowest field of view. */
const CLOSE_FOV = 38
const OPEN_FOV = 80

const still = window.matchMedia('(prefers-reduced-motion: reduce)')
const spots = key.spots as Record<string, { x: number; y: number } | undefined>
const facing = panoramaFacing as Record<string, number | undefined>
const served = pictures as Record<string, { widths: readonly { width: number; path: string }[] } | undefined>
export const rad = (deg: number) => (deg * Math.PI) / 180
export const deg = (r: number) => (r * 180) / Math.PI
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3

type Fiber = { memoizedProps?: Partial<Viewer>; return?: Fiber | null; alternate?: Fiber | null; tag?: number; stateNode?: { current?: Fiber } }

/** Whether a fiber is in the tree React shows now, not its copy from the render before. */
function shown(fiber: Fiber) {
  let top = fiber
  while (top.return) top = top.return
  return top.stateNode?.current === top
}

/**
 * The engine's viewer behind its canvas, as React holds it. React keeps two copies of
 * each part, this render's and the one before, and the canvas may point into either:
 * read from the one shown, or what is drawn over the picture trails it by a turn (the
 * user, 2026-12-03: "the door's sign moves with me as I turn").
 */
export function viewerOf(canvas: Element): Viewer | undefined {
  const fiberKey = Object.keys(canvas).find((name) => name.startsWith('__reactFiber$'))
  const found = fiberKey ? ((canvas as unknown as Record<string, unknown>)[fiberKey] as Fiber | undefined) : undefined
  if (!found) return undefined
  const start = found.alternate && !shown(found) ? found.alternate : found
  let fiber: Fiber | null | undefined = start
  while (fiber) {
    const props = fiber.memoizedProps
    if (props?.view && typeof props.onView === 'function' && props.picture) return props as Viewer
    fiber = fiber.return
  }
  return undefined
}

/** Which panorama a picture is: the one whose served copies it is among. */
function idOf(picture: Viewer['picture'], marks: Map<string, HTMLElement>): string | undefined {
  const served = [picture.path, ...picture.widths.map((w) => w.path)]
  return [...marks.keys()].find((id) => served.some((path) => path.includes(`/${id}-`)))
}

type Spot = { x: number; y: number }

/** From one panorama towards another, on the key: the bearing from its top, clockwise, and how far. */
function towards(from: string, to: string) {
  return wayBetween(spots[from], spots[to])
}

/** From one place to another on a plan (shares of its width): the bearing from its top, clockwise, and how far. */
export function wayBetween(a: Spot | undefined, b: Spot | undefined) {
  if (!a || !b) return undefined
  const dx = b.x - a.x
  const dy = b.y - a.y
  return { bearing: deg(Math.atan2(dx, -dy)), distance: Math.hypot(dx, dy) }
}

/** Where a direction (yaw, pitch) falls on the screen, by the viewer's own projection; nothing behind. */
export function onScreen(yaw: number, pitch: number, view: View, width: number, height: number) {
  const lat = rad(pitch)
  const lon = rad(yaw)
  let x = Math.sin(lon) * Math.cos(lat)
  let y = Math.sin(lat)
  let z = -Math.cos(lon) * Math.cos(lat)
  const cy = Math.cos(rad(view.yaw))
  const sy = Math.sin(rad(view.yaw))
  ;[x, z] = [x * cy + z * sy, -x * sy + z * cy]
  const cp = Math.cos(rad(view.pitch))
  const sp = Math.sin(rad(view.pitch))
  ;[y, z] = [y * cp + z * sp, -y * sp + z * cp]
  if (z >= -0.05) return undefined
  const focal = 1 / Math.tan(rad(view.fov) / 2)
  const aspect = width / Math.max(1, height)
  const vx = ((x / -z) * focal) / aspect
  const vy = (y / -z) * focal
  return { left: ((vx + 1) / 2) * width, top: ((1 - vy) / 2) * height }
}

function marksOutside(screen: Element) {
  const found = new Map<string, HTMLElement>()
  for (const mark of document.querySelectorAll<HTMLElement>(MARKS)) {
    const id = mark.dataset['panorama']
    if (id && !screen.contains(mark) && !found.has(id)) found.set(id, mark)
  }
  return found
}

/**
 * The panoramas a panorama leads to: only those next to it (the user, 2026-12-01:
 * "one place takes me to one place, not to all of them"). Read from the key, never
 * listed: two panoramas are next to each other when no third stands nearer to both
 * of them — so one that lies behind another is reached through it. On this key that
 * makes one walk round the site, each place leading on and back.
 */
function neighbours(here: string, ids: readonly string[]) {
  return neighboursOf((id) => spots[id], here, ids)
}

/** The same rule on any plan: the places next to `here`, none lying behind another. */
function neighboursOf(at: (id: string) => Spot | undefined, here: string, ids: readonly string[]) {
  const apart = (a: string, b: string) => {
    const p = at(a)!
    const q = at(b)!
    return Math.hypot(p.x - q.x, p.y - q.y)
  }
  const known = ids.filter((id) => at(id))
  if (!at(here)) return []
  return known.filter((id) => id !== here && !known.some((other) => other !== here && other !== id && Math.max(apart(here, other), apart(id, other)) < apart(here, id)))
}

/** Two spots never closer round the visitor than this, in degrees (the user, 2026-12-01: "each in a different place, not all in one spot"). */
const APART = 22

const placed = new Map<string, Map<string, { yaw: number; pitch: number; way: { bearing: number; distance: number } }>>()

/**
 * Where each other panorama's spot stands, seen from one: towards it, lower the
 * nearer it is. Panoramas that lie one behind another would put their spots in one
 * heap, so spots closer round than `APART` are eased apart, each by half, until none
 * are — the nearer moving least. Worked out once a panorama and a set of marks.
 */
function placesFrom(here: string, ids: readonly string[]) {
  const cacheKey = `${here}|${ids.join(',')}`
  const kept = placed.get(cacheKey)
  if (kept) return kept
  const list = neighbours(here, ids).flatMap((id) => {
    const way = towards(here, id)
    return way ? [{ id, way, yaw: facing[here]! + way.bearing, pitch: -deg(Math.atan2(EYE, way.distance)) }] : []
  })
  const result = new Map(spreadApart(list).map((p) => [p.id, { yaw: wrap(p.yaw), pitch: p.pitch, way: p.way }]))
  placed.set(cacheKey, result)
  return result
}

/** Spots closer round than `APART` eased apart, the nearer moving least (above). */
function spreadApart<T extends { yaw: number; way: { distance: number } }>(list: T[]) {
  for (let round = 0; round < 60; round++) {
    let moved = false
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!
        const b = list[j]!
        const gap = wrap(b.yaw - a.yaw)
        if (Math.abs(gap) >= APART - 0.01) continue
        const push = (APART - Math.abs(gap)) / 2
        const side = gap === 0 ? (a.way.distance <= b.way.distance ? 1 : -1) : Math.sign(gap)
        // The farther of the two takes more of the move, so the near one stays truer.
        const share = b.way.distance / (a.way.distance + b.way.distance)
        a.yaw -= side * push * 2 * (1 - share)
        b.yaw += side * push * 2 * share
        moved = true
      }
    if (!moved) break
  }
  return list
}

let walking = false

export const isWalking = () => walking

function layerOf(screen: HTMLElement) {
  let layer = screen.querySelector<HTMLElement>(':scope > .rh-walk:not(.rh-walk--rooms)')
  if (!layer) {
    layer = document.createElement('div')
    layer.className = 'rh-walk'
    const veil = document.createElement('div')
    veil.className = 'rh-walk__veil'
    veil.setAttribute('aria-hidden', 'true')
    screen.append(layer, veil)
  }
  return layer
}

function spotButton(layer: HTMLElement, id: string, mark: HTMLElement) {
  const name = mark.querySelector('.panorama-mark__name')?.textContent ?? ''
  return spotIn(layer, id, name, mark.getAttribute('aria-label') ?? name)
}

/** A spot on the ground: a ring with an arrow, its name over it (red-hills.css, .rh-walk__spot). */
export function spotIn(layer: HTMLElement, id: string, name: string, label: string) {
  let button = layer.querySelector<HTMLButtonElement>(`:scope > [data-walk="${id}"]`)
  if (!button) {
    button = document.createElement('button')
    button.type = 'button'
    button.className = 'rh-walk__spot'
    button.dataset['walk'] = id
    button.innerHTML = '<span class="rh-walk__ground" aria-hidden="true"><span class="rh-walk__arrow"></span></span><span class="rh-walk__name" dir="auto"></span>'
    layer.append(button)
  }
  if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label)
  const nameEl = button.querySelector('.rh-walk__name')!
  if (nameEl.textContent !== name) nameEl.textContent = name
  return button
}

/*
 * The small map inside a panorama (the user, 2026-12-02: "mini map gowa kol 360 … feha
 * radar"): the whole top view, uncut, as delivered (src/ui/panorama-minimap.webp,
 * measured with the key; the user: "el sora kolha teban gowa el minimap"), a dot where each panorama stands — pressed, the visitor walks there — and on the
 * one shown a radar: a fan the width of the picture in sight, turning as the visitor
 * looks round. In a corner, out of the way of the picture (red-hills.css, .rh-minimap).
 */
const onMap = (id: string) => {
  const at = spots[id]
  // The places are shares of the top view's width, down as across: down is read against its height.
  return at ? { x: at.x * 100, y: (at.y / key.tall) * 100 } : undefined
}

function minimapOf(screen: HTMLElement) {
  let map = screen.querySelector<HTMLElement>(':scope > .rh-minimap')
  if (!map) {
    map = document.createElement('div')
    map.className = 'rh-minimap'
    map.setAttribute('data-rh-own', '')
    map.setAttribute('role', 'group')
    map.innerHTML =
      `<img class="rh-minimap__picture" src="${minimapPicture}" alt="" draggable="false">` +
      RADAR +
      '<span class="rh-minimap__here" aria-hidden="true"></span>'
    screen.append(map)
  }
  const name = currentLabel()?.('panorama.map.label') ?? ''
  if (map.getAttribute('aria-label') !== name) map.setAttribute('aria-label', name)
  return map
}

/** The radar's fan, as both small maps draw it (this and src/ui/interior-map.ts). */
export const RADAR =
  '<span class="rh-minimap__radar" aria-hidden="true"><svg viewBox="-50 -50 100 100"><defs><radialGradient id="rh-radar-fade"><stop offset="0" stop-color="var(--rh-radar)" stop-opacity="0.75"/><stop offset="1" stop-color="var(--rh-radar)" stop-opacity="0.08"/></radialGradient></defs><path class="rh-minimap__fan" fill="url(#rh-radar-fade)"/></svg></span>'

/** A fan opening `width` degrees round the top, `reach` of the radius long. */
export function fan(width: number) {
  const half = rad(Math.min(170, width) / 2)
  const r = 48
  const x = Math.sin(half) * r
  const y = -Math.cos(half) * r
  return `M0 0L${(-x).toFixed(2)} ${y.toFixed(2)}A${r} ${r} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`
}

/** A spot's name as its mark shows it, "Main pool": the small map's note (src/ui/minimap-tip.ts). */
function nameOf(mark: HTMLElement) {
  return mark.textContent?.trim() || (mark.getAttribute('aria-label') ?? '')
}

function paintMinimap(screen: HTMLElement, viewer: Viewer, here: string, marks: Map<string, HTMLElement>) {
  const map = minimapOf(screen)
  const at = onMap(here)
  map.hidden = !at
  if (!at) return
  // The panoramas, each a dot to walk to; the one shown wears the radar instead.
  const shown = new Set<string>()
  for (const [id, mark] of marks) {
    const place = onMap(id)
    if (!place || id === here) continue
    shown.add(id)
    let dot = map.querySelector<HTMLButtonElement>(`:scope > [data-map="${id}"]`)
    if (!dot) {
      dot = document.createElement('button')
      dot.type = 'button'
      dot.className = 'rh-minimap__dot'
      dot.dataset['map'] = id
      map.append(dot)
    }
    const label = mark.getAttribute('aria-label') ?? ''
    if (dot.getAttribute('aria-label') !== label) dot.setAttribute('aria-label', label)
    const name = nameOf(mark)
    if (dot.dataset['rhName'] !== name) dot.dataset['rhName'] = name
    dot.style.left = `${place.x.toFixed(2)}%`
    dot.style.top = `${place.y.toFixed(2)}%`
    dot.onclick = () => void walk(here, id)
  }
  for (const dot of map.querySelectorAll<HTMLElement>(':scope > [data-map]')) {
    if (!shown.has(dot.dataset['map']!)) dot.remove()
  }
  // Where the visitor looks, as a bearing on the top view; how wide the picture in sight is.
  const bearing = wrap(viewer.view.yaw - facing[here]!)
  const aspect = screen.clientWidth / Math.max(1, screen.clientHeight)
  const across = 2 * deg(Math.atan(Math.tan(rad(viewer.view.fov) / 2) * aspect))
  const radar = map.querySelector<HTMLElement>('.rh-minimap__radar')!
  const here2 = map.querySelector<HTMLElement>('.rh-minimap__here')!
  const hereMark = marks.get(here)
  const hereName = hereMark ? nameOf(hereMark) : ''
  if (here2.dataset['rhName'] !== hereName) here2.dataset['rhName'] = hereName
  for (const el of [radar, here2]) {
    el.style.left = `${at.x.toFixed(2)}%`
    el.style.top = `${at.y.toFixed(2)}%`
  }
  radar.style.transform = `translate(-50%, -50%) rotate(${bearing.toFixed(1)}deg)`
  const d = fan(across)
  const path = radar.querySelector('path')!
  if (path.getAttribute('d') !== d) path.setAttribute('d', d)
}

function paint() {
  const screen = document.querySelector<HTMLElement>(SCREEN)
  const canvas = screen?.querySelector('.panorama__canvas')
  if (!screen || !canvas) return false
  const viewer = viewerOf(canvas)
  const marks = marksOutside(screen)
  const here = viewer ? idOf(viewer.picture, marks) : undefined
  if (viewer && here && facing[here] !== undefined) paintMinimap(screen, viewer, here, marks)
  const layer = layerOf(screen)
  layer.hidden = walking || !viewer || !here || facing[here] === undefined
  if (layer.hidden || !viewer || !here) return true

  const width = screen.clientWidth
  const height = screen.clientHeight
  const shown = new Set<string>()
  const places = placesFrom(here, [...marks.keys()])
  for (const [id, mark] of marks) {
    const place = places.get(id)
    if (!place) continue
    const { yaw, pitch, way } = place
    shown.add(id)
    const button = spotButton(layer, id, mark)
    const at = onScreen(yaw, pitch, viewer.view, width, height)
    const inside = at && at.left > -60 && at.left < width + 60 && at.top > -60 && at.top < height + 60
    button.hidden = !inside
    if (!at || !inside) continue
    const near = Math.min(1, Math.max(0.7, Math.atan2(EYE, way.distance) / Math.atan2(EYE, FULL_AT)))
    // Never smaller than a finger: the ring is 72 px across at full size, and 44 px is the floor.
    const scale = Math.max(0.62, near * (OPEN_FOV / viewer.view.fov) ** 0.6)
    button.style.transform = `translate(${at.left.toFixed(1)}px, ${at.top.toFixed(1)}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`
    // The nearer in front, over the farther.
    button.style.zIndex = String(Math.round(1000 - way.distance))
    button.onclick = () => void walk(here, id)
  }
  for (const button of layer.querySelectorAll<HTMLElement>(':scope > [data-walk]')) {
    if (!shown.has(button.dataset['walk']!)) button.remove()
  }
  return true
}

/** Over a number of milliseconds, each frame told how far through it is. */
function over(ms: number, step: (t: number) => void) {
  return new Promise<void>((done) => {
    const start = performance.now()
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      step(t)
      if (t < 1) requestAnimationFrame(frame)
      else done()
    }
    requestAnimationFrame(frame)
  })
}

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms))

/**
 * The picture the viewer will show for the next panorama, asked for while the visitor
 * steps in: the widest copy the graphics card holds, as the viewer chooses, at the
 * address the viewer was handed this one's from.
 */
function fetchAhead(canvas: HTMLCanvasElement, current: Viewer['picture'], from: string, to: string): Promise<void> {
  const mine = served[from]
  const next = served[to]
  if (!mine || !next) return Promise.resolve()
  const gl = canvas.getContext('webgl')
  const drawable = gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : 4096
  /*
   * No wider than the engine chose for the picture showing: it picks by screen (a phone
   * takes 4096, never 8192), and the copies it fetched are the ones the browser has seen.
   */
  const fetched = new Set(performance.getEntriesByType('resource').map((entry) => entry.name))
  const chosen = current.widths.filter((w) => [...fetched].some((name) => name.endsWith(w.path))).map((w) => w.width)
  const most = Math.min(drawable, chosen.length > 0 ? Math.max(...chosen) : (current.widths[0]?.width ?? drawable))
  const pick = [...next.widths].reverse().find((w) => w.width <= most) ?? next.widths[0]
  const handed = current.widths[0]?.path
  const own = mine.widths[0]?.path
  if (!pick || !handed || !own || !handed.endsWith(own)) return Promise.resolve()
  const image = new Image()
  image.decoding = 'async'
  image.src = handed.slice(0, handed.length - own.length) + pick.path
  return image.decode().catch(() => undefined)
}

async function walk(from: string, to: string) {
  const screen = document.querySelector<HTMLElement>(SCREEN)
  const mark = screen ? marksOutside(screen).get(to) : undefined
  const way = towards(from, to)
  const arriveYaw = facing[to]
  if (!screen || !mark || !way || arriveYaw === undefined) return
  // Towards the spot as it is drawn; the arrival faces the true way walked.
  const goYaw = placesFrom(from, [...marksOutside(screen).keys()]).get(to)?.yaw ?? facing[from]! + way.bearing
  await stepThrough(from, to, goYaw, wrap(arriveYaw + way.bearing), () => mark.click())
}

/** The viewer of the panorama open now, found again each time: the picture may change under it. */
const liveViewer = () => {
  const canvas = document.querySelector(SCREEN)?.querySelector('.panorama__canvas')
  return canvas ? viewerOf(canvas) : undefined
}

/**
 * The walk itself, from one panorama to another: turn to `goYaw` and step in, `open`
 * the next under a soft blur, and step out facing `facingThere`. Both walks use it,
 * round the site and between a flat's rooms (src/ui/interior-map.ts).
 */
export async function stepThrough(from: string, to: string, goYaw: number, facingThere: number, open: () => void) {
  const screen = document.querySelector<HTMLElement>(SCREEN)
  const canvas = screen?.querySelector<HTMLCanvasElement>('.panorama__canvas')
  const first = canvas ? viewerOf(canvas) : undefined
  if (!screen || !canvas || !first || walking) return

  if (still.matches) {
    open()
    await wait(50)
    liveViewer()?.onView({ yaw: facingThere, pitch: 0, fov: OPEN_FOV })
    return
  }

  walking = true
  paint()
  const ahead = fetchAhead(canvas, first.picture, from, to)
  const veil = screen.querySelector<HTMLElement>(':scope > .rh-walk__veil')
  const start = first.view
  const turn = wrap(goYaw - start.yaw)
  try {
    // Turn to it and step in; the blur comes up over the last of the step.
    await over(IN_MS, (t) => {
      const e = ease(t)
      liveViewer()?.onView({ yaw: wrap(start.yaw + turn * e), pitch: start.pitch * (1 - e), fov: start.fov + (CLOSE_FOV - start.fov) * e })
      if (veil) veil.style.opacity = String(Math.max(0, (t - 0.45) / 0.55))
    })
    // Under the blur, until the next picture has arrived (on a slow line, no longer than a few seconds).
    await Promise.race([ahead, wait(4000)])
    // The next panorama, close, facing on the way the visitor walked; the engine fades it in.
    open()
    await wait(0)
    liveViewer()?.onView({ yaw: facingThere, pitch: 0, fov: CLOSE_FOV })
    await wait(CHANGE_MS)
    // And step out as the blur clears.
    await over(OUT_MS, (t) => {
      const e = easeOut(t)
      liveViewer()?.onView({ yaw: facingThere, pitch: 0, fov: CLOSE_FOV + (OPEN_FOV - CLOSE_FOV) * e })
      if (veil) veil.style.opacity = String(Math.max(0, 1 - t / 0.6))
    })
  } finally {
    if (veil) veil.style.opacity = '0'
    walking = false
  }
}

let running = false
function loop() {
  if (paint()) requestAnimationFrame(loop)
  else running = false
}
function soon() {
  if (running || !document.querySelector(SCREEN)) return
  running = true
  requestAnimationFrame(loop)
}

export function startPanoramaWalk() {
  // Only while a panorama is open; its loop stops when the panorama closes.
  onPage(SCREEN, () => soon())
}
