import keys from './interior-keys.json' with { type: 'json' }
import { interiors } from '@project/interiors.ts'
import { RADAR, deg, fan, rad, viewerOf, wrap } from './panorama-walk.ts'
import { currentLabel } from './words.ts'
import { onPage } from './page-watch.ts'

/**
 * The small map inside a flat's interior 360° (the user, 2026-12-03: "minimap inside like
 * the reference"): the flat cut from its floor's plan, a dot where each room's panorama
 * was taken — pressed, the tour moves to that room — and on the room shown a radar,
 * turning as the visitor looks round. The same look as the site's small map
 * (src/ui/panorama-walk.ts, red-hills.css .rh-minimap).
 *
 * Moving between rooms: the engine opens one panorama per flat action, so each room has
 * an action of its own on the flat's card, unseen (project/presentation.ts, flatActions);
 * a dot presses that room's, and the engine shows its panorama. **A stopgap**: when the
 * engine's flat tour takes several rooms, this goes.
 */
const SCREEN = '.panorama-screen'
const ACTIONS = '.floor-plans .scene-floor-plan__card .scene-floor-plan__action'

type Room = { readonly panorama: string; readonly wordKey: string; readonly northYaw: number }
type Key = { tall: number; rooms: Record<string, { x: number; y: number } | undefined> }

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
    map.innerHTML = `<img class="rh-minimap__picture" src="${plans[`./interior-${code}.webp`] ?? ''}" alt="" draggable="false">${RADAR}<span class="rh-minimap__here" aria-hidden="true"></span>`
    screen.append(map)
  }
  return map
}

/** Press the room's own action on the flat's card: the engine opens its panorama. */
function goTo(room: Room) {
  const words = currentLabel()?.(room.wordKey)
  const action = [...document.querySelectorAll<HTMLButtonElement>(ACTIONS)].find((button) => button.textContent?.trim() === words)
  action?.click()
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
    return true
  }
  const map = mapOf(screen, found.code)
  const label = currentLabel()
  const name = label?.('plans.room.map') ?? ''
  if (map.getAttribute('aria-label') !== name) map.setAttribute('aria-label', name)
  map.style.setProperty('--rh-flat-tall', String(key.tall))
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
    let dot = map.querySelector<HTMLButtonElement>(`:scope > [data-room="${room.panorama}"]`)
    if (!dot) {
      dot = document.createElement('button')
      dot.type = 'button'
      dot.className = 'rh-minimap__dot'
      dot.dataset['room'] = room.panorama
      dot.addEventListener('click', () => goTo(room))
      map.append(dot)
    }
    const words = label?.(room.wordKey) ?? ''
    if (dot.getAttribute('aria-label') !== words) {
      dot.setAttribute('aria-label', words)
      dot.dataset['rhName'] = words
    }
    dot.style.left = `${place.x.toFixed(2)}%`
    dot.style.top = `${place.y.toFixed(2)}%`
  }
  for (const dot of map.querySelectorAll<HTMLElement>(':scope > [data-room]')) {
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
