/**
 * A scroll line under the floors on a phone (Nour, 2026-11-30: "put the scroll line
 * under them, so the visitor understands they can drag right and left"; then "outside
 * the bar, not inside").
 *
 * Under each row of floors that slides sideways — the 3D building's and the plans' —
 * while it holds more than fits: a thin light track, centred under the row, and on it
 * a darker piece as long as the share of the row in view, where that share is. It is
 * its own element on the page (`.rh-scroll-line`, red-hills.css), kept under its row
 * every frame while shown, since the rows move with the sheets. A wide screen sees none.
 */

const ROWS = '.building-tour__floors, .floor-plans .floor-plans__floors'
/** The track's share of the row's width. */
const TRACK = 0.3
/** The room between the row's foot and the line. */
const GAP = 5

import { busyFor, onPage } from './page-watch.ts'

const phone = window.matchMedia('(max-width: 40rem)')
const lines = new Map<HTMLElement, HTMLElement>()

function lineFor(row: HTMLElement) {
  let line = lines.get(row)
  if (!line) {
    line = document.createElement('div')
    line.className = 'rh-scroll-line'
    line.setAttribute('aria-hidden', 'true')
    line.setAttribute('data-rh-own', '')
    line.innerHTML = '<span class="rh-scroll-line__thumb"></span>'
    lines.set(row, line)
  }
  // In the row's own page (the 3D tour or the plans), so it stands on that page's layer, over what is under it.
  const page = row.closest<HTMLElement>('.building-tour, .floor-plans') ?? document.body
  if (line.parentElement !== page) page.append(line)
  return line
}

/** A row read: whether its line shows, and where. */
type Seen = { row: HTMLElement; shown: boolean; left: string; top: string; width: string; thumbX: string; thumbW: string }

function read(row: HTMLElement): Seen {
  const box = row.getBoundingClientRect()
  const shown = phone.matches && row.isConnected && box.width > 0 && getComputedStyle(row).visibility !== 'hidden' && row.scrollWidth > row.clientWidth + 1
  const trackW = box.width * TRACK
  const thumbW = Math.max(12, trackW * (row.clientWidth / Math.max(1, row.scrollWidth)))
  const travel = row.scrollWidth - row.clientWidth
  // In a right-to-left row the start is at the right and scrollLeft runs negative.
  const done = travel > 0 ? Math.min(1, Math.abs(row.scrollLeft) / travel) : 0
  const rtl = shown && getComputedStyle(row).direction === 'rtl'
  const thumbX = (rtl ? 1 - done : done) * (trackW - thumbW)
  return {
    row,
    shown,
    left: `${(box.left + (box.width - trackW) / 2).toFixed(1)}px`,
    top: `${(box.bottom + GAP).toFixed(1)}px`,
    width: `${trackW.toFixed(1)}px`,
    thumbX: `${thumbX.toFixed(1)}px`,
    thumbW: `${thumbW.toFixed(1)}px`,
  }
}

function paint(seen: Seen) {
  const line = seen.shown ? lineFor(seen.row) : lines.get(seen.row)
  if (!line) return
  if (line.hidden === seen.shown) line.hidden = !seen.shown
  if (!seen.shown) return
  const set = (el: HTMLElement, name: string, value: string) => {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value)
  }
  set(line, 'left', seen.left)
  set(line, 'top', seen.top)
  set(line, 'width', seen.width)
  const thumb = line.firstElementChild as HTMLElement
  set(thumb, 'left', seen.thumbX)
  set(thumb, 'width', seen.thumbW)
}

/** Every row read first, then every line drawn (src/ui/page-watch.ts). */
function measure() {
  const rows = new Set(document.querySelectorAll<HTMLElement>(ROWS))
  if (rows.size === 0 && lines.size === 0) return
  const seen = [...rows].map(read)
  return () => {
    for (const [row, line] of lines) {
      if (!rows.has(row)) {
        line.remove()
        lines.delete(row)
      }
    }
    for (const one of seen) paint(one)
  }
}

/*
 * The plans' floors slide under the finger by hand on a phone (Nour, 2026-11-30: on her
 * iPhone the plans' row would not slide, though the 3D one does, and the same row slides
 * in every other browser). The row is told to leave a finger to the page
 * (`touch-action: none`, red-hills.css), and the finger's sideways move is followed
 * here, gliding on a little after a flick. A floor pressed without a slide still opens.
 */
const HAND_ROW = '.floor-plans .floor-plans__floors'
/** A finger that moved more than this is sliding the row, not pressing a floor. */
const SLIDE = 6
/** How quickly a flicked row comes to rest (its speed is kept by this much each frame). */
const GLIDE = 0.94

function slideByHand() {
  let row: HTMLElement | undefined
  let startX = 0
  let startScroll = 0
  let lastX = 0
  let lastT = 0
  let speed = 0
  let sliding = false
  let glide: number | undefined

  document.addEventListener('pointerdown', (event) => {
    if (!phone.matches || event.pointerType === 'mouse') return
    const hit = (event.target as Element | null)?.closest?.<HTMLElement>(HAND_ROW)
    if (!hit) return
    if (glide !== undefined) cancelAnimationFrame(glide)
    glide = undefined
    row = hit
    startX = lastX = event.clientX
    lastT = event.timeStamp
    startScroll = hit.scrollLeft
    speed = 0
    sliding = false
  }, true)

  document.addEventListener('pointermove', (event) => {
    if (!row) return
    const dx = event.clientX - startX
    if (!sliding && Math.abs(dx) < SLIDE) return
    sliding = true
    const dt = Math.max(1, event.timeStamp - lastT)
    speed = (event.clientX - lastX) / dt
    lastX = event.clientX
    lastT = event.timeStamp
    row.scrollLeft = startScroll - dx
  }, true)

  const end = () => {
    const was = row
    row = undefined
    if (!was || !sliding) return
    // A flick glides on, slowing, from the finger's last speed (px per ms → px per frame).
    let v = -speed * 16
    const step = () => {
      v *= GLIDE
      if (Math.abs(v) < 0.5) {
        glide = undefined
        return
      }
      was.scrollLeft += v
      glide = requestAnimationFrame(step)
    }
    glide = requestAnimationFrame(step)
  }
  document.addEventListener('pointerup', end, true)
  document.addEventListener('pointercancel', end, true)

  // The press that ended a slide does not also press the floor under it.
  document.addEventListener('click', (event) => {
    if (!sliding || !(event.target as Element | null)?.closest?.(HAND_ROW)) return
    sliding = false
    event.stopPropagation()
    event.preventDefault()
  }, true)
}

/*
 * When a row comes or goes, and every frame only for a moment after the visitor touches,
 * scrolls or a sheet slides — the rows move with the sheets — never while all is still.
 */
export function startScrollHint() {
  slideByHand()
  const soon = onPage(null, () => (phone.matches || lines.size > 0 ? measure() : undefined))
  busyFor(() => (phone.matches && document.querySelector(ROWS) ? measure() : undefined), 700)
  phone.addEventListener('change', soon)
}
