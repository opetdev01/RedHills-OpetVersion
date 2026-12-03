import { currentLabel } from './words.ts'
import { onPage } from './page-watch.ts'

/**
 * The big sheets on a phone move up and down under the finger (Nour, 2026-11-30:
 * "any sheet that is a bit big rises and falls, so the visitor controls it and it
 * never covers the screen").
 *
 * Each sheet gets a grip along its top. Dragging the grip moves the sheet; let go,
 * it settles open or lowered, whichever it is nearer (or the way it was flung).
 * Lowered, only its top stays in view — its name, and the grip to raise it again —
 * so the map or the plan above has the screen. A tap on the grip does the same as a
 * drag. The sheets: the chosen building's card, the chosen flat's card, and the two
 * filters (the masterplan's and the plans'). The small sheet of a chosen place stays
 * as it is.
 *
 * A wide screen never sees a grip (red-hills.css) and nothing here moves there. While
 * the flat's sheet is lowered, `--rh-drop` on the plans says by how much, so the plan,
 * the floors and the flat's two buttons follow it down (red-hills.css).
 */

const SHEETS = [
  '#root .unit-card:not([data-discovering])',
  '#root .unit-filters__panel',
  '.floor-plans .scene-floor-plan__card',
  '.floor-plans[data-rh-filter="open"] .plan-tools',
]
/** How much of a lowered sheet stays in view: its grip and its first line. */
const PEEK = 96
/** A flick at least this fast (px per ms) settles the sheet the way it went. */
const FLING = 0.5
const CLOSE_KEY = 'unit.card.close'
const MORE_KEY = 'unit.card.more'
const LESS_KEY = 'unit.card.less'

const phone = window.matchMedia('(max-width: 40rem)')

/** Where a sheet rests: open, part-way (the building's card only), or lowered to its first line. */
type Stop = 'open' | 'part' | 'low'
type State = { drop: number; stop: Stop; grip: HTMLElement; close?: HTMLElement }

/*
 * Clear filters on the plans' filter (Nour, 2026-11-30), as the masterplan filter has:
 * every kind let go, the area back to the whole span, the availability let go. Each
 * is done as the visitor would do it, one at a time, a frame apart, so the plan hears
 * each change in turn. It shows only while something is chosen.
 */
const CLEAR_KEY = 'unit.filters.clear-all'
const frame = () => new Promise((done) => requestAnimationFrame(done))

function planChoices() {
  const plans = document.querySelector<HTMLElement>('.floor-plans')
  const kinds = plans ? [...plans.querySelectorAll<HTMLElement>('.plan-tools__chip[aria-pressed="true"]')] : []
  const ranges = plans ? [...plans.querySelectorAll<HTMLInputElement>('.plan-tools__size input[type=range]')] : []
  const [low, high] = ranges
  const narrowed = low !== undefined && high !== undefined && (Number(low.value) > Number(low.min) || Number(high.value) < Number(high.max))
  const status = plans?.querySelector<HTMLElement>('.rh-status__item[aria-pressed="true"]') ?? null
  return { kinds, low, high, narrowed, status }
}

function setRange(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function clearPlanFilter() {
  for (let guard = 0; guard < 12; guard += 1) {
    const { kinds, low, high, narrowed, status } = planChoices()
    if (kinds[0]) kinds[0].click()
    else if (narrowed && low && Number(low.value) > Number(low.min)) setRange(low, low.min)
    else if (narrowed && high) setRange(high, high.max)
    else if (status) status.click()
    else break
    await frame()
  }
  refreshClear()
}

/*
 * The button itself, on the plans' filter card on a phone and on the web alike (Nour,
 * 2026-11-30: "Clear filters on the web too"). Put back if the page redraws it away.
 */
function ensureClear() {
  const tools = document.querySelector<HTMLElement>('.floor-plans .plan-tools')
  if (!tools || tools.querySelector(':scope > .rh-sheet-clear')) return
  document.querySelector('.rh-sheet-clear')?.remove()
  const clear = document.createElement('div')
  clear.className = 'rh-sheet-clear'
  clear.setAttribute('role', 'button')
  clear.tabIndex = 0
  clear.hidden = true
  clear.addEventListener('click', () => void clearPlanFilter())
  clear.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      void clearPlanFilter()
    }
  })
  tools.append(clear)
}

