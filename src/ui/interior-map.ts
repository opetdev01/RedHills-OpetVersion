import keys from './interior-keys.json' with { type: 'json' }
import { interiors } from '@project/interiors.ts'
import { RADAR, deg, fan, isWalking, onScreen, rad, spotIn, stepThrough, viewerOf, wayBetween, wrap } from './panorama-walk.ts'
import { currentLabel } from './words.ts'
import { onPage } from './page-watch.ts'

/**
 * The small map inside a flat's interior 360° (the user, 2026-12-03: "minimap inside like
 * the reference"): the flat cut from its floor's plan, a dot where each room's panorama
 * was taken — pressed, the tour moves to that room — and on the room shown a radar,
 * turning as the visitor looks round. The same look as the site's small map
 * (src/ui/panorama-walk.ts, red-hills.css .rh-minimap).
 *
 * Along the bottom, a button for each room (paintRooms). In the picture, towards each room
 * next to this one, an arrow on the floor with its name and, at a door's height over it,
 * a door (paintSpots; the user, 2026-12-03: "a sign on the door that it opens, and
 * arrows on the floor that walk me"). A room pressed anywhere is walked to, as round
 * the site (src/ui/panorama-walk.ts).
 *
 * The arrows and doors stand where the room's picture shows its doorways, read off it
 * (project/interiors.ts, `ways`); a flat without them has the row and the small map only.
 *
 * Moving between rooms: the engine opens one panorama per flat action, so each room has
 * an action of its own on the flat's card, unseen (project/presentation.ts, flatActions);
 * a dot presses that room's, and the engine shows its panorama. **A stopgap**: when the
 * engine's flat tour takes several rooms, this goes.
 */
const SCREEN = '.panorama-screen'
/** The room left round a flat's plan in its small map, in pixels, for the points at its edge. */
const EDGE = 9
const ACTIONS = '.floor-plans .scene-floor-plan__card .scene-floor-plan__action'

/** The way on from a room, as its picture shows it (project/interiors.ts, `ways`). */
type Way = { readonly to: string; readonly yaw: number; readonly floor: number; readonly door?: number }
type Room = { readonly panorama: string; readonly wordKey: string; readonly northYaw: number; readonly ways?: readonly Way[] }
type Key = { tall: number; rooms: Record<string, { x: number; y: number } | undefined> }

const DOOR_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4.5a1.5 1.5 0 0 1 1.5-1.5h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="15.5" cy="12.5" r="1.3" fill="currentColor"/></svg>'


const plans = import.meta.glob<string>('./interior-*.webp', { eager: true, query: '?url', import: 'default' })
const flats = interiors as unknown as Record<string, { rooms: readonly Room[] }>
const measured = keys as Record<string, Key | undefined>

/** The flat and room a picture is, by the panorama id in its served path. */
function roomOf(paths: readonly string[]) {
  for (const [code, flat] of Object.entries(flats)) {
    const room = flat.rooms.find((one) => paths.some((path) => path.includes(`/${one.panorama}-`)))
    if (room) return { code, room }
  }
  return undefined
}

function mapOf(screen: HTMLElement, code: string) {
  let map = screen.querySelector<HTMLElement>(':scope > .rh-minimap--flat')
  if (map && map.dataset['flat'] !== code) {
    map.remove()
    map = null
  }
  if (!map) {
    map = document.createElement('div')
    map.className = 'rh-minimap rh-minimap--flat'
    map.dataset['flat'] = code
    map.setAttribute('data-rh-own', '')
    map.setAttribute('role', 'group')
    map.innerHTML = `<span class="rh-minimap__plan"><img class="rh-minimap__picture" src="${plans[`./interior-${code}.webp`] ?? ''}" alt="" draggable="false">${RADAR}<span class="rh-minimap__here" aria-hidden="true"></span></span>`
    screen.append(map)
  }
  return map
}

/** Press the room's own action on the flat's card: the engine opens its panorama. */
function open(room: Room) {
  const words = currentLabel()?.(room.wordKey)
  const action = [...document.querySelectorAll<HTMLButtonElement>(ACTIONS)].find((button) => button.textContent?.trim() === words)
  action?.click()
}

/** Walk to a room: turn towards it, step in, and come out in it facing the way walked. */
function goTo(code: string, from: Room, room: Room) {
  const key = measured[code]
  const way = key ? wayBetween(key.rooms[from.panorama], key.rooms[room.panorama]) : undefined
  if (!way || room === from) return room === from ? undefined : open(room)
  const goYaw = from.ways?.find((one) => one.to === room.panorama)?.yaw ?? from.northYaw + way.bearing
  void stepThrough(from.panorama, room.panorama, goYaw, wrap(room.northYaw + way.bearing), () => open(room))
}

function layerOf(screen: HTMLElement) {
  let layer = screen.querySelector<HTMLElement>(':scope > .rh-walk--rooms')
  if (!layer) {
    layer = document.createElement('div')
    layer.className = 'rh-walk rh-walk--rooms'
    layer.setAttribute('data-rh-own', '')
    screen.append(layer)
  }
  return layer
}

