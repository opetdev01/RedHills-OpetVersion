/**
 * A pressed flat brought close on the floor plans (Nour, 2026-11-25).
 *
 * The engine's plan zooms with the wheel about the point under it. When a flat
 * is pressed, this sends the plan one wheel step, about the point that leaves
 * the flat in the middle of the plan in sight, as large as FILL of it: one move,
 * zoom and slide together (2026-11-26: it went in stages). Every size is read
 * from the flat's own outline and the plan on the screen; nothing is typed but
 * FILL and the engine's own wheel step (its `WHEEL`, per pixel scrolled).
 */
/** How much of the plan the pressed flat comes to fill: 0.4 left most flats as they were (Nour, 2026-11-26: "zoom in on it"). */
const FILL = 0.7
const WHEEL = 0.0015
/** After the press: the card shows and the plan steps aside for it first. */
const SETTLE_MS = 600
/** How long the plan takes to show a wheel step, before it is measured. */
const SHOWN_MS = 450
/** The probe's zoom: small enough not to be seen. */
const PROBE = 1.02

/*
 * How many times the plan takes one wheel step: once, except where the page is
 * built for development, which mounts the plan twice and leaves it listening
 * twice. Learnt once, before the first flat is brought close, from a zoom too
 * small to see, so the first press goes straight where it should, not past it.
 */
let times: number | undefined

/** Send the plan a wheel step that zooms it by `by` in all, about the screen point (px, py). */
function wheel(stage: HTMLElement, by: number, px: number, py: number) {
  const step = Math.log(by) / (times ?? 1)
  stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -step / WHEEL, clientX: px, clientY: py, bubbles: true, cancelable: true }))
}

const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms))

/*
 * The part of the plan in sight (Nour, 2026-11-26): on a phone the flat's card lies
 * over the plan's lower part, so a flat brought to the plan's middle went under it.
 * Where the card overlaps the plan, the plan in sight ends at the card's top; on a
 * wide screen the card stands beside the plan and the whole plan is in sight.
 */
function seen(stage: HTMLElement): { left: number; top: number; width: number; height: number } {
  const s = stage.getBoundingClientRect()
  const card = stage.closest('.floor-plans')?.querySelector('.scene-floor-plan__card')?.getBoundingClientRect()
  const over = card && card.left < s.right && card.right > s.left && card.top > s.top && card.top < s.bottom
  return over ? { left: s.left, top: s.top, width: s.width, height: card.top - s.top } : s
}

/** Learn how many times the plan takes one wheel step, from a zoom too small to see. */
async function probe(stage: HTMLElement, flat: SVGGraphicsElement) {
  const before = flat.getBoundingClientRect().width
  const s = stage.getBoundingClientRect()
  wheel(stage, PROBE, s.left + s.width / 2, s.top + s.height / 2)
  await wait(SHOWN_MS)
  const after = flat.getBoundingClientRect().width
  if (before > 0 && after > before) times = Math.max(1, Math.round(Math.log(after / before) / Math.log(PROBE)))
}

async function focus(flat: SVGGraphicsElement) {
  const stage = flat.closest('.scene-floor-plan')?.querySelector<HTMLElement>('.scene-floor-plan__stage')
  if (!stage) return
  if (times === undefined) await probe(stage, flat)
  const s = seen(stage)
  const f = flat.getBoundingClientRect()
  if (!(f.width > 0 && f.height > 0 && s.width > 0)) return
  const cx = f.left + f.width / 2
  const cy = f.top + f.height / 2
  const mx = s.left + s.width / 2
  const my = s.top + s.height / 2
  const by = Math.min((s.width * FILL) / f.width, (s.height * FILL) / f.height)
  if (Math.abs(by - 1) >= 0.05) {
    // Zooming by `by` about P moves the flat's centre C to P + (C − P)·by; P puts it at the middle in sight M.
    wheel(stage, by, (mx - by * cx) / (1 - by), (my - by * cy) / (1 - by))
    return
  }
  /*
   * Already the size asked (a flat pressed on a plan already brought close): only
   * slide it to the middle, with an all but no-zoom step about a far point (zooming
   * by s about P moves a point by (C − P)(s − 1), so a tiny s about a far P is a pan).
   */
  const ex = mx - cx
  const ey = my - cy
  if (Math.hypot(ex, ey) < 6) return
  const tiny = 1.002
  wheel(stage, tiny, cx - ex / (tiny - 1), cy - ey / (tiny - 1))
}

export function startPlanFocus() {
  document.addEventListener(
    'click',
    (event) => {
      const flat = (event.target as Element | null)?.closest<SVGGraphicsElement>('.floor-plans .scene-floor-plan__flat')
      if (!flat) return
      const number = flat.dataset['flat']
      window.setTimeout(() => {
        const now = document.querySelector<SVGGraphicsElement>(`.floor-plans .scene-floor-plan__flat[data-flat="${number}"]`)
        if (now?.getAttribute('aria-pressed') === 'true') void focus(now)
      }, SETTLE_MS)
    },
    true,
  )
}
