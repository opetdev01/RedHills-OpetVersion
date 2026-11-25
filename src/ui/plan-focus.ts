/**
 * A pressed flat brought close on the floor plans (Nour, 2026-11-25).
 *
 * The engine's plan zooms with the wheel about the point under it. When a flat
 * is pressed, this sends the plan one wheel step, about the point that leaves
 * the flat in the middle of the plan, as large as FILL of it. Every size is
 * read from the flat's own outline and the plan on the screen; nothing is typed
 * but FILL and the engine's own wheel step (its `WHEEL`, per pixel scrolled).
 */
const FILL = 0.4
const WHEEL = 0.0015
/** After the press: the card shows and the plan steps aside for it first. */
const SETTLE_MS = 600

/*
 * How many times the plan takes one wheel step: once, except where the page is
 * built for development, which mounts the plan twice and leaves it listening
 * twice. Read from the first zoom, by what it did against what was asked.
 */
let times: number | undefined

/** Send the plan a wheel step that zooms it by `by` in all, about the screen point (px, py). */
function wheel(stage: HTMLElement, by: number, px: number, py: number) {
  const step = Math.log(by) / (times ?? 1)
  stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -step / WHEEL, clientX: px, clientY: py, bubbles: true, cancelable: true }))
}


/*
 * The plan settles a little off where it was asked; a second, all but no-zoom
 * step about a far point slides it the rest of the way (zooming by s about P
 * moves a point by (C − P)(s − 1), so a tiny s about a far P is a pan).
 */
function settle(flat: SVGGraphicsElement, stage: HTMLElement, asked: number, before: number) {
  const s = stage.getBoundingClientRect()
  const f = flat.getBoundingClientRect()
  if (times === undefined && f.width > before) times = Math.max(1, Math.round(Math.log(f.width / before) / Math.log(asked)))
  const ex = s.left + s.width / 2 - (f.left + f.width / 2)
  const ey = s.top + s.height / 2 - (f.top + f.height / 2)
  if (Math.hypot(ex, ey) < 6) return
  const by = 1.002
  const cx = f.left + f.width / 2
  const cy = f.top + f.height / 2
  wheel(stage, by, cx - ex / (by - 1), cy - ey / (by - 1))
}

function focus(flat: SVGGraphicsElement) {
  const stage = flat.closest('.scene-floor-plan')?.querySelector<HTMLElement>('.scene-floor-plan__stage')
  if (!stage) return
  const s = stage.getBoundingClientRect()
  const f = flat.getBoundingClientRect()
  if (!(f.width > 0 && f.height > 0 && s.width > 0)) return
  const by = Math.min((s.width * FILL) / f.width, (s.height * FILL) / f.height)
  if (by < 1.05) return
  // Zooming by `by` about P moves the flat's centre C to P + (C − P)·by; P puts it at the stage's middle M.
  const cx = f.left + f.width / 2
  const cy = f.top + f.height / 2
  const mx = s.left + s.width / 2
  const my = s.top + s.height / 2
  wheel(stage, by, (mx - by * cx) / (1 - by), (my - by * cy) / (1 - by))
  window.setTimeout(() => settle(flat, stage, by, f.width), SETTLE_MS)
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
        if (now?.getAttribute('aria-pressed') === 'true') focus(now)
      }, SETTLE_MS)
    },
    true,
  )
}