function doorIn(layer: HTMLElement, id: string, name: string) {
  let button = layer.querySelector<HTMLButtonElement>(`:scope > [data-door="${id}"]`)
  if (!button) {
    button = document.createElement('button')
    button.type = 'button'
    button.className = 'rh-walk__door'
    button.dataset['door'] = id
    button.innerHTML = DOOR_ICON
    layer.append(button)
  }
  if (button.getAttribute('aria-label') !== name) button.setAttribute('aria-label', name)
  return button
}

/** The arrows on the floor of the room shown, and the doors over them, each towards a room next to it. */
function paintSpots(screen: HTMLElement, code: string, here: Room, view: { yaw: number; pitch: number; fov: number }) {
  const layer = layerOf(screen)
  layer.hidden = isWalking()
  if (layer.hidden) return
  const label = currentLabel()
  const width = screen.clientWidth
  const height = screen.clientHeight
  // Nothing under the small map or the row of rooms, where it would be lost.
  const box = screen.getBoundingClientRect()
  const covers = [':scope > .rh-minimap--flat', ':scope > .rh-rooms'].flatMap((sel) => {
    const r = screen.querySelector(sel)?.getBoundingClientRect()
    return r ? [r] : []
  })
  const clear = (left: number, top: number) =>
    // Whole on the screen, never cut at its edge: half the widest sign (its name) from each side.
    left > 64 && left < width - 64 && top > 48 && top < height - 40 &&
    !covers.some((r) => left > r.left - box.left - 36 && left < r.right - box.left + 36 && top > r.top - box.top - 36 && top < r.bottom - box.top + 36)
  const scale = Math.max(0.62, Math.min(1, (80 / view.fov) ** 0.6))
  const shown = new Set<string>()
  const rooms = flats[code]!.rooms
  for (const way of here.ways ?? []) {
    const room = rooms.find((one) => one.panorama === way.to)
    if (!room) continue
    shown.add(room.panorama)
    const name = label?.(room.wordKey) ?? ''
    const go = () => goTo(code, here, room)
    const spot = spotIn(layer, room.panorama, name, name)
    const at = onScreen(way.yaw, way.floor, view, width, height)
    spot.hidden = !at || !clear(at.left, at.top)
    if (at && !spot.hidden) {
      spot.style.transform = `translate(${at.left.toFixed(1)}px, ${at.top.toFixed(1)}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`
      spot.onclick = go
    }
    if (way.door === undefined) continue
    const door = doorIn(layer, room.panorama, name)
    const atDoor = onScreen(way.yaw, way.door, view, width, height)
    door.hidden = !atDoor || !clear(atDoor.left, atDoor.top)
    if (atDoor && !door.hidden) {
      door.style.transform = `translate(${atDoor.left.toFixed(1)}px, ${atDoor.top.toFixed(1)}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`
      door.onclick = go
    }
  }
  for (const button of layer.querySelectorAll<HTMLElement>(':scope > [data-walk], :scope > [data-door]')) {
    if (!shown.has(button.dataset['walk'] ?? button.dataset['door']!)) button.remove()
  }
}

/**
 * The rooms of the flat, a row of buttons along the bottom of the picture (the user,
 * 2026-12-03: "buttons at the bottom, side by side, that take me"): the room shown is
 * marked, each other walks there. Beside the small map, never under it.
 */
function paintRooms(screen: HTMLElement, map: HTMLElement, code: string, here: Room) {
  let bar = screen.querySelector<HTMLElement>(':scope > .rh-rooms')
  if (!bar) {
    bar = document.createElement('nav')
    bar.className = 'rh-rooms'
    bar.setAttribute('data-rh-own', '')
    screen.append(bar)
  }
  const label = currentLabel()
  const name = label?.('plans.room.list') ?? ''
  if (bar.getAttribute('aria-label') !== name) bar.setAttribute('aria-label', name)
  // The small map stands over the row (red-hills.css): how tall the row is.
  const tall = `${bar.offsetHeight}px`
  if (map.style.getPropertyValue('--rh-rooms-h') !== tall) map.style.setProperty('--rh-rooms-h', tall)
  bar.hidden = isWalking()
  const rooms = flats[code]!.rooms
  for (const one of rooms) {
    let button = bar.querySelector<HTMLButtonElement>(`:scope > [data-room="${one.panorama}"]`)
    if (!button) {
      button = document.createElement('button')
      button.type = 'button'
      button.className = 'rh-rooms__room'
      button.dataset['room'] = one.panorama
      button.setAttribute('dir', 'auto')
      bar.append(button)
    }
    const words = label?.(one.wordKey) ?? ''
    if (button.textContent !== words) button.textContent = words
    const current = one === here
    if (current !== (button.getAttribute('aria-current') === 'true')) {
      if (current) {
        button.setAttribute('aria-current', 'true')
        // Where the row slides, the room shown brought into it.
        bar.scrollTo({ left: button.offsetLeft - (bar.clientWidth - button.offsetWidth) / 2, behavior: 'smooth' })
      } else button.removeAttribute('aria-current')
    }
    button.onclick = () => goTo(code, here, one)
  }
  for (const button of bar.querySelectorAll<HTMLElement>(':scope > [data-room]')) {
    if (!rooms.some((one) => one.panorama === button.dataset['room'])) button.remove()
  }
}

