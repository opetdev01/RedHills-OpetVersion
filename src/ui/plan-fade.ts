/**
 * Only the filter's flats show on the plan (Nour, 2026-12-01), the stairs and corridors
 * fading with the flats left out: "make the stairs and corridors faded too".
 *
 * While the plans' filter leaves any flat out — by type or area (the engine marks it
 * data-away) or by availability (data-rh-status on .floor-plans) — one white veil is laid
 * over the whole plan, inside the flats' own drawing (svg.scene-floor-plan__outlines,
 * which lies exactly over the plan's picture), with a hole over each flat that stays: the
 * flats the filter chose, and a chosen flat. Its size is the drawing's own viewBox.
 * Its colour is in red-hills.css (.rh-plan-veil).
 */
const OUTLINES = '.floor-plans svg.scene-floor-plan__outlines'
const FLAT = '.scene-floor-plan__flat'
const VEIL = 'rh-plan-veil'
const KEPT = 'data-rh-kept'
const SVG_NS = 'http://www.w3.org/2000/svg'

function stays(flat: Element, status: string | null) {
  if (flat.getAttribute('data-chosen') === 'true') return true
  if (flat.getAttribute('data-away') === 'true') return false
  return !status || flat.getAttribute('data-status') === status
}

function paint() {
  const status = document.querySelector('.floor-plans')?.getAttribute('data-rh-status') ?? null
  for (const svg of document.querySelectorAll<SVGSVGElement>(OUTLINES)) {
    const flats = [...svg.querySelectorAll(FLAT)]
    const kept = flats.filter((flat) => stays(flat, status))
    let veil = svg.querySelector<SVGPathElement>(`.${VEIL}`)
    const filtering = kept.length < flats.length
    // The flats the filter keeps, outlined while it is on (data-rh-kept, red-hills.css).
    for (const flat of flats) {
      const mark = filtering && kept.includes(flat)
      if (flat.hasAttribute(KEPT) !== mark) flat.toggleAttribute(KEPT, mark)
    }
    if (!filtering) {
      veil?.remove()
      continue
    }
    const box = svg.viewBox.baseVal
    const d = `M${box.x},${box.y}h${box.width}v${box.height}h${-box.width}Z ${kept.map((flat) => flat.getAttribute('d') ?? '').join(' ')}`
    if (!veil) {
      veil = document.createElementNS(SVG_NS, 'path')
      veil.setAttribute('class', VEIL)
      veil.setAttribute('aria-hidden', 'true')
    }
    // Under the flats, so the kept ones still take a press.
    if (svg.firstChild !== veil) svg.prepend(veil)
    if (veil.getAttribute('d') !== d) veil.setAttribute('d', d)
  }
}

let queued = false
function soon() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    paint()
  })
}

export function startPlanFade() {
  new MutationObserver((records) => {
    // Its own veil coming and going is not a change to answer.
    if (records.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n instanceof Element && n.classList.contains(VEIL)) && r.type === 'childList')) return
    soon()
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-away', 'data-chosen', 'data-rh-status', 'data-status'],
  })
  soon()
}
