/**
 * Status badges of one size (Nour, 2026-11-23: "make the buttons one size").
 *
 * The engine stretches each building's status badge over the box the artwork
 * drew for it, and those boxes differ with the perspective, so the badges did
 * too. Each badge is drawn in a small picture of its own, as wide as its box,
 * which the map scales as it zooms. This tells the stylesheet how many screen
 * pixels one pixel of that picture is (`--badge-k`, on each badge's box),
 * so src/ui/UnitFilters.css gives every badge one height on the screen
 * (`--badge-h`) at every zoom. Nothing here is a size.
 */

const BOX = '.map-badge-room'

function measure() {
  for (const room of document.querySelectorAll<HTMLElement>(BOX)) {
    const svg = room.closest('foreignObject')?.ownerSVGElement
    const box = svg?.viewBox.baseVal
    const shown = svg?.getBoundingClientRect()
    if (!svg || !box || !shown || !(box.width > 0 && box.height > 0 && shown.width > 0)) continue
    // The picture keeps its proportions inside its element: the smaller of the two scales is the one drawn.
    const k = Math.min(shown.width / box.width, shown.height / box.height).toFixed(5)
    if (room.style.getPropertyValue('--badge-k') !== k) room.style.setProperty('--badge-k', k)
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

/** Keep `--badge-k` current: on every change the map makes, and on resize. */
export function startBadgeScale() {
  new MutationObserver(soon).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['style', 'transform', 'viewBox', 'width', 'height'],
  })
  window.addEventListener('resize', soon)
  soon()
}
