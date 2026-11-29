import { useEffect, useRef } from 'react'

/**
 * A floor clicked in the 3D tour opens that floor's plan at once (2026-11-26,
 * the user: "when I click any floor, open its floor plan straight away").
 * Before, a picked floor only showed a button that opened the plan.
 *
 * A stopgap from outside the engine: the tour draws its floors
 * (assets/tour/<type>/floors.json), lights one under the pointer and lets one
 * be picked, but tells its project nothing of it — `TourDoor` takes no
 * callback for a floor. So this watches the picked floor where the tour marks
 * it (`.building-tour__floor.is-active`, in the order it draws them, from the
 * ground up), and the moment a floor is picked — in the model or in the tour's
 * list — closes the tour and opens the building's floor plans at that floor.
 * The tour and the plans name their floors with the same words
 * (project/tour.ts takes the plans' keys), so the plan's tab is found by its
 * name. The tour stays up until the plans are open at that floor, and only
 * then closes, so the masterplan under it never shows between the two (the
 * user, 2026-11-29: a glitch of the masterplan for under a second). The first
 * thing to remove once the engine links a tour's floor to the floor plans.
 */
const FLOOR = '.building-tour__floor'
/** How often the tour is looked at for its picked floor, and how long the plans are waited for. */
const LOOK_MS = 150
const PLANS_WAIT_MS = 4000

/** The picked floor's place from the ground up, or none. */
function pickedFloor(): number | undefined {
  const floors = [...document.querySelectorAll(FLOOR)]
  const at = floors.findIndex((floor) => floor.classList.contains('is-active'))
  return at < 0 ? undefined : at
}

/**
 * Once the floor plans are open, press the tab named as the floor is, then
 * call `then` (also if the plans never come, after PLANS_WAIT_MS).
 */
export function pickPlanFloor(name: string, then?: () => void) {
  const started = performance.now()
  const look = () => {
    const tab = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.closest('[class*="floor-plan"]') && button.textContent?.trim() === name,
    )
    if (tab) {
      tab.click()
      // One frame for the plan to draw its floor before what covers it goes.
      requestAnimationFrame(() => requestAnimationFrame(() => then?.()))
    } else if (performance.now() - started < PLANS_WAIT_MS) setTimeout(look, LOOK_MS / 4)
    else then?.()
  }
  look()
}

export function TourFloorPlan({ floorName, onOpen }: { floorName: (floor: number) => string; onOpen: (name: string) => void }) {
  const open = useRef(onOpen)
  const name = useRef(floorName)
  open.current = onOpen
  name.current = floorName

  useEffect(() => {
    // A floor already lit when the tour opens is not a click: only a change opens the plan.
    let last = pickedFloor()
    let done = false
    const timer = setInterval(() => {
      const floor = pickedFloor()
      if (floor !== undefined && floor !== last && !done) {
        done = true
        clearInterval(timer)
        open.current(name.current(floor))
      }
      last = floor
    }, LOOK_MS)
    return () => clearInterval(timer)
  }, [])

  return null
}
