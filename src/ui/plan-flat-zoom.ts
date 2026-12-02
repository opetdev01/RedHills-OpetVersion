import { onPage } from './page-watch.ts'

/**
 * A flat pressed on the plans brings the plan closer to it (the user, 2026-12-02: "lma
 * ados 3ala 2ay sha2a ye7sl zoom 3aleha, 2 step of scrolling, wa dainamic zay el
 * masterplan: lma ados 3ala wa7da el camera tet7rk leha").
 *
 * - The plan at its whole size: it zooms in about the flat, as two notches of the mouse
 *   wheel over it would, the flat staying where it is.
 * - The plan zoomed in already: it glides to the flat pressed, at the same zoom, until the
 *   flat stands in the middle of the part of the plan in sight (above a phone's card),
 *   or as near as the plan's edge allows.
 *
 * **A stopgap, from outside the engine.** The engine's plan can glide onto flats
 * (`focus`), but only its own screen can ask, and it zooms to fill; so this moves the plan
 * the one way it can be moved from outside, with wheel events: a wheel zooms about the
 * point it is over (FloorPlanView). A glide is a zoom in about one point and the same zoom
 * out about another, which together slide the plan; each frame measures where the flat
 * has got to and aims again, so the steps need not be exact. Any move of the visitor's
 * own stops it. When the engine takes a setting for this, it replaces this file.
 */
const PLANS = '.floor-plans'
const CHOSEN = '.floor-plans .scene-floor-plan__flat[data-chosen="true"]'
const STAGE = '.floor-plans .scene-floor-plan__stage'
const SHEET = '.floor-plans .scene-floor-plan__sheet'
const CARD = '.floor-plans .scene-floor-plan__card'

/** One notch of a mouse wheel, in the pixels a wheel event reports. */
const NOTCH = 100
/** How many notches a first press zooms in. */
const NOTCHES = 2
/** Zoomed in past this, a press glides to the flat instead. */
const ZOOMED = 1.05
/** How long the zoom takes, and the glide at most, in frames. */
const ZOOM_FRAMES = 12
const GLIDE_FRAMES = 40
/** The share of the way left that each frame of the glide covers. */
const GLIDE_SHARE = 0.22
/** A wheel event of this size zooms the plan about this much (the engine's own rate, read from a notch). */
const PAIR_DELTA = 60
const PAIR_ZOOM = Math.exp(PAIR_DELTA * 0.0015)

let last: string | undefined
let moving = 0
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function stop() {
  if (moving) cancelAnimationFrame(moving)
  moving = 0
}

function wheel(stage: HTMLElement, x: number, y: number, deltaY: number) {
  stage.dispatchEvent(new WheelEvent('wheel', { deltaY, deltaMode: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }))
}

function zoomOf(sheet: HTMLElement | null) {
  const scale = /scale\(([\d.]+)\)/.exec(sheet?.style.transform ?? '')
  return scale ? Number(scale[1]) : 1
}

function centreOf(element: Element) {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

/** The middle of the part of the plan in sight: all of the stage, unless a phone's card lies across its foot. */
function sightMiddle(stage: HTMLElement) {
  const box = stage.getBoundingClientRect()
  const card = document.querySelector(CARD)?.getBoundingClientRect()
  const across = card !== undefined && card.left <= box.left + 1 && card.right >= box.right - 1 && card.top > box.top && card.top < box.bottom
  const bottom = across ? card.top : box.bottom
  return { x: box.left + box.width / 2, y: (box.top + bottom) / 2 }
}

/** Zoom in about the flat, a little each frame. */
function zoomIn(flat: Element, stage: HTMLElement) {
  stop()
  const total = -NOTCH * NOTCHES
  const frames = still() ? 1 : ZOOM_FRAMES
  let done = 0
  const step = () => {
    if (!flat.isConnected) return stop()
    const at = centreOf(flat)
    wheel(stage, at.x, at.y, total / frames)
    done += 1
    moving = done < frames ? requestAnimationFrame(step) : 0
  }
  moving = requestAnimationFrame(step)
}

/** Glide to the flat at the same zoom: each frame a zoom in about the stage's middle and out about a point that slides the plan the way left. */
function glideTo(flat: Element, stage: HTMLElement) {
  stop()
  let frames = 0
  let before: { x: number; y: number } | undefined
  const step = () => {
    if (!flat.isConnected) return stop()
    const at = centreOf(flat)
    const aim = sightMiddle(stage)
    const left = { x: aim.x - at.x, y: aim.y - at.y }
    // There, or held by the plan's edge (it no longer moves), or long enough.
    const stuck = before !== undefined && Math.hypot(at.x - before.x, at.y - before.y) < 0.3
    if (Math.hypot(left.x, left.y) < 0.75 || stuck || frames >= GLIDE_FRAMES) return stop()
    before = at
    frames += 1
    const share = still() ? 1 : GLIDE_SHARE
    const move = { x: left.x * share, y: left.y * share }
    const middle = centreOf(stage)
    const reach = 1 - 1 / PAIR_ZOOM
    wheel(stage, middle.x, middle.y, -PAIR_DELTA)
    wheel(stage, middle.x + move.x / reach, middle.y + move.y / reach, PAIR_DELTA)
    moving = requestAnimationFrame(step)
  }
  moving = requestAnimationFrame(step)
}

function chosenChanged() {
  const flat = document.querySelector(CHOSEN)
  const picture = document.querySelector<HTMLImageElement>('.floor-plans .scene-floor-plan__picture')?.getAttribute('src') ?? ''
  const key = flat ? `${picture}|${flat.getAttribute('data-flat')}` : undefined
  if (key === last) return
  last = key
  const stage = document.querySelector<HTMLElement>(STAGE)
  if (!flat || !stage) return
  const zoomed = zoomOf(document.querySelector<HTMLElement>(SHEET)) > ZOOMED
  return () => (zoomed ? glideTo(flat, stage) : zoomIn(flat, stage))
}

export function startPlanFlatZoom() {
  onPage(PLANS, chosenChanged, ['data-chosen'])
  // The visitor's own move takes over at once.
  for (const type of ['pointerdown', 'wheel', 'keydown'] as const) {
    window.addEventListener(type, (event) => {
      if (event.isTrusted && moving) stop()
    }, { capture: true, passive: true })
  }
}
