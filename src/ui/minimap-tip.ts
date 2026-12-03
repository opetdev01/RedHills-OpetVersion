/**
 * A small note over a point of either small map (src/ui/panorama-walk.ts,
 * src/ui/interior-map.ts) while the pointer is on it, or it has the keyboard: the
 * place's name (the user, 2026-12-03). The name is the point's `data-rh-name`, which
 * the maps write each frame in the visitor's language, so the note follows the
 * language as it changes.
 *
 * Drawn beside the small map, not inside it: the map cuts off whatever passes its
 * edge, and a point near the edge would lose half its note.
 */
const POINT = '.rh-minimap [data-rh-name]'

let tip: HTMLElement | undefined
let on: HTMLElement | undefined

function place() {
  const map = on?.closest<HTMLElement>('.rh-minimap')
  const host = map?.parentElement
  const name = on?.dataset['rhName'] ?? ''
  if (!on || !map || !host || !on.isConnected || !name) return hide()
  if (!tip || tip.parentElement !== host) {
    tip?.remove()
    tip = document.createElement('div')
    tip.className = 'rh-minimap-tip'
    tip.setAttribute('data-rh-own', '')
    tip.setAttribute('aria-hidden', 'true')
    host.append(tip)
  }
  if (tip.textContent !== name) tip.textContent = name
  const room = host.getBoundingClientRect()
  const point = on.getBoundingClientRect()
  const half = tip.offsetWidth / 2
  const x = Math.min(Math.max(point.left + point.width / 2 - room.left, half + 8), room.width - half - 8)
  tip.style.left = `${x}px`
  tip.style.top = `${point.top - room.top}px`
  tip.hidden = false
  requestAnimationFrame(() => {
    if (on) place()
  })
}

function hide() {
  on = undefined
  if (tip) tip.hidden = true
}

function show(event: Event) {
  const point = (event.target as Element | null)?.closest?.<HTMLElement>(POINT)
  if (!point || point === on) return
  const first = !on
  on = point
  if (first) place()
}

function leave(event: Event) {
  const next = (event as PointerEvent | FocusEvent).relatedTarget as Element | null
  if (on && !(next && on.contains(next))) hide()
}

export function startMinimapTip() {
  document.addEventListener('pointerover', (event) => {
    if ((event as PointerEvent).pointerType === 'mouse') show(event)
  })
  document.addEventListener('pointerout', leave)
  document.addEventListener('focusin', show)
  document.addEventListener('focusout', leave)
  document.addEventListener('click', hide, true)
}
