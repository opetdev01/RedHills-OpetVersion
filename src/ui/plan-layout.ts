/**
 * The floor plans' left column on a wide screen (Nour, 2026-11-26, layout A): the
 * filter card (type, size, Available only), under it the chosen flat's card with
 * its ♡ and Add to compare, and Favourites and Compare at the top beside the close.
 *
 * The engine draws these as one toolbar and a card of their own (map-engine's
 * PlanTools and FloorPlanView); the project's stylesheet moves them
 * (src/theme/red-hills.css, "The floor plans in two columns"). What CSS cannot know
 * is how tall the filter and the card come out (a building's kinds, a flat's rooms),
 * nor where the close button stands and how wide Compare reads in each language:
 * this measures them on the screen and hands them to the stylesheet as variables
 * on the plans. Nothing is typed; nothing in the engine is touched.
 */

import { redHillsMapPresentation } from '@project/presentation.ts'
import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }
import { currentLabel, onLabel } from './words.ts'
import { factsOf, keptNow } from './flat-store.ts'
import { UNIT_STATUSES } from '@project/placeholder-units.ts'
import { onPage } from './page-watch.ts'

const PLANS = '.floor-plans'

let watched: Element | undefined
let sizes: ResizeObserver | undefined

function measure(plans: HTMLElement) {
  const tools = plans.querySelector<HTMLElement>('.plan-tools')
  const card = plans.querySelector<HTMLElement>('.scene-floor-plan__card')
  const close = plans.querySelector<HTMLElement>('.floor-plans__close')
  const compare = plans.querySelector<HTMLElement>('.plan-tools > button:nth-of-type(4)')
  const set = (name: string, px: number | undefined) => plans.style.setProperty(name, `${Math.round(px ?? 0)}px`)
  set('--rh-tools-h', tools?.offsetHeight)
  set('--rh-card-h', card?.offsetHeight)
  const c = close?.getBoundingClientRect()
  set('--rh-close-top', c?.top)
  set('--rh-close-h', c?.height)
  // From the screen's end the close stands at: its far edge in the reading direction.
  set('--rh-close-end', c ? (getComputedStyle(plans).direction === 'rtl' ? c.right : innerWidth - c.left) : undefined)
  set('--rh-compare-w', compare?.offsetWidth)
  span(plans)
  compareToggle(plans)
  // The trail's own height and where it stands: the close, the column and the buttons line up with it.
  const bar = document.querySelector<HTMLElement>('.breadcrumb-bar')?.getBoundingClientRect()
  set('--rh-bar-h', bar?.height)
  set('--rh-bar-y', bar?.top)
  set('--rh-bar-x', bar ? (getComputedStyle(plans).direction === 'rtl' ? innerWidth - bar.right : bar.left) : undefined)
  set('--rh-heart-w', plans.querySelector<HTMLElement>('.plan-tools > button:nth-of-type(1)')?.offsetWidth)
  /*
   * The filter card's title and headings, the masterplan filter's own words
   * (unit.filters.*), handed to the stylesheet as strings in the visitor's language.
   */
  const label = currentLabel()
  for (const [name, key] of WORDS) {
    const words = label?.(key)
    if (words && words !== key) plans.style.setProperty(name, JSON.stringify(words))
  }
}

/*
 * The area slider's chosen span, deep blue between its two handles (Nour, 2026-11-26),
 * as the masterplan's: where each handle stands, as a share of the track, for the
 * stylesheet to paint the line from (--rh-from, --rh-to on the plans' size).
 */
function span(plans: HTMLElement) {
  const size = plans.querySelector<HTMLElement>('.plan-tools__size')
  const handles = size ? [...size.querySelectorAll<HTMLInputElement>('input[type=range]')] : []
  if (!size || handles.length < 2) return
  const at = (input: HTMLInputElement) => {
    const min = Number(input.min)
    const max = Number(input.max)
    return max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0
  }
  const [a, b] = handles.map(at) as [number, number]
  size.style.setProperty('--rh-from', `${Math.min(a, b)}%`)
  size.style.setProperty('--rh-to', `${Math.max(a, b)}%`)
}

const WORDS = [
  ['--rh-w-heading', 'unit.filters.heading'],
  ['--rh-w-type', 'unit.filters.type'],
  ['--rh-w-area', 'unit.filters.area'],
  ['--rh-w-availability', 'unit.filters.availability'],
] as const

/*
 * A phone (Nour, 2026-11-26): the filter card folds away behind a "Filter units"
 * button under the trail, as the masterplan's does, and Favourites and Compare
 * are round icons wearing their count. The button is the project's own, put
 * beside the engine's screen, never inside its parts; the stylesheet shows it on
 * a phone only. Pressing it opens or folds the card (data-rh-filter on the plans).
 */
const OPEN = 'rh-plan-filter-open'

