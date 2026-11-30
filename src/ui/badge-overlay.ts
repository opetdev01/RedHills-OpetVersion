/**
 * The buildings' badges on a phone (Nour, 2026-11-30: on her iPhone a badge came out
 * huge, then cut to a white sliver; "put it on the building, small").
 *
 * The engine draws each badge inside a small picture of its own that the map scales
 * down, and Safari cannot draw web content in such a picture faithfully: it clips it
 * to the picture's own small box, or draws it at full size. So on a phone the badge
 * is drawn again as a plain element beside that picture, in the same pane of the map
 * (so it moves with the map), on the same spot: the centre of the engine's box,
 * raised to just under the building's top edge (`--badge-edge`, src/ui/label-lift.ts),
 * as the web does. The engine's badge stays where it is, unseen (red-hills.css), and
 * stays the one that says what to show: its words and its status colour are read
 * from it. A wide screen keeps the engine's badges as they are.
 */

const ROOM = '.map-badge-room'
const phone = window.matchMedia('(max-width: 40rem)')

const copies = new Map<HTMLElement, HTMLElement>()
let running = false

function place() {
  const rooms = phone.matches ? [...document.querySelectorAll<HTMLElement>(ROOM)] : []
  for (const [room, copy] of copies) {
    if (!rooms.includes(room) || !room.isConnected) {
      copy.remove()
      copies.delete(room)
    }
  }
  for (const room of rooms) {
    const badge = room.querySelector<HTMLElement>('.map-badge')
    const picture = room.closest('foreignObject')?.ownerSVGElement
    const pane = picture?.parentElement
    if (!badge || !picture || !pane) continue
    let copy = copies.get(room)
    if (!copy || copy.parentElement !== pane) {
      copy?.remove()
      copy = document.createElement('div')
      copy.className = 'rh-badge'
      copy.setAttribute('aria-hidden', 'true')
      copy.innerHTML = '<span class="rh-badge__dot"></span><span class="rh-badge__words"></span>'
      pane.append(copy)
      copies.set(room, copy)
    }
    const words = badge.textContent?.trim() ?? ''
    const holder = copy.querySelector<HTMLElement>('.rh-badge__words')!
    if (holder.textContent !== words) holder.textContent = words
    const dot = getComputedStyle(badge, '::before')
    const dotEl = copy.querySelector<HTMLElement>('.rh-badge__dot')!
    const shown = dot.display !== 'none'
    if (dotEl.hidden === shown) dotEl.hidden = !shown
    if (shown && dotEl.style.backgroundColor !== dot.backgroundColor) dotEl.style.backgroundColor = dot.backgroundColor
    // Where the engine's box is, in the pane's own pixels.
    const box = picture.getBoundingClientRect()
    const origin = pane.getBoundingClientRect()
    const edge = parseFloat(room.style.getPropertyValue('--badge-edge')) || 0
    const lift = Math.max(0, edge - 0.9 * copy.offsetHeight)
    const x = `${(box.left - origin.left + box.width / 2).toFixed(1)}px`
    const y = `${(box.top - origin.top + box.height / 2 - lift).toFixed(1)}px`
    if (copy.style.left !== x) copy.style.left = x
    if (copy.style.top !== y) copy.style.top = y
    const hide = box.width === 0 || getComputedStyle(picture).display === 'none'
    if (copy.hidden !== hide) copy.hidden = hide
  }
}

/* Every frame while badges are up, so they keep to the map through a pan, a pinch and a flight. */
function frame() {
  place()
  if (copies.size > 0) requestAnimationFrame(frame)
  else running = false
}

function soon() {
  if (running) return
  running = true
  requestAnimationFrame(frame)
}

export function startBadgeOverlay() {
  new MutationObserver(soon).observe(document.body, { subtree: true, childList: true })
  phone.addEventListener('change', soon)
  window.addEventListener('resize', soon)
  soon()
}
