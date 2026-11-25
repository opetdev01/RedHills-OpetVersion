import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import './TourFloorPlan.css'

/**
 * A picked floor of the 3D tour opens that floor's plan (2026-11-25, the user:
 * "each floor open its floor plan").
 *
 * A stopgap from outside the engine: the tour draws its floors
 * (assets/tour/<type>/floors.json, measured by scripts/measure-tours.mjs) and
 * lets one be picked, but tells its project nothing of it — `TourDoor` takes no
 * callback for a floor. So this reads the picked floor where the tour marks it
 * (`.building-tour__floor.is-active`, in the order it draws them, from the
 * ground up), and puts a button in the tour that closes it and opens the
 * building's floor plans at that floor. The tour and the plans name their
 * floors with the same words (project/tour.ts takes the plans' keys), so the
 * plan's tab is found by its name. The button stands at the foot of the
 * tour's own list of floors, under the floor it opens. The first thing to remove once the engine
 * links a tour's floor to the floor plans.
 */
/**
 * Where the button stands: at the foot of the tour's list of floors, under All
 * floors; on a phone (the engine's own 40rem), where the list is a row at the
 * foot, in the tour itself, under its name (src/ui/TourFloorPlan.css).
 */
const FLOOR_LIST = '.building-tour__floors'
const TOUR = '.building-tour'
const PHONE = '(max-width: 40rem)'
const FLOOR = '.building-tour__floor'
/** How often the tour is looked at for its picked floor, and how long the plans are waited for. */
const LOOK_MS = 200
const PLANS_WAIT_MS = 4000

/** The picked floor's place from the ground up, or none. */
function pickedFloor(): number | undefined {
  const floors = [...document.querySelectorAll(FLOOR)]
  const at = floors.findIndex((floor) => floor.classList.contains('is-active'))
  return at < 0 ? undefined : at
}

/** Once the floor plans are open, press the tab named as the floor is. */
export function pickPlanFloor(name: string) {
  const started = performance.now()
  const look = () => {
    const tab = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.closest('[class*="floor-plan"]') && button.textContent?.trim() === name,
    )
    if (tab) tab.click()
    else if (performance.now() - started < PLANS_WAIT_MS) setTimeout(look, LOOK_MS / 2)
  }
  setTimeout(look, LOOK_MS / 2)
}

export function TourFloorPlan({ words, floorName, onOpen }: { words: string; floorName: (floor: number) => string; onOpen: (name: string) => void }) {
  const [floor, setFloor] = useState<number>()
  const [tour, setTour] = useState<Element | null>(null)

  useEffect(() => {
    const timer = setInterval(() => {
      setTour(document.querySelector(window.matchMedia(PHONE).matches ? TOUR : FLOOR_LIST))
      setFloor(pickedFloor())
    }, LOOK_MS)
    return () => clearInterval(timer)
  }, [])

  if (!tour || floor === undefined) return null
  const name = floorName(floor)
  return createPortal(
    <button type="button" className="tour-floor-plan" aria-label={`${words}: ${name}`} onClick={() => onOpen(name)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5h16v14H4zM4 12h7M11 5v14M15 12h5" />
      </svg>
      <span>{words}</span>
    </button>,
    tour,
  )
}