function filterButton(plans: HTMLElement) {
  let button = plans.querySelector<HTMLButtonElement>(`.${OPEN}`)
  if (!button) {
    button = document.createElement('button')
    button.type = 'button'
    button.className = OPEN
    button.addEventListener('click', () => {
      const open = plans.dataset['rhFilter'] === 'open'
      if (open) delete plans.dataset['rhFilter']
      else plans.dataset['rhFilter'] = 'open'
      button!.setAttribute('aria-expanded', String(!open))
      // The card's height changes as it opens: measure it again.
      requestAnimationFrame(() => measure(plans))
    })
    button.setAttribute('aria-expanded', 'false')
    plans.append(button)
  }
  const words = currentLabel()?.('unit.filters.open')
  if (words && words !== 'unit.filters.open' && button.textContent !== words) button.textContent = words
}

/*
 * Every flat kind in every building, always in one order (Nour, 2026-11-26: Studio,
 * 1 bedroom, and so on). The engine offers only the kinds a building has, in the
 * order its flats come; it takes no list of its own (an engine setting would be the
 * clean way). So the project's order is its kinds' words as presentation.ts lists
 * them, the engine's buttons are set in it, and a kind the building has none of
 * stands in its place, greyed and not to be pressed. The kinds' words are the
 * catalogue's, as the engine shows them.
 */
const KIND_KEYS = Object.values(redHillsMapPresentation.floorPlans.wordKeys)
const MISSING = 'rh-kind-missing'

function kinds(plans: HTMLElement) {
  const label = currentLabel()
  const tools = plans.querySelector<HTMLElement>('.plan-tools')
  if (!label || !tools) return
  // The engine's own group, once it draws one, takes the place of any the project gave.
  const engineGroup = tools.querySelector<HTMLElement>(`.plan-tools__group:not(.${MISSING}-group)`)
  if (engineGroup) tools.querySelector(`.${MISSING}-group`)?.remove()
  let group = engineGroup ?? tools.querySelector<HTMLElement>('.plan-tools__group')
  // A building of one kind gets no group from the engine: the project gives it one.
  if (!group) {
    group = document.createElement('div')
    group.className = `plan-tools__group ${MISSING}-group`
    group.setAttribute('role', 'group')
    tools.prepend(group)
  }
  const engine = [...group.querySelectorAll<HTMLElement>(`.plan-tools__chip:not(.${MISSING})`)]
  // The language changed: a stand-in in the last language's words goes, and one in the new words takes its place.
  const now = new Set(KIND_KEYS.map((key) => label(key)))
  for (const stale of group.querySelectorAll<HTMLElement>(`.${MISSING}`)) if (!now.has(stale.textContent ?? '')) stale.remove()
  KIND_KEYS.forEach((key, i) => {
    const words = label(key)
    const own = engine.find((chip) => chip.textContent?.trim() === words)
    const stand = [...group.querySelectorAll<HTMLElement>(`.${MISSING}`)].find((chip) => chip.textContent === words)
    if (own) {
      if (own.style.order !== String(i)) own.style.order = String(i)
      if (own.dataset['rhKind'] !== String(i)) own.dataset['rhKind'] = String(i)
      stand?.remove()
    } else if (!stand) {
      const chip = document.createElement('button')
      chip.type = 'button'
      chip.className = `plan-tools__chip ${MISSING}`
      chip.disabled = true
      chip.textContent = words
      chip.style.order = String(i)
      chip.dataset['rhKind'] = String(i)
      group.append(chip)
    }
  })
}

/*
 * Compare as a toggle, as the heart is (Nour, 2026-11-26). Once a flat is compared the
 * engine holds its Add to compare button and lets it go only from the Compare list.
 * So while the flat is in it, a project button lies over the held one, unseen, named
 * Remove in the visitor's language; pressing it does what the visitor would: opens
 * the list, presses Remove under this flat's code, and closes it, in the one press.
 */
const TOGGLE = 'rh-compare-remove'

