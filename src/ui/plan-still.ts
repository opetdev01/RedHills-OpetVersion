/**
 * The floor plans on a wide screen zoom with the mouse wheel only (the user,
 * 2026-12-01: "el floor plans 3ayz yeb2a 3andy el emkanya a zoom bel scroller";
 * before, 2026-11-30, no zooming at all). The engine's plan also zooms with a
 * two-finger pinch and the + − 0 keys; those are still caught here, on the way down
 * to the plan, and go no further. Zoomed in, a drag slides the plan; at its whole
 * size it cannot be slid, so one finger and the mouse still press flats as before.
 */
const STAGE = '.scene-floor-plan__stage'
const ZOOM_KEYS = new Set(['+', '=', '-', '0'])

/*
 * A phone's plan does zoom, with a pinch (Nour, 2026-11-30: "on the masterplan and the
 * plans it does not zoom, I want it to zoom as usual (phone)"): a plan is small on a
 * phone and its rooms hard to read. A wide screen keeps its plan still.
 */
const PHONE = window.matchMedia('(max-width: 40rem)')

const onStage = (event: Event) => !PHONE.matches && (event.target as Element | null)?.closest?.(STAGE) != null

function stop(event: Event) {
  event.stopPropagation()
  if (event.cancelable) event.preventDefault()
}

export function startPlanStill() {
  // The fingers down on the plan; a second one would pinch, so it and its moves are not passed on.
  const down = new Set<number>()
  const held = new Set<number>()

  window.addEventListener('keydown', (event) => { if (onStage(event) && ZOOM_KEYS.has(event.key)) stop(event) }, true)

  window.addEventListener('pointerdown', (event) => {
    if (!onStage(event)) return
    if (down.size > 0) {
      held.add(event.pointerId)
      stop(event)
    } else down.add(event.pointerId)
  }, true)
  window.addEventListener('pointermove', (event) => { if (held.has(event.pointerId)) stop(event) }, true)
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (event) => {
      down.delete(event.pointerId)
      if (held.delete(event.pointerId)) stop(event)
    }, true)
  }
}
