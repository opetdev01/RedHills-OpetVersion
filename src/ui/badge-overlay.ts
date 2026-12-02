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

import { onMap, onPage } from './page-watch.ts'

const ROOM = '.map-badge-room'
const phone = window.matchMedia('(max-width: 40rem)')

const copies = new Map<HTMLElement, HTMLElement>()
/** A copy's height, once one has been drawn: every copy is one height. */
let copyHeight = 0

type Spot = { room: HTMLElement; pane: HTMLElement; words: string; dot: string | null; x: string; y: string; hide: boolean }

/** Every badge read first — its words, its colour, where its box is — then every copy is drawn there. */
function measure() {
  const rooms = phone.matches ? [...document.querySelectorAll<HTMLElement>(ROOM)] : []
  if (rooms.length === 0 && copies.size === 0) return
  const heights = [...copies.values()].map((copy) => copy.offsetHeight).filter((h) => h > 0)
  if (heights.length > 0) copyHeight = heights[0]!
  const spots: Spot[] = []
  for (const room of rooms) {
    const badge = room.querySelector<HTMLElement>('.map-badge')
    const picture = room.closest('foreignObject')?.ownerSVGElement
    const pane = picture?.parentElement
    if (!badge || !picture || !pane) continue
    const look = getComputedStyle(badge, '::before')
    // Where the engine's box is, in the pane's own pixels.
    const box = picture.getBoundingClientRect()
    const origin = pane.getBoundingClientRect()
    const edge = parseFloat(room.style.getPropertyValue('--badge-edge')) || 0
    const lift = Math.max(0, edge - 0.9 * copyHeight)
    spots.push({
      room,
      pane,
      words: badge.textContent?.trim() ?? '',
      dot: look.display !== 'none' ? look.backgroundColor : null,
      x: `${(box.left - origin.left + box.width / 2).toFixed(1)}px`,
      y: `${(box.top - origin.top + box.height / 2 - lift).toFixed(1)}px`,
      hide: box.width === 0 || getComputedStyle(picture).display === 'none',
    })
  }
  return () => draw(spots)
}

function draw(spots: Spot[]) {
  const kept = new Set(spots.map((spot) => spot.room))
  for (const [room, copy] of copies) {
    if (!kept.has(room) || !room.isConnected) {
      copy.remove()
      copies.delete(room)
    }
  }
  let made = false
  for (const spot of spots) {
    let copy = copies.get(spot.room)
    if (!copy || copy.parentElement !== spot.pane) {
      copy?.remove()
      copy = document.createElement('div')
      copy.className = 'rh-badge'
      copy.setAttribute('aria-hidden', 'true')
      copy.setAttribute('data-rh-own', '')
      copy.innerHTML = '<span class="rh-badge__dot"></span><span class="rh-badge__words"></span>'
      spot.pane.append(copy)
      copies.set(spot.room, copy)
      made = true
    }
    const holder = copy.querySelector<HTMLElement>('.rh-badge__words')!
    if (holder.textContent !== spot.words) holder.textContent = spot.words
    // A heart alone wears Favourites' heart, filled, in a round badge, as on the web (Nour, 2026-12-02; red-hills.css).
    const heartOnly = spot.words === '♥'
    if (copy.hasAttribute('data-rh-heart') !== heartOnly) copy.toggleAttribute('data-rh-heart', heartOnly)
    const dotEl = copy.querySelector<HTMLElement>('.rh-badge__dot')!
    if (dotEl.hidden === (spot.dot !== null)) dotEl.hidden = spot.dot === null
    if (spot.dot !== null && dotEl.style.backgroundColor !== spot.dot) dotEl.style.backgroundColor = spot.dot
    if (copy.style.left !== spot.x) copy.style.left = spot.x
    if (copy.style.top !== spot.y) copy.style.top = spot.y
    if (copy.hidden !== spot.hide) copy.hidden = spot.hide
  }
  // A first copy's height is known only once drawn: place them all once more with it.
  if (made && copyHeight === 0) placeBadgesAgain()
}

let again: () => void = () => {}
/** Place the copies again on the next frame: the roofs' edges were read anew (src/ui/label-lift.ts). */
export const placeBadgesAgain = () => again()

/*
 * When badges come or go, and while the map moves or zooms: the copies stand in the
 * map's own pane, so a pan carries them; they are measured again only while the map
 * moves, and not at all while it is still (no longer on every frame).
 */
export function startBadgeOverlay() {
  again = onPage(null, measure)
  onMap(() => (phone.matches ? measure() : undefined))
  phone.addEventListener('change', again)
}
