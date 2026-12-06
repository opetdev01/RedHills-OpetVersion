import { currentLabel, onLabel } from './words.ts'
import { onPage } from './page-watch.ts'
import { onSalesChange, statusOfCode } from './sales-now.ts'

/**
 * A flat's status over its name on the plans, while the pointer is on it (Nour,
 * 2026-12-01, B): a small white chip over the name, a dot in the status's colour and
 * the status's word (Available, Reserved, Sold, Blocked), from the catalogue
 * (unit.status.*) in the visitor's language. The engine marks the flat under the pointer
 * on its label (data-lit) and its status (data-status); each label is given its status
 * here once, and red-hills.css shows it only on the label lit and drawn whole.
 */
const LABEL = '.floor-plans .scene-floor-plan__label'
const PART = 'rh-label-status'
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

/** Nothing is measured here: the labels' marks are read and their words written. */
function paint() {
  if (!currentLabel()) return
  return draw
}

/*
 * Each flat's status as shown, on its outline and its label as data-rh-st: the engine's
 * (data-status), but Blocked where the sales sheet says so (the user, 2026-12-06), which
 * the engine's sales data calls Reserved (src/ui/sales-now.ts). The plans' status filter
 * (red-hills.css) and the chip read it.
 */
const OUTLINE = '.floor-plans .scene-floor-plan__flat'
const SALE = '.floor-plans .scene-floor-plan__card .scene-floor-plan__sale'
const BLOCKED = 'rh-sale-blocked'
const codeOf = (outline: Element | null | undefined) => outline?.getAttribute('aria-label')?.split(',')[0]?.trim()
const shownStatus = (engine: string | undefined, code: string | undefined) =>
  engine === 'reserved' && code && statusOfCode(code) === 'blocked' ? 'blocked' : engine

function draw() {
  for (const outline of document.querySelectorAll<HTMLElement>(OUTLINE)) {
    const st = shownStatus(outline.dataset['status'], codeOf(outline))
    if (st === undefined) outline.removeAttribute('data-rh-st')
    else if (outline.dataset['rhSt'] !== st) outline.dataset['rhSt'] = st
  }
  const label = currentLabel()
  if (!label) return
  /*
   * The flat's card says Blocked too. The engine's own words and mark are left as they
   * are, set aside by the stylesheet, and this project's drawn beside them: words
   * written into the engine's would be lost the next time it draws them.
   */
  for (const sale of document.querySelectorAll<HTMLElement>(SALE)) {
    const code = sale.closest('.scene-floor-plan__card')?.querySelector('.scene-floor-plan__code')?.textContent?.trim()
    const engine = sale.querySelector('.scene-floor-plan__status')?.textContent?.trim()
    const blocked = code !== undefined && engine === label('unit.status.reserved') && statusOfCode(code) === 'blocked'
    let own = sale.querySelector<HTMLElement>(`:scope > .${BLOCKED}`)
    if (!blocked) {
      if (sale.hasAttribute('data-rh-blocked')) sale.removeAttribute('data-rh-blocked')
      continue
    }
    if (!own) {
      own = document.createElement('span')
      own.className = BLOCKED
      own.setAttribute('data-rh-own', '')
      // The engine's own classes too, so they are drawn as its are.
      own.innerHTML = `<span class="scene-floor-plan__mark ${BLOCKED}__mark" aria-hidden="true"></span><span class="scene-floor-plan__status ${BLOCKED}__word"></span>`
      sale.append(own)
    }
    const words = own.lastElementChild as HTMLElement
    const word = label('unit.status.blocked')
    if (words.textContent !== word) words.textContent = word
    if (!sale.hasAttribute('data-rh-blocked')) sale.setAttribute('data-rh-blocked', '')
  }
  for (const flat of document.querySelectorAll<HTMLElement>(LABEL)) {
    wholeName(flat)
    if (!flat.dataset['status']) continue
    const outline = flat.closest('.floor-plans')?.querySelector(`.scene-floor-plan__flat[data-flat="${flat.dataset['flat']}"]`)
    const status = shownStatus(flat.dataset['status'], codeOf(outline)) ?? ''
    if (flat.dataset['rhSt'] !== status) flat.dataset['rhSt'] = status
    const word = label(`unit.status.${status}`)
    let part = flat.querySelector<HTMLElement>(`:scope > .${PART}`)
    if (!part) {
      part = document.createElement('span')
      part.className = PART
      part.setAttribute('data-rh-own', '')
      part.innerHTML = '<span class="rh-label-status__dot"></span><span class="rh-label-status__word"></span>'
      flat.append(part)
    }
    // A heart, where the flat is a favourite, stays last.
    if (part.nextSibling) flat.append(part)
    const words = part.lastElementChild as HTMLElement
    if (words.textContent !== word) words.textContent = word
    if (part.dataset['status'] !== status) part.dataset['status'] = status
  }
}

/** Only while a plan's labels are on the page; its own parts are not a change to answer. */
export function startPlanStatusWord() {
  const soon = onPage(LABEL, paint, ['data-status', 'data-fit'])
  onLabel(soon)
  // The Blocked flats arrive on their own (api/blocked.ts), and change with the sheet.
  onSalesChange(soon)
}
