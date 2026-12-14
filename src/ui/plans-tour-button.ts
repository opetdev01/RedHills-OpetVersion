import { currentLabel, onLabel } from './words.ts'
import { openTour } from './plans-floor.ts'
import { onPage } from './page-watch.ts'

/**
 * A button from the floor plans to the building's 3D tour (Nour, 2026-12-01: the trail's
 * building now goes back to the masterplan, so the tour needs its own way in from the
 * plans). A white pill with its round blue icon, as View masterplan on Location
 * (red-hills.css, .rh-plans-tour), its words the unit card's own (unit.card.tour).
 *
 * It opens the tour as the building's card does (plans-floor.ts, openTour), over the
 * plans, which stay open under it: closing the tour comes back to the same floor.
 * It used to close the plans once the tour was up, but the plans close by going one step
 * back, and the newest step was the tour's own (src/ui/back-closes.ts), so the tour closed
 * at once and the button seemed to do nothing (the client, 2026-12-14).
 * It shows only where the building has a tour (its card offers one).
 */
const PLANS = '.floor-plans'
const BUTTON = 'rh-plans-tour'
const CARD_TOUR = '.unit-card [data-way="tour"]'

/** Where the column of round buttons is, read first; the button made and put there with the other changes. */
function paint() {
  const plans = document.querySelector<HTMLElement>(PLANS)
  if (!plans) return
  const has = document.querySelector(CARD_TOUR) !== null
  const column = has ? document.querySelector('.flat-lists__bar')?.getBoundingClientRect() : undefined
  const rtl = column ? getComputedStyle(document.documentElement).direction === 'rtl' : false
  const width = document.documentElement.clientWidth
  return () => put(plans, has, column, rtl, width)
}

function put(plans: HTMLElement, has: boolean, column: DOMRect | undefined, rtl: boolean, width: number) {
  let button = plans.querySelector<HTMLButtonElement>(`:scope > .${BUTTON}`)
  if (!has) {
    button?.remove()
    return
  }
  if (!button) {
    button = document.createElement('button')
    button.type = 'button'
    button.className = BUTTON
    button.setAttribute('data-rh-own', '')
    button.innerHTML =
      '<span class="rh-plans-tour__words"></span><span class="rh-plans-tour__go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg></span>'
    button.addEventListener('click', openTour)
    plans.append(button)
  }
  // On a phone it is a round icon in the column of round buttons on the right, under Favourites.
  if (column && column.height > 0) {
    const top = `${(column.bottom + 8).toFixed(1)}px`
    const end = `${(rtl ? column.left : width - column.right).toFixed(1)}px`
    if (button.style.getPropertyValue('--rh-pt-top') !== top) button.style.setProperty('--rh-pt-top', top)
    if (button.style.getPropertyValue('--rh-pt-end') !== end) button.style.setProperty('--rh-pt-end', end)
    // As wide as the buttons in the column.
    const size = `${column.width.toFixed(1)}px`
    if (button.style.getPropertyValue('--rh-pt-size') !== size) button.style.setProperty('--rh-pt-size', size)
  }
  const words = currentLabel()?.('unit.card.tour')
  const holder = button.querySelector<HTMLElement>('.rh-plans-tour__words')
  if (words && holder && holder.textContent !== words) {
    holder.textContent = words
    button.setAttribute('aria-label', words)
    // Its words' width, for the floors to stop short of it (red-hills.css).
    plans.style.setProperty('--rh-tour-w', `${button.offsetWidth}px`)
  }
}

/** Only while the plans are open; its own button is not a change to answer. */
export function startPlansTourButton() {
  const soon = onPage(PLANS, paint)
  onLabel(soon)
  window.addEventListener('resize', soon)
}
