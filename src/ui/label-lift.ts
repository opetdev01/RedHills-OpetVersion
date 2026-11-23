/**
 * A building's name stands above the building, and its status badge on its roof (Nour, 2026-11-23: "put it
 * above the building"), its line's dot on the building's top edge.
 *
 * The engine stands each name on a point inside its building. This reads,
 * straight above that point, where the building's own shape (its hotspot on
 * the map) begins, and tells the stylesheet how far up that is: `--label-lift`
 * on the name's marker (src/theme/red-hills.css). Nothing here is a size; it
 * is read from the drawn shape at every change the map makes.
 */

const LABEL = '.mapview__label[data-label="words"]'
const SHAPE = 'path.mapview__hotspot'

/** The screen height of the building's top edge straight above (x, y), or null when the point is not in the shape. */
function topAbove(shape: SVGPathElement, x: number, y: number): number | null {
  const matrix = shape.getScreenCTM()?.inverse()
  const svg = shape.ownerSVGElement
  if (!matrix || !svg) return null
  const inFill = (sy: number) => {
    const point = new DOMPoint(x, sy).matrixTransform(matrix)
    return shape.isPointInFill(point)
  }
  const top = shape.getBoundingClientRect().top
  if (y < top) return null
  // From the shape's top down to the point: the first height inside the shape is its edge.
  for (let sy = Math.floor(top); sy <= y; sy += 1) {
    if (inFill(sy)) return sy
  }
  return null
}

function measure() {
  const shapes = [...document.querySelectorAll<SVGPathElement>(SHAPE)]
  measureBadges(shapes)
  for (const label of document.querySelectorAll<HTMLElement>(LABEL)) {
    if (label.dataset['showing'] !== 'true') continue
    const name = label.querySelector('.label-words__name')?.textContent?.trim()
    const shape = shapes.find((s) => s.getAttribute('aria-label') === name)
    const at = label.getBoundingClientRect()
    /*
     * The name stands straight above its status badge (Nour, 2026-11-23: the
     * two on one line down the middle): --label-shift moves it sideways to the
     * badge's centre, and the roof's edge is read there.
     */
    const id = label.dataset['building']
    const badge = id ? document.querySelector(`.map-badge[data-badge="${CSS.escape(id)}"]`) : null
    const box = badge?.closest('foreignObject')?.ownerSVGElement?.getBoundingClientRect()
    const x = box && box.width > 0 ? box.left + box.width / 2 : at.left
    const shift = `${(x - at.left).toFixed(1)}px`
    if (label.style.getPropertyValue('--label-shift') !== shift) label.style.setProperty('--label-shift', shift)
    const edge = shape ? topAbove(shape, x, at.top) : null
    const lift = edge === null ? '0px' : `${Math.max(0, at.top - edge).toFixed(1)}px`
    if (label.style.getPropertyValue('--label-lift') !== lift) label.style.setProperty('--label-lift', lift)
  }
}

/*
 * The status badges on the roofs (Nour, 2026-11-23: "a little higher, on the
 * building's roof"). The engine centres each badge in a box inside its
 * building. This reads how far that centre is below the building's top edge,
 * straight above it, in screen pixels: `--badge-edge` on the badge's room.
 * src/ui/UnitFilters.css raises the badge to stand just under that edge.
 * The badge names its building by id; the building's name, which its shape
 * wears, is read from the building's own label.
 */
function measureBadges(shapes: SVGPathElement[]) {
  for (const room of document.querySelectorAll<HTMLElement>('.map-badge-room')) {
    const id = room.querySelector<HTMLElement>('.map-badge')?.dataset['badge']
    const box = room.closest('foreignObject')?.ownerSVGElement?.getBoundingClientRect()
    if (!id || !box || !(box.width > 0)) continue
    const name = document.querySelector(`${LABEL}[data-building="${CSS.escape(id)}"] .label-words__name`)?.textContent?.trim()
    const shape = shapes.find((s) => s.getAttribute('aria-label') === name)
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const edge = shape ? topAbove(shape, x, y) : null
    const below = edge === null ? '0px' : `${Math.max(0, y - edge).toFixed(1)}px`
    if (room.style.getPropertyValue('--badge-edge') !== below) room.style.setProperty('--badge-edge', below)
  }
}

let queued = false
const soon = () => {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    measure()
  })
}

/** Keep `--label-lift` current: on every change the map makes, and on resize. */
export function startLabelLift() {
  new MutationObserver(soon).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['style', 'data-showing', 'd'],
  })
  window.addEventListener('resize', soon)
  soon()
}