function compareToggle(plans: HTMLElement) {
  let toggle = plans.querySelector<HTMLButtonElement>(`.${TOGGLE}`)
  if (!toggle) {
    toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = TOGGLE
    toggle.addEventListener('click', () => {
      if (toggle!.dataset['rhFull'] === 'true') {
        // Full: the message shown a moment, for a touch that has no hover.
        toggle!.dataset['rhTipShown'] = ''
        window.setTimeout(() => delete toggle!.dataset['rhTipShown'], 2200)
      } else void uncompare(plans)
    })
    plans.append(toggle)
  }
  const add = plans.querySelector<HTMLButtonElement>('.plan-tools > button:nth-of-type(3)')
  const card = plans.querySelector('.scene-floor-plan__card')
  const r = add?.getBoundingClientRect()
  /*
   * The engine holds Add to compare both when the flat is compared and when four
   * flats already are (Nour, 2026-11-29): told apart by this flat's code among those
   * kept. In, the button lets it go; full, it stays unpressable and says why.
   */
  const code = card?.querySelector('.scene-floor-plan__code')?.textContent?.trim()
  const inCompare = Boolean(code && keptNow().compared.some((ref) => factsOf(ref)?.code === code))
  const state = add?.disabled && card ? (inCompare ? 'in' : 'full') : ''
  if ((plans.dataset['rhCompare'] ?? '') !== state) {
    if (state) plans.dataset['rhCompare'] = state
    else delete plans.dataset['rhCompare']
  }
  const key = state === 'full' ? 'plans.tools.compare-full' : 'plans.tools.remove'
  const words = currentLabel()?.(key)
  if (words && words !== key) {
    toggle.setAttribute('aria-label', words)
    toggle.dataset['rhTip'] = state === 'full' ? words : ''
  }
  toggle.dataset['rhFull'] = state === 'full' ? 'true' : 'false'
  const shown = Boolean(state && r && r.width > 0)
  toggle.hidden = !shown
  if (shown && r) Object.assign(toggle.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
}

/** The next frame, when the engine has drawn what was pressed. */
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()))

async function uncompare(plans: HTMLElement) {
  const code = plans.querySelector('.scene-floor-plan__card .scene-floor-plan__code')?.textContent?.trim()
  const list = plans.querySelector<HTMLButtonElement>('.plan-tools > button:nth-of-type(4)')
  if (!code || !list || list.disabled) return
  // Out of sight while it opens and closes: the list is only a way through.
  plans.dataset['rhQuiet'] = ''
  try {
    list.click()
    let table: HTMLTableElement | null = null
    for (let i = 0; i < 10 && !table; i++) {
      await frame()
      table = plans.querySelector('.plan-tools__panel table')
    }
    const rows = [...(table?.querySelectorAll('tr') ?? [])]
    const at = [...(rows[0]?.querySelectorAll('td') ?? [])].findIndex((cell) => cell.textContent?.trim() === code)
    if (at >= 0) [...(rows.at(-1)?.querySelectorAll('td')[at]?.querySelectorAll('button') ?? [])].at(-1)?.click()
    await frame()
    plans.querySelector<HTMLButtonElement>('.plan-tools__panel .plan-tools__panel-head button')?.click()
    await frame()
  } finally {
    delete plans.dataset['rhQuiet']
    compareToggle(plans)
  }
}

/*
 * Each flat's number in its kind's colour (Nour, 2026-11-26): the flats all one sand,
 * and only the dot on the number coloured, by the flat's kind, not its status. The
 * engine colours both by status and knows nothing of kinds on the plan, so each flat's
 * kind is read from the project's floor plans by its code, and its dot is told it as
 * data-rh-kind: 0 Studio, 1, 2, 3 bedrooms, 4 Villa, in presentation.ts's order.
 */
const KIND_ORDER = Object.keys(redHillsMapPresentation.floorPlans.wordKeys)
const KIND_OF_CODE: ReadonlyMap<string, number> = (() => {
  const out = new Map<string, number>()
  const plans = floorPlans as unknown as Record<string, { floors: { apartments: Record<string, { code?: string; type?: string; facts?: { type?: string; view?: string } }> }[] }>
  for (const { floors } of Object.values(plans))
    for (const floor of floors)
      for (const flat of Object.values(floor.apartments)) {
        const type = flat.type ?? flat.facts?.type
        const at = type ? KIND_ORDER.indexOf(type) : -1
        if (flat.code && at >= 0) out.set(flat.code, at)
      }
  return out
})()

function flatKinds(plans: HTMLElement) {
  for (const flat of plans.querySelectorAll<SVGElement>('.scene-floor-plan__flat[data-flat]')) {
    const code = flat.getAttribute('aria-label')?.split(',')[0]?.trim()
    const kind = code !== undefined ? KIND_OF_CODE.get(code) : undefined
    const label = plans.querySelector<HTMLElement>(`.scene-floor-plan__label[data-flat="${flat.dataset['flat']}"]`)
    const value = kind === undefined ? undefined : String(kind)
    // The flat itself wears its kind too, tinted by it (Nour, 2026-11-26).
    for (const part of label ? [flat, label] : [flat]) {
      if (value === undefined) part.removeAttribute('data-rh-kind')
      else if (part.dataset['rhKind'] !== value) part.dataset['rhKind'] = value
    }
    // A favourite (the engine marks its outline): its number wears a small heart instead.
    if (label) {
      const loved = flat.hasAttribute('data-marked')
      if (loved !== label.hasAttribute('data-rh-loved')) label.toggleAttribute('data-rh-loved', loved)
    }
  }
}

