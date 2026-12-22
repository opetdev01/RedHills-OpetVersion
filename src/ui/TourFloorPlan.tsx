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
 * name. The first thing to remove once the engine links a tour's floor to the
 * floor plans.
 *
 * The order matters (2026-12-22). Since the engine's tour holds an entry of its
 * own in the browser's history (its tour-history, 2026-12-20), the plans can no
 * longer open over the tour: their entry carries the tour's, so closing the tour
 * then went back over the plans too, and the visitor landed on the masterplan
 * with no plan and no building. So the tour closes first, the history is left to
 * settle (`afterTourCloses`), and only then do the plans open at that floor. A
 * cover in the tour's own colour (`coverTheSwitch`) stays over the map meanwhile,
 * so the masterplan under it never shows between the two (the user, 2026-11-29:
 * a glitch of the masterplan for under a second).
 */
const FLOOR = '.building-tour__floor'
/** How often the tour is looked at for its picked floor, and how long the plans are waited for. */
const LOOK_MS = 150
const PLANS_WAIT_MS = 4000
const PHONE = window.matchMedia('(max-width: 40rem)')
/** The tour's list of floors, and the stage the building stands on. */
const LIST_BUTTON = '.building-tour__floor-button'
const STAGE = '.building-tour__stage'
/** A tap, not a turn: a finger that moved less than this, for less than this long. */
const TAP_MOVE = 10
const TAP_MS = 500
/** How long the history must stay still after the tour has gone, and the longest to wait for it. */
const SETTLE_MS = 250
const SETTLE_MOST_MS = 2000
const COVER = 'rh-tour-switch'

/**
 * A cover over the whole screen in the tour's own colour, put up before the tour
 * closes and taken away once the plans show the floor. Returns what takes it away.
 */
export function coverTheSwitch(): () => void {
  const tour = document.querySelector('.building-tour')
  const cover = document.createElement('div')
  cover.className = COVER
  cover.setAttribute('data-rh-own', '')
  if (tour) cover.style.setProperty('--rh-switch-paint', getComputedStyle(tour).backgroundColor)
  document.body.append(cover)
  return () => cover.remove()
}

/**
 * `then`, once the tour has left the page and the browser's history has stopped
 * moving: the engine takes the tour's entry away, and the panels under it may
 * take theirs (src/ui/back-closes.ts), each a step back of its own.
 */
export function afterTourCloses(then: () => void) {
  const started = performance.now()
  let timer = 0
  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    window.clearTimeout(timer)
    window.removeEventListener('popstate', still)
    then()
  }
  function still() {
    window.clearTimeout(timer)
    const left = SETTLE_MOST_MS - (performance.now() - started)
    timer = window.setTimeout(finish, Math.max(0, Math.min(SETTLE_MS, left)))
  }
  const look = () => {
    if (document.querySelector('.building-tour') && performance.now() - started < SETTLE_MOST_MS) {
      window.setTimeout(look, LOOK_MS / 4)
      return
    }
    window.addEventListener('popstate', still)
    still()
  }
  look()
}

/** Whether a point on the screen is on the building: inside one of its floors' shapes as the tour draws them. */
function onBuilding(x: number, y: number) {
  for (const shape of document.querySelectorAll<SVGGeometryElement>(`${FLOOR} path`)) {
    const matrix = shape.getScreenCTM()
    const svg = shape.ownerSVGElement
    if (!matrix || !svg) continue
    const point = new DOMPoint(x, y).matrixTransform(matrix.inverse())
    const at = svg.createSVGPoint()
    at.x = point.x
    at.y = point.y
    if (shape.isPointInFill(at)) return true
  }
  return false
}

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
    /*
     * On a phone there is no pointer to light a floor before pressing it (Nour,
     * 2026-11-30): a floor pressed in the tour's list only lights on the building,
     * so the visitor sees which it is, and a tap on the building then opens its plan.
     * A floor pressed on the building itself opens at once, as on the web.
     */
    let fromList = false
    const go = (floor: number) => {
      if (done) return
      done = true
      clearInterval(timer)
      open.current(name.current(floor))
    }
    // While a tap on the building with a floor lit is being read, its own pick waits for it.
    let tapping = false
    const timer = setInterval(() => {
      const floor = pickedFloor()
      if (floor !== undefined && floor !== last && !tapping) {
        if (fromList && PHONE.matches) fromList = false
        else go(floor)
      }
      if (floor !== last) fromList = false
      last = floor
    }, LOOK_MS)

    const listPress = (event: PointerEvent) => {
      if ((event.target as Element | null)?.closest?.(LIST_BUTTON)) fromList = true
    }
    // A tap on the building (not a turn of it) while a floor is lit from the list.
    let down: { x: number; y: number; t: number; floor: number | undefined } | undefined
    const stageDown = (event: PointerEvent) => {
      const onStage = (event.target as Element | null)?.closest?.(STAGE) && !(event.target as Element).closest('button')
      down = PHONE.matches && onStage ? { x: event.clientX, y: event.clientY, t: event.timeStamp, floor: pickedFloor() } : undefined
      tapping = down?.floor !== undefined
    }
    const stageUp = (event: PointerEvent) => {
      const start = down
      down = undefined
      if (!start || start.floor === undefined) return
      const still = Math.hypot(event.clientX - start.x, event.clientY - start.y) < TAP_MOVE && event.timeStamp - start.t < TAP_MS
      if (!still) {
        tapping = false
        return
      }
      /*
       * On the building (on any of its floors, whichever the finger landed on) the
       * lit floor opens, the one the visitor chose and sees named; off it, on the
       * empty stage, nothing opens.
       */
      const onIt = onBuilding(start.x, start.y)
      setTimeout(() => {
        if (onIt) go(start.floor!)
        else last = pickedFloor()
        tapping = false
      }, LOOK_MS * 2)
    }
    document.addEventListener('pointerdown', listPress, true)
    document.addEventListener('pointerdown', stageDown, true)
    document.addEventListener('pointerup', stageUp, true)
    const cancel = () => {
      down = undefined
      tapping = false
    }
    document.addEventListener('pointercancel', cancel, true)
    return () => {
      document.removeEventListener('pointercancel', cancel, true)
      clearInterval(timer)
      document.removeEventListener('pointerdown', listPress, true)
      document.removeEventListener('pointerdown', stageDown, true)
      document.removeEventListener('pointerup', stageUp, true)
    }
  }, [])

  return null
}