function refreshClear() {
  const clear = document.querySelector<HTMLElement>('.rh-sheet-clear')
  if (!clear) return
  const { kinds, narrowed, status } = planChoices()
  const hide = kinds.length === 0 && !narrowed && status === null
  if (clear.hidden !== hide) clear.hidden = hide
  const words = currentLabel()?.(CLEAR_KEY) ?? ''
  if (clear.textContent !== words) clear.textContent = words
}
const states = new WeakMap<HTMLElement, State>()
const known = new Set<HTMLElement>()

function lowest(sheet: HTMLElement) {
  return Math.max(0, sheet.offsetHeight - PEEK)
}

/*
 * The building's card opens part-way (Nour, 2026-12-03: "the card covers the whole screen;
 * by default show part of it, the rest when swiped up"): its picture and its name in view,
 * the rest below the screen until the visitor swipes it up. Other sheets have no such stop.
 */
const PART_ROOM = 16
function part(sheet: HTMLElement): number | undefined {
  if (!sheet.classList.contains('unit-card')) return undefined
  const name = sheet.querySelector<HTMLElement>('.unit-card__title')
  if (!name) return undefined
  const shown = name.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top + PART_ROOM
  const drop = sheet.offsetHeight - shown
  return drop > PEEK / 2 ? Math.min(drop, lowest(sheet)) : undefined
}

function dropOf(sheet: HTMLElement, stop: Stop) {
  if (stop === 'low') return lowest(sheet)
  if (stop === 'part') return part(sheet) ?? 0
  return 0
}

/** The sheet's stops, top to bottom, as drops. */
function stops(sheet: HTMLElement): [Stop, number][] {
  const middle = part(sheet)
  return [['open', 0], ...(middle !== undefined ? [['part', middle] as [Stop, number]] : []), ['low', lowest(sheet)]]
}

function rest(sheet: HTMLElement, stop: Stop, animate: boolean) {
  const state = states.get(sheet)
  if (state) state.stop = stop
  show(sheet, dropOf(sheet, stop), animate)
}

function show(sheet: HTMLElement, drop: number, animate: boolean) {
  const state = states.get(sheet)
  if (!state) return
  state.drop = drop
  sheet.style.transition = animate ? 'translate 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none'
  // No translate at all when open: a moved box would hold any fixed parts inside it.
  sheet.style.translate = drop > 0 ? `0 ${Math.round(drop)}px` : ''
  const lowered = drop > 0
  sheet.toggleAttribute('data-rh-lowered', lowered)
  state.grip.setAttribute('aria-expanded', String(!lowered))
  const words = currentLabel()?.(lowered ? MORE_KEY : LESS_KEY) ?? ''
  if (state.grip.getAttribute('aria-label') !== words) state.grip.setAttribute('aria-label', words)
  const plans = sheet.closest<HTMLElement>('.floor-plans')
  if (plans && sheet.classList.contains('scene-floor-plan__card')) {
    // The floors and the flat's buttons follow the finger; the plan itself is refitted once the sheet settles.
    plans.style.setProperty('--rh-drop', `${Math.round(drop)}px`)
    if (animate || drop === 0) plans.style.setProperty('--rh-drop-settled', `${Math.round(drop)}px`)
  }
  // The plans' filter: the plan stands above it, and takes the room back as it is lowered.
  if (plans && sheet.classList.contains('plan-tools') && (animate || drop === 0)) plans.style.setProperty('--rh-tools-drop', `${Math.round(drop)}px`)
}

