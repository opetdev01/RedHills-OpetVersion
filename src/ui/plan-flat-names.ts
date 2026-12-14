import { onPage } from './page-watch.ts'

const LABEL = '.floor-plans .scene-floor-plan__label'
const CODE = 'rh-label-code'

/*
 * Every flat's name (Nour, 2026-12-01: some flats showed their number
 * alone). The engine draws a label's name only where its whole box fits round the point
 * deepest in the flat, and otherwise its number alone (data-fit="dot"), drawing no name
 * at all. Such a label is given its name here, from the flat's own name on its outline
 * (as plan-layout.ts reads it), and marked data-rh-whole, so it is drawn as a whole one
 * (red-hills.css) and placed in an empty spot (plan-label-spot.ts), on a phone too (Nour,
 * 2026-12-01); where a name would run over another, the number shows alone.
 */
function wholeName(flat: HTMLElement) {
  const want = flat.dataset['fit'] === 'dot'
  let code = flat.querySelector<HTMLElement>(`:scope > .${CODE}`)
  if (!want) {
    code?.remove()
    if (flat.hasAttribute('data-rh-whole')) flat.removeAttribute('data-rh-whole')
    return
  }
  const outline = flat.closest('.floor-plans')?.querySelector(`.scene-floor-plan__flat[data-flat="${flat.dataset['flat']}"]`)
  const name = outline?.getAttribute('aria-label')?.split(',')[0]?.trim()
  if (!name) return
  if (!code) {
    code = document.createElement('span')
    code.className = `scene-floor-plan__label-code ${CODE}`
    code.setAttribute('data-rh-own', '')
    flat.querySelector('.scene-floor-plan__dot')?.after(code)
  }
  if (code.textContent !== name) code.textContent = name
  if (!flat.hasAttribute('data-rh-whole')) flat.setAttribute('data-rh-whole', '')
}

/** Nothing is measured here: the labels' marks are read and their names written. */
const paint = () => () => {
  for (const flat of document.querySelectorAll<HTMLElement>(LABEL)) wholeName(flat)
}

/** Only while a plan's labels are on the page; its own parts are not a change to answer. */
export function startPlanFlatNames() {
  onPage(LABEL, paint, ['data-fit'])
}