function paint() {
  const screen = document.querySelector<HTMLElement>(SCREEN)
  const canvas = screen?.querySelector('.panorama__canvas')
  if (!screen || !canvas) return false
  const viewer = viewerOf(canvas)
  const found = viewer ? roomOf([viewer.picture.path, ...viewer.picture.widths.map((w) => w.path)]) : undefined
  const key = found ? measured[found.code] : undefined
  if (!viewer || !found || !key) {
    screen.querySelector(':scope > .rh-minimap--flat')?.remove()
    screen.querySelector(':scope > .rh-rooms')?.remove()
    screen.querySelector(':scope > .rh-walk--rooms')?.remove()
    return true
  }
  const map = mapOf(screen, found.code)
  paintRooms(screen, map, found.code, found.room)
  paintSpots(screen, found.code, found.room, viewer.view)
  const label = currentLabel()
  const name = label?.('plans.room.map') ?? ''
  if (map.getAttribute('aria-label') !== name) map.setAttribute('aria-label', name)
  map.style.setProperty('--rh-flat-tall', String(key.tall))
  /*
   * A flat taller than wide lies on its side (the user, 2026-12-03: the small map was
   * squeezed narrow): the box as large as the site's small map, the plan turned a quarter
   * into it, its points and radar with it. Turned, the plan is as wide as the box is tall.
   */
  const plan = map.querySelector<HTMLElement>('.rh-minimap__plan')!
  const turned = key.tall > 1
  map.toggleAttribute('data-turned', turned)
  // A margin round the plan, so a point or the radar at its edge is never cut by the box (the user, 2026-12-03).
  const margin = 2 * EDGE
  const planW = turned ? `${map.clientHeight - margin}px` : ''
  const planH = turned ? `${map.clientWidth - margin * map.clientWidth / map.clientHeight}px` : ''
  if (plan.style.width !== planW) plan.style.width = planW
  if (plan.style.height !== planH) plan.style.height = planH
  const at = (id: string) => {
    const spot = key.rooms[id]
    return spot ? { x: spot.x * 100, y: (spot.y / key.tall) * 100 } : undefined
  }
  // Each other room, a dot to go to.
  const shown = new Set<string>()
  for (const room of flats[found.code]!.rooms) {
    const place = at(room.panorama)
    if (!place || room === found.room) continue
    shown.add(room.panorama)
    let dot = plan.querySelector<HTMLButtonElement>(`:scope > [data-room="${room.panorama}"]`)
    if (!dot) {
      dot = document.createElement('button')
      dot.type = 'button'
      dot.className = 'rh-minimap__dot'
      dot.dataset['room'] = room.panorama
      plan.append(dot)
    }
    dot.onclick = () => goTo(found.code, found.room, room)
    const words = label?.(room.wordKey) ?? ''
    if (dot.getAttribute('aria-label') !== words) {
      dot.setAttribute('aria-label', words)
      dot.dataset['rhName'] = words
    }
    dot.style.left = `${place.x.toFixed(2)}%`
    dot.style.top = `${place.y.toFixed(2)}%`
  }
  for (const dot of plan.querySelectorAll<HTMLElement>(':scope > [data-room]')) {
    if (!shown.has(dot.dataset['room']!)) dot.remove()
  }
  // The room shown: where it is, and the radar the way the visitor looks.
  const here = at(found.room.panorama)
  const radar = map.querySelector<HTMLElement>('.rh-minimap__radar')!
  const dot = map.querySelector<HTMLElement>('.rh-minimap__here')!
  const hereName = label?.(found.room.wordKey) ?? ''
  if (dot.dataset['rhName'] !== hereName) dot.dataset['rhName'] = hereName
  for (const el of [radar, dot]) {
    el.hidden = !here
    if (here) {
      el.style.left = `${here.x.toFixed(2)}%`
      el.style.top = `${here.y.toFixed(2)}%`
    }
  }
  const bearing = wrap(viewer.view.yaw - found.room.northYaw)
  const aspect = screen.clientWidth / Math.max(1, screen.clientHeight)
  const across = 2 * deg(Math.atan(Math.tan(rad(viewer.view.fov) / 2) * aspect))
  radar.style.transform = `translate(-50%, -50%) rotate(${bearing.toFixed(1)}deg)`
  const path = radar.querySelector('path')!
  const d = fan(across)
  if (path.getAttribute('d') !== d) path.setAttribute('d', d)
  return true
}

let running = false
function loop() {
  if (paint()) requestAnimationFrame(loop)
  else running = false
}

/** Only while a panorama is open; its loop stops when it closes. */
export function startInteriorMap() {
  onPage(SCREEN, () => {
    if (running) return
    running = true
    requestAnimationFrame(loop)
  })
}