function attach(sheet: HTMLElement) {
  /*
   * Not a <button>: the plans' toolbar styles every button directly inside it as one of
   * its round icons. A pressable element all the same, for a finger and for a key.
   */
  const grip = document.createElement('div')
  grip.className = 'rh-grip'
  grip.setAttribute('role', 'button')
  grip.tabIndex = 0
  grip.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    grip.click()
  })
  const state: State = { drop: 0, stop: 'open', grip }
  states.set(sheet, state)
  known.add(sheet)

  let startY = 0
  let startDrop = 0
  let lastY = 0
  let lastT = 0
  let speed = 0
  let moved = false
  let pointer: number | undefined

  grip.addEventListener('pointerdown', (event) => {
    pointer = event.pointerId
    grip.setPointerCapture(event.pointerId)
    startY = lastY = event.clientY
    lastT = event.timeStamp
    startDrop = state.drop
    speed = 0
    moved = false
  })
  grip.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer) return
    const dy = event.clientY - startY
    if (!moved && Math.abs(dy) < 5) return
    moved = true
    const dt = Math.max(1, event.timeStamp - lastT)
    speed = (event.clientY - lastY) / dt
    lastY = event.clientY
    lastT = event.timeStamp
    show(sheet, Math.min(lowest(sheet), Math.max(0, startDrop + dy)), false)
  })
  const release = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    pointer = undefined
    if (!moved) return
    // A flick goes on to the next stop its way; else the nearest stop.
    const all = stops(sheet)
    let pick: [Stop, number] | undefined
    if (Math.abs(speed) > FLING) pick = speed > 0 ? all.find(([, drop]) => drop > state.drop + 1) ?? all.at(-1) : [...all].reverse().find(([, drop]) => drop < state.drop - 1) ?? all[0]
    pick ??= all.reduce((best, stop) => (Math.abs(stop[1] - state.drop) < Math.abs(best[1] - state.drop) ? stop : best))
    rest(sheet, pick![0], true)
  }
  grip.addEventListener('pointerup', release)
  grip.addEventListener('pointercancel', release)
  // A tap (or a key) on the grip: lower it, or raise it again.
  grip.addEventListener('click', () => {
    if (moved) {
      moved = false
      return
    }
    // Open: down to part-way (or lowered where there is none); anywhere else: open.
    rest(sheet, state.stop === 'open' ? (part(sheet) !== undefined ? 'part' : 'low') : 'open', true)
  })

  sheet.append(grip)
  // The plans' filter has no close of its own (its button at the top opens and closes it): one like the masterplan filter's.
  if (sheet.classList.contains('plan-tools')) {
    const close = document.createElement('div')
    close.className = 'rh-sheet-close'
    close.setAttribute('role', 'button')
    close.tabIndex = 0
    close.setAttribute('aria-label', currentLabel()?.(CLOSE_KEY) ?? '')
    close.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>'
    const shut = () => document.querySelector<HTMLElement>('.floor-plans .rh-plan-filter-open')?.click()
    close.addEventListener('click', shut)
    close.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        shut()
      }
    })
    sheet.append(close)
    state.close = close
  }
  // The building's card opens part-way; the others open whole.
  rest(sheet, part(sheet) !== undefined ? 'part' : 'open', false)
}

function detach(sheet: HTMLElement) {
  const state = states.get(sheet)
  state?.grip.remove()
  state?.close?.remove()
  sheet.style.translate = ''
  sheet.style.transition = ''
  sheet.removeAttribute('data-rh-lowered')
  if (sheet.classList.contains('plan-tools')) document.querySelector<HTMLElement>('.floor-plans')?.style.removeProperty('--rh-tools-drop')
  // Only the flat's sheet moves the plan: another sheet leaving must not reset it.
  if (sheet.classList.contains('scene-floor-plan__card')) {
    const plans = sheet.closest<HTMLElement>('.floor-plans')
    plans?.style.removeProperty('--rh-drop')
    plans?.style.removeProperty('--rh-drop-settled')
  }
  states.delete(sheet)
  known.delete(sheet)
}

function update() {
  const now = new Set<HTMLElement>()
  if (phone.matches) for (const selector of SHEETS) for (const sheet of document.querySelectorAll<HTMLElement>(selector)) now.add(sheet)
  for (const sheet of [...known]) if (!now.has(sheet) || !sheet.isConnected) detach(sheet)
  for (const sheet of now) {
    const state = states.get(sheet)
    if (!state) attach(sheet)
    // A grip the page redrew away is put back; a lowered sheet that changed height stays lowered.
    else {
      if (!state.grip.isConnected) sheet.append(state.grip)
      if (state.close && !state.close.isConnected) sheet.append(state.close)
      if (state.stop !== 'open' && Math.abs(state.drop - dropOf(sheet, state.stop)) > 1) show(sheet, dropOf(sheet, state.stop), false)
    }
  }
  ensureClear()
  refreshClear()
}

/*
 * On the page's shared watch (src/ui/page-watch.ts), with the other helpers' changes: a
 * wide screen with no sheet held does nothing at all.
 */
export function startSheetDrag() {
  // A phone's sheets; and on any screen the plans' filter, for its Clear filters (on a wide screen too, 2026-12-02).
  const soon = onPage(null, () => (phone.matches || known.size > 0 || document.querySelector('.floor-plans .plan-tools') ? update : undefined), ['data-rh-filter', 'data-discovering', 'lang'])
  phone.addEventListener('change', soon)
  window.addEventListener('resize', soon)
  // A choice made or let go in the plans' filter: Clear filters shows or goes.
  const later = () => requestAnimationFrame(refreshClear)
  document.addEventListener('click', later)
  document.addEventListener('input', later)
}
