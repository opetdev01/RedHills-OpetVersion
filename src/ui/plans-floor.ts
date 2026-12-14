import { useSyncExternalStore } from 'react'
import { onPage } from './page-watch.ts'

/**
 * The floor shown on the floor plans or in the 3D tour, for the top bar's trail
 * (Nour, 2026-11-26: "Red Hills – Location – Masterplan – Building x –
 * first/second… floor"; the tour too, the same day).
 *
 * The engine draws both screens over the map and does not tell the bar which
 * floor is shown, so this reads it from the screen: the pressed button of the
 * screen's floors list, in the visitor's language as the engine wrote it
 * ("All floors" in the tour until one is picked). Undefined while neither is
 * open, or for a building of one floor (no floors list).
 */

const SCREENS = {
  plans: { open: '.floor-plans', floor: '.floor-plans .floor-plans__floor[aria-pressed="true"]', close: '.floor-plans .floor-plans__close' },
  tour: { open: '.building-tour', floor: '.building-tour .building-tour__floor-button[aria-pressed="true"]', close: '.building-tour .building-tour__back' },
} as const

/** Which screen is open over the map, and the floor it shows. */
export type PlansState = { open: keyof typeof SCREENS | undefined; floor: string | undefined }

let state: PlansState = { open: undefined, floor: undefined }

function read(): PlansState {
  // The tour opens over everything, the plans too (the tour can open a floor's plan), so it is asked first.
  const open = (['tour', 'plans'] as const).find((screen) => document.querySelector(SCREENS[screen].open) !== null)
  const floor = open ? document.querySelector(SCREENS[open].floor)?.textContent?.trim() || undefined : undefined
  if (open !== state.open || floor !== state.floor) state = { open, floor }
  return state
}

const listeners = new Set<() => void>()
let watching = false

/** One watch for every listener, on the page's shared one (src/ui/page-watch.ts). */
function subscribe(changed: () => void) {
  listeners.add(changed)
  if (!watching) {
    watching = true
    onPage(null, () => (listeners.size > 0 ? () => listeners.forEach((listener) => listener()) : undefined), ['aria-pressed'])
  }
  return () => {
    listeners.delete(changed)
  }
}

export function usePlansFloor(): PlansState {
  return useSyncExternalStore(subscribe, read)
}

const closerOf = (screen: keyof typeof SCREENS) => document.querySelector<HTMLButtonElement>(SCREENS[screen].close)
/** How long the tour's step back is waited for before the plans under it are closed anyway. */
const BACK_MS = 500

/**
 * Close the tour and the floor plans, as their own close buttons do, then call `then`.
 * Each closes by going a step back, so with the tour open over the plans the plans wait
 * until the tour's step is taken: pressed together, both took the tour's.
 */
export function closePlans(then: () => void = () => {}) {
  const tour = closerOf('tour')
  const plans = closerOf('plans')
  tour?.click()
  if (!tour || !plans) {
    plans?.click()
    then()
    return
  }
  let done = false
  const next = () => {
    if (done) return
    done = true
    window.removeEventListener('popstate', next)
    closerOf('plans')?.click()
    then()
  }
  window.addEventListener('popstate', next)
  window.setTimeout(next, BACK_MS)
}

/** Open the chosen building's 3D tour, as its card's Virtual tour button does. */
export function openTour() {
  document.querySelector<HTMLButtonElement>('.unit-card [data-way="tour"]')?.click()
}

/** Let the chosen building go, as its card's close button does. */
export function closeBuilding() {
  document.querySelector<HTMLButtonElement>('.unit-card .unit-card__close')?.click()
}
