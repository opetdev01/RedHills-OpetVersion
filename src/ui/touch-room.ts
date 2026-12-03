import { onPage } from './page-watch.ts'

/**
 * Touch areas that never overlap (2026-12-03: "every tappable element at least 44 x 44 on
 * a touch screen, without changing how it looks, and the bigger areas must not overlap
 * their neighbours").
 *
 * On a touch screen the engine already gives every button an unseen touch area of at
 * least 44 x 44 px, centred on it (its ::after, map-engine fit.css). Where buttons stand
 * closer than that — the gallery's dots, the view thumbnails, the filter's chips and
 * choices, the plans' chips, floors and statuses, the card's buttons — those areas
 * overlapped, and a finger near the edge of one could press its neighbour. So each of
 * these buttons is measured against the others of its row or grid, and its touch area
 * reaches at most halfway to the nearest on each side (--rh-room-*, used in
 * red-hills.css). Where a side is free it keeps the full 44. Nothing seen changes; the
 * distances are measured, never typed.
 */
const FAMILIES = [
  '.unit-page__dot',
  '.view-picker__option',
  '.unit-filters__chip',
  '.unit-filters__item',
  '.plan-tools__chip',
  '.rh-status__item',
  '.floor-plans__floor',
  '.unit-card__action',
]
const ALL = FAMILIES.join(', ')
const SIDES = ['top', 'right', 'bottom', 'left'] as const
type Side = (typeof SIDES)[number]

/** Half the free space from `box` to the nearest of `others` on each side, or undefined where none faces it. */
function rooms(box: DOMRect, others: DOMRect[]): Record<Side, number | undefined> {
  const room: Record<Side, number | undefined> = { top: undefined, right: undefined, bottom: undefined, left: undefined }
  const keep = (side: Side, gap: number) => {
    const half = Math.max(0, gap) / 2
    if (room[side] === undefined || half < room[side]!) room[side] = half
  }
  for (const other of others) {
    const acrossRows = other.right > box.left && other.left < box.right
    const acrossColumns = other.bottom > box.top && other.top < box.bottom
    if (acrossRows && other.bottom <= box.top) keep('top', box.top - other.bottom)
    if (acrossRows && other.top >= box.bottom) keep('bottom', other.top - box.bottom)
    if (acrossColumns && other.left >= box.right) keep('right', other.left - box.right)
    if (acrossColumns && other.right <= box.left) keep('left', box.left - other.right)
  }
  return room
}

function measure() {
  if (!matchMedia('(pointer: coarse)').matches) return
  const buttons = [...document.querySelectorAll<HTMLElement>(ALL)]
  if (buttons.length === 0) return
  const plan: [HTMLElement, Record<Side, number | undefined>][] = []
  for (const family of FAMILIES) {
    const members = buttons.filter((button) => button.matches(family))
    const boxes = members.map((button) => button.getBoundingClientRect())
    members.forEach((button, at) => {
      const box = boxes[at]!
      if (box.width === 0 || box.height === 0) return
      const sameGroup = boxes.filter((_, other) => other !== at && members[other]!.parentElement === button.parentElement)
      plan.push([button, rooms(box, sameGroup)])
    })
  }
  return () => {
    for (const [button, room] of plan) {
      for (const side of SIDES) {
        const name = `--rh-room-${side}`
        const value = room[side] === undefined ? '' : `${room[side]!.toFixed(1)}px`
        if (button.style.getPropertyValue(name) !== value) {
          if (value) button.style.setProperty(name, value)
          else button.style.removeProperty(name)
        }
      }
    }
  }
}

export function startTouchRoom() {
  const now = onPage(ALL, measure, ['aria-pressed', 'class'])
  addEventListener('resize', now, { passive: true })
  /*
   * A panel or page that opens grows or slides in (the building's page grows out of its
   * card), and measured meanwhile its buttons stand closer than they will: measured
   * again once a movement ends (the watch runs it at most once a frame).
   */
  for (const ended of ['animationend', 'transitionend']) addEventListener(ended, now, { passive: true, capture: true })
}