/*
 * Availability as the masterplan filter's (Nour, 2026-11-29): Available, Reserved, Sold,
 * Blocked, one at a time, in place of the engine's Available only. The engine filters
 * by available alone, but marks every flat with its status (data-status): the choice
 * is set on the plans as data-rh-status, and the stylesheet sets the other flats back.
 */
const STATUS = 'rh-status'

function statusFilter(plans: HTMLElement) {
  const label = currentLabel()
  let group = plans.querySelector<HTMLElement>(`.${STATUS}`)
  if (!group) {
    group = document.createElement('div')
    group.className = STATUS
    group.setAttribute('role', 'group')
    for (const status of UNIT_STATUSES) {
      const choice = document.createElement('button')
      choice.type = 'button'
      choice.className = `${STATUS}__item`
      choice.dataset['status'] = status
      choice.setAttribute('aria-pressed', 'false')
      choice.addEventListener('click', () => {
        const on = plans.dataset['rhStatus'] === status
        if (on) delete plans.dataset['rhStatus']
        else plans.dataset['rhStatus'] = status
        for (const each of group!.querySelectorAll<HTMLElement>(`.${STATUS}__item`))
          each.setAttribute('aria-pressed', String(!on && each.dataset['status'] === status))
      })
      group.append(choice)
    }
    plans.append(group)
  }
  const heading = label?.('unit.filters.availability')
  if (heading && heading !== 'unit.filters.availability') group.setAttribute('aria-label', heading)
  for (const choice of group.querySelectorAll<HTMLElement>(`.${STATUS}__item`)) {
    const key = `unit.status.${choice.dataset['status']}`
    const words = label?.(key)
    if (words && words !== key && choice.textContent !== words) choice.textContent = words
  }
}

/** Favourites (n), Compare (n): the count, for the phone's round icons to wear. */
function counts(plans: HTMLElement) {
  for (const n of [2, 4]) {
    const button = plans.querySelector<HTMLElement>(`.plan-tools > button:nth-of-type(${n})`)
    const count = button?.textContent?.match(/\d+/)?.[0] ?? '0'
    if (button && button.dataset['rhCount'] !== count) button.dataset['rhCount'] = count
  }
}

let words: MutationObserver | undefined

function watch(plans: HTMLElement) {
  sizes?.disconnect()
  sizes = new ResizeObserver(() => measure(plans))
  for (const part of plans.querySelectorAll('.plan-tools, .scene-floor-plan__card, .floor-plans__close, .plan-tools > button')) sizes.observe(part)
  filterButton(plans)
  statusFilter(plans)
  counts(plans)
  words?.disconnect()
  const tools = plans.querySelector('.plan-tools')
  kinds(plans)
  words = new MutationObserver(() => {
    // The engine's words changed with the language: the project's own follow.
    filterButton(plans)
    statusFilter(plans)
    counts(plans)
    kinds(plans)
    compareToggle(plans)
    // The heart pressed: the plan marks the flat in the same frame; its number's heart follows.
    requestAnimationFrame(() => flatKinds(plans))
  })
  if (tools) words.observe(tools, { subtree: true, characterData: true, childList: true, attributes: true, attributeFilter: ['disabled', 'aria-pressed'] })
  measure(plans)
}

/** The parts last watched, so a change elsewhere on the page costs nothing. */
let parts: Element[] = []

export function startPlanLayout() {
  // Another language chosen with the plans open: the project's words on them follow, once the catalogue has changed.
  onLabel(() =>
    requestAnimationFrame(() => {
      const plans = watched as HTMLElement | undefined
      if (!plans?.isConnected) return
      filterButton(plans)
      statusFilter(plans)
      kinds(plans)
    }),
  )
  const look = () => {
    const plans = document.querySelector<HTMLElement>(PLANS) ?? undefined
    if (!plans) {
      if (watched) {
        sizes?.disconnect()
        words?.disconnect()
      }
      watched = undefined
      parts = []
      return
    }
    // The plans opened, or their card or toolbar was put up anew: watch what is there now.
    const now = [...plans.querySelectorAll('.plan-tools, .scene-floor-plan__card, .floor-plans__close')]
    // Another floor drawn, or the same one again: its dots told their kinds.
    flatKinds(plans)
    if (plans === watched && now.length === parts.length && now.every((part, i) => part === parts[i])) return
    watched = plans
    parts = now
    watch(plans)
  }
  // On the page's shared watch: only while the plans are open, or just closed.
  onPage(null, () => (watched || document.querySelector(PLANS) ? look : undefined))
  // A handle dragged: the blue span follows it.
  document.addEventListener('input', (event) => {
    if (watched && (event.target as Element | null)?.closest?.('.floor-plans .plan-tools__size')) span(watched as HTMLElement)
  })
  addEventListener('resize', () => {
    if (watched) measure(watched as HTMLElement)
  })
}
