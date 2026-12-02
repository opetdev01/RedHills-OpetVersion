/**
 * One card at a time on a phone (Nour, 2026-11-30: "any card that is open, and the
 * visitor decides to open another: the first closes and the second opens, so they
 * never overlap").
 *
 * Every card a phone can show is listed here with how to tell it is open and how to
 * close it — always the way the visitor would, by its own close (or the button that
 * opened it), so whatever closing it does on the page happens too. When a card opens
 * while others are open, the others are closed. A wide screen, where the cards stand
 * side by side, is left as it was.
 */

import { onPage } from './page-watch.ts'

type Card = { name: string; open: () => boolean; close: () => void }

// A press as a click (a flat on a plan is a shape, which has no click() of its own).
const press = (selector: string) => () => document.querySelector(selector)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
const shown = (selector: string) => () => document.querySelector(selector) !== null

const CARDS: Card[] = [
  // The chosen place (src/ui/place-sheet.ts).
  { name: 'place', open: shown('.rh-place-sheet:not([hidden])'), close: press('.rh-place-sheet__close') },
  /*
   * The chosen building. Not while its plans are open over it: the plans came from its
   * card, and closing them brings the card back, as on the web.
   */
  { name: 'building', open: () => !document.querySelector('.floor-plans') && shown('#root .unit-card:not([data-discovering])')(), close: press('#root .unit-card__close') },
  // The masterplan's filter.
  { name: 'filters', open: shown('#root .unit-filters__panel'), close: press('#root .unit-filters__close') },
  // The trail, unfolded (src/ui/Ladder.tsx).
  { name: 'trail', open: shown('.breadcrumb-bar[data-rh-open="true"]'), close: press('.breadcrumb-bar__toggle') },
  // Favourites or Compare.
  { name: 'lists', open: shown('.flat-lists__card'), close: press('.flat-lists__close') },
  // The languages (src/ui/language-menu.ts).
  { name: 'language', open: shown('.rh-language-menu:not([hidden])'), close: press('.rh-language-globe') },
  // The plans' filter: its own button opens and closes it (src/ui/plan-layout.ts).
  // The chosen flat on a plan: pressing the flat again lets it go, as the visitor would.
  { name: 'flat', open: shown('.floor-plans .scene-floor-plan__card'), close: press('.floor-plans .scene-floor-plan__flat[data-chosen="true"]') },
  { name: 'plan-filter', open: shown('.floor-plans[data-rh-filter="open"]'), close: press('.floor-plans .rh-plan-filter-open') },
]

const phone = window.matchMedia('(max-width: 40rem)')
let before = new Set<string>()

/** Which cards are open is read first; the closing is done with the other helpers' changes. */
function update() {
  if (!phone.matches && before.size === 0) return
  const now = new Set(phone.matches ? CARDS.filter((card) => card.open()).map((card) => card.name) : [])
  const opened = [...now].filter((name) => !before.has(name))
  before = now
  if (opened.length === 0 || now.size < 2) return
  const closing = CARDS.filter(
    (card) =>
      // The trail at the top leaves the building's or flat's sheet at the foot open: they never meet, and it names them.
      !(opened.length === 1 && opened[0] === 'trail' && (card.name === 'building' || card.name === 'flat')) &&
      now.has(card.name) &&
      !opened.includes(card.name),
  )
  for (const card of closing) before.delete(card.name)
  return () => {
    for (const card of closing) card.close()
  }
}

export function startOneCard() {
  const soon = onPage(null, update, ['hidden', 'data-rh-open', 'data-rh-filter'])
  phone.addEventListener('change', soon)
}
