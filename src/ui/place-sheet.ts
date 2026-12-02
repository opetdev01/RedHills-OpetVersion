import { currentLabel } from './words.ts'
import { onPage } from './page-watch.ts'

/**
 * The chosen place on a phone (Nour, 2026-11-29, phone direction A): a sheet at
 * the bottom of the screen, as a map app shows a place, instead of the card
 * beside its pin, which runs off a narrow screen.
 *
 * It shows what the place's card shows, read from the engine's chosen mark: its
 * kind's icon, its name and its drive (--place-trip, src/ui/PlaceTrips.tsx).
 * Its close presses the mark again, which lets the place go, as on the map.
 * A wide screen never sees it (red-hills.css): its cards stay beside the pins.
 */

const CHOSEN = '.place-mark[aria-pressed="true"]:not([data-member="airport"])'
const CLOSE_KEY = 'unit.card.close'
/** The way on to the masterplan, the site's own words (its logo on the map says the same to a screen reader). */
const ONWARD_KEY = 'region.view-masterplan.label'
const SITE = '.layer-way[data-layer="L1.1-site-outline"]'

let sheet: HTMLDivElement | undefined
let shownFor: string | undefined
let onward: HTMLButtonElement | undefined

/*
 * The next step on a phone (West Gate's criteria, Nour 2026-11-29): one clear button at
 * the foot of the Location page, under the thumb, to the masterplan, as pressing the site
 * does. It steps aside while a place's sheet is up.
 */
function updateOnward(placeChosen: boolean) {
  const site = document.querySelector<HTMLElement>(SITE)
  const show = site !== null && !placeChosen && !document.querySelector('[data-intro]')
  if (!show) {
    if (onward && !onward.hidden) onward.hidden = true
    return
  }
  if (!onward) {
    onward = document.createElement('button')
    onward.type = 'button'
    onward.className = 'rh-onward'
    onward.setAttribute('data-rh-own', '')
    onward.innerHTML = '<span class="rh-onward__words"></span><span class="rh-onward__go" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8h10M9 4l4 4-4 4"/></svg></span>'
    onward.addEventListener('click', () => document.querySelector<HTMLElement>(SITE)?.click())
    document.body.append(onward)
  }
  const words = currentLabel()?.(ONWARD_KEY) ?? ''
  const holder = onward.querySelector('.rh-onward__words')!
  if (holder.textContent !== words) holder.textContent = words
  if (onward.hidden) onward.hidden = false
}

function unquote(value: string) {
  const text = value.trim()
  if (!text) return ''
  try {
    return JSON.parse(text) as string
  } catch {
    return text.replace(/^['"]|['"]$/g, '')
  }
}

function build() {
  const root = document.createElement('div')
  root.className = 'rh-place-sheet'
  root.setAttribute('data-rh-own', '')
  root.hidden = true
  root.innerHTML =
    '<span class="rh-place-sheet__icon" aria-hidden="true"></span>' +
    '<span class="rh-place-sheet__words"><span class="rh-place-sheet__name"></span><span class="rh-place-sheet__trip"></span></span>' +
    '<button type="button" class="rh-place-sheet__close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>'
  root.querySelector('button')?.addEventListener('click', () => {
    document.querySelector<HTMLElement>(`${CHOSEN} .place-mark__dot`)?.click()
  })
  document.body.append(root)
  return root
}

/** The chosen mark's name, drive and icon read first; the sheet filled with the other changes. */
function update() {
  const mark = document.querySelector<HTMLElement>(CHOSEN)
  if (!mark) return () => show(undefined, '', '', 'none')
  const pill = mark.querySelector<HTMLElement>('.place-mark__pill')
  const name = pill?.textContent?.trim() ?? ''
  const trip = unquote(getComputedStyle(mark).getPropertyValue('--place-trip'))
  const icon = pill ? getComputedStyle(pill, '::before').backgroundImage : 'none'
  return () => show(mark, name, trip, icon)
}

function show(mark: HTMLElement | undefined, name: string, trip: string, icon: string) {
  updateOnward(mark !== undefined)
  if (!mark) {
    if (sheet && !sheet.hidden) sheet.hidden = true
    shownFor = undefined
    return
  }
  sheet ??= build()
  const key = `${mark.dataset['member']}|${name}|${trip}`
  if (key !== shownFor) {
    shownFor = key
    sheet.querySelector('.rh-place-sheet__name')!.textContent = name
    const tripEl = sheet.querySelector<HTMLElement>('.rh-place-sheet__trip')!
    tripEl.textContent = trip
    tripEl.hidden = trip === ''
    sheet.querySelector<HTMLElement>('.rh-place-sheet__icon')!.style.backgroundImage = icon
  }
  const close = sheet.querySelector('button')!
  const words = currentLabel()?.(CLOSE_KEY) ?? ''
  if (close.getAttribute('aria-label') !== words) close.setAttribute('aria-label', words)
  if (sheet.hidden) sheet.hidden = false
}

export function startPlaceSheet() {
  onPage(null, update, ['aria-pressed', 'lang'])
}
