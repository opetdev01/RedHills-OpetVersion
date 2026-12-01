import { currentLabel, onLabel } from './words.ts'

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
    flat.querySelector('.scene-floor-plan__dot')?.after(code)
  }
  if (code.textContent !== name) code.textContent = name
  if (!flat.hasAttribute('data-rh-whole')) flat.setAttribute('data-rh-whole', '')
}

function paint() {
  const label = currentLabel()
  if (!label) return
  for (const flat of document.querySelectorAll<HTMLElement>(LABEL)) {
    wholeName(flat)
    if (!flat.dataset['status']) continue
    const status = flat.dataset['status'] ?? ''
    const word = label(`unit.status.${status}`)
    let part = flat.querySelector<HTMLElement>(`:scope > .${PART}`)
    if (!part) {
      part = document.createElement('span')
      part.className = PART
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

let queued = false
function soon() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    paint()
  })
}

export function startPlanStatusWord() {
  new MutationObserver((records) => {
    if (records.every((r) => r.target instanceof Element && r.target.closest(`.${PART}, .${CODE}`))) return
    soon()
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-status', 'data-fit'] })
  onLabel(soon)
  soon()
}
