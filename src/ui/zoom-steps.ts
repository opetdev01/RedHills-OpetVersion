import { useEffect, useState, useSyncExternalStore } from 'react'
import frames from '../../project/data/frames.json' with { type: 'json' }
import { redHillsMapPresentation } from '../../project/presentation.ts'

/**
 * The region's zoom in three whole steps (2026-11-18; the masterplan had them
 * too from 2026-11-19, none on 2026-11-29, and again since 2026-11-30): from the opening view, each step half as
 * close again (×1.5, ×2.25, ×3.4), and no further — taken from the three views
 * the client marked on the region. Every way of zooming moves one whole step
 * and settles on it: + and −, the mouse wheel, a pinch, a double tap, and the
 * + and − keys. Where a picture is not deep enough for the third step on a
 * screen (the masterplan on a wide one), the last step is as close as the
 * picture goes.
 *
 * **Built on the engine as installed, from outside it.** The engine has no
 * setting for steps: its map zooms freely (Leaflet's `zoomSnap: 0`), a button
 * moves a quarter of a level, and the wheel and a pinch go anywhere up to the
 * picture's full depth. So this catches those inputs before the map sees them
 * and asks for each step with one wheel event of exactly the size that step
 * needs (the inverse of Leaflet's own wheel curve), which the map animates as
 * one smooth move. Where the map is now is read from its soft backdrop: one
 * picture of the whole pyramid, so its width on screen over its width in Frame
 * Space is the map's scale. When the engine gains a steps setting, this file
 * goes and the setting replaces it.
 */

/** The altitudes whose zoom is stepped. */
const STEPPED: readonly string[] = ['region', 'masterplan']
/**
 * How many steps past the opening view each altitude has. The masterplan's
 * zoom was taken away on 2026-11-29 and given back, with its + and −, on
 * 2026-11-30 (the user: "ana 3ayz fel masterplan dy"). An altitude with none
 * would not zoom, and its + and − would not show (src/ui/ZoomButtons.tsx).
 */
const STEPS: Readonly<Record<string, number>> = { region: 3, masterplan: 3 }
/** How much closer each step is. */
const FACTOR = 1.5
/*
 * The stop an altitude opens on (the user, 2026-11-26: "default zooming for the
 * basemap, lock it after intro"): the region some steps in, on the site. The
 * masterplan keeps its opening view. src/ui/open-closer.ts takes that step as the
 * region arrives. Zooming out from it to the whole picture is allowed again (the
 * user, 2026-11-29: "you locked a 1 step zoom out, can you get it back"). It
 * opens one step in (the user, 2026-11-29: level 2, then "a2al ba wa7ed").
 */
const OPENING: Readonly<Record<string, number>> = { region: 1 }

const STEP = Math.log2(FACTOR)
/** Near enough to a stop to count as on it, in levels. */
const ON_STOP = 0.04
/** A step's animation (Leaflet's own 250 ms) and a little after it, during which another is not started. */
const SETTLE_MS = 400
/** A wheel gesture ends after this long without a wheel event; one gesture is one step. */
const WHEEL_GAP_MS = 220
/** How much a pinch must open or close to count as a step. */
const PINCH = 1.15

type Frame = (typeof frames)[keyof typeof frames]

/**
 * The frame an altitude's zoom is measured on, as the pipeline measured it.
 * The masterplan's three views are one size, one depth and one opening view,
 * so any of them serves; an altitude whose views differ is not stepped,
 * because the map does not say which of them is showing.
 */
function frameOf(id: string | undefined): Frame | undefined {
  if (!id || !STEPPED.includes(id)) return undefined
  const rung = redHillsMapPresentation.ladder.find((r) => r.id === id)
  const views = (rung?.frames ?? []).map((f) => (frames as Record<string, Frame>)[f])
  const [first] = views
  if (!first || views.some((v) => !v || JSON.stringify(measures(v)) !== JSON.stringify(measures(first)))) return undefined
  return first
}

const measures = ({ width, height, tileSize, maxZoom, homeView }: Frame) => ({ width, height, tileSize, maxZoom, homeView })

/* ------------------------------------------------------------------------ */
/* Which altitude is showing — told by the Ladder slot, which is handed it.  */

let altitude: string | undefined
const altitudeListeners = new Set<() => void>()

export function publishAltitude(id: string | undefined): void {
  if (id === altitude) return
  altitude = id
  for (const listener of altitudeListeners) listener()
}

const subscribeAltitude = (listener: () => void) => {
  altitudeListeners.add(listener)
  return () => {
    altitudeListeners.delete(listener)
  }
}

/** Told the altitude each time it changes, outside React (src/ui/open-closer.ts). */
export const watchAltitude = (listener: (id: string | undefined) => void) => subscribeAltitude(() => listener(altitude))

/* ------------------------------------------------------------------------ */
/* Where the map is.                                                         */

const container = () => document.querySelector<HTMLElement>('.leaflet-container')

/** The map's zoom now and its stops, in levels above the opening view; absent when they cannot be read. */
function where(): { now: number; stops: number[] } | undefined {
  const frame = frameOf(altitude)
  const map = container()
  const soft = map?.querySelector<HTMLElement>('.mapview__variant .mapview__soft')
  if (!frame || !map || !soft) return undefined
  const span = frame.tileSize * 2 ** frame.maxZoom
  const shown = soft.getBoundingClientRect().width / span
  const box = map.getBoundingClientRect()
  const cover = Math.max(box.width / frame.homeView.width, box.height / frame.homeView.height)
  if (!(shown > 0) || !(cover > 0)) return undefined
  // The deepest the map goes is one screen pixel to one pixel of the picture.
  const deepest = Math.log2(1 / cover)
  const stops: number[] = []
  for (let k = 0; k <= (STEPS[altitude ?? ''] ?? 0); k++) {
    const stop = Math.min(k * STEP, deepest)
    if (stops.length === 0 || stop - stops[stops.length - 1]! > ON_STOP) stops.push(stop)
  }
  return { now: Math.log2(shown / cover), stops }
}

/* ------------------------------------------------------------------------ */
/* Moving it.                                                                */

const ours = new WeakSet<Event>()
let busyUntil = 0

/** Zooms by `delta` levels about `at` (the map's centre by default), as one wheel event the map animates. */
function zoomBy(delta: number, at?: { x: number; y: number }): void {
  const map = container()
  if (!map || Math.abs(delta) < 0.001) return
  // Leaflet turns wheel pixels into levels as 4·log2(2 / (1 + e^(−px/240))); this is that, inverted.
  const levels = Math.min(Math.abs(delta), 3.99)
  const px = -Math.log(2 ** (1 - levels / 4) - 1) * 240
  const box = map.getBoundingClientRect()
  const wheel = new WheelEvent('wheel', {
    // In lines, which Leaflet counts as 20 px whatever the screen's density.
    deltaY: (-Math.sign(delta) * px) / 20,
    deltaMode: WheelEvent.DOM_DELTA_LINE,
    clientX: at?.x ?? box.left + box.width / 2,
    clientY: at?.y ?? box.top + box.height / 2,
    bubbles: true,
    cancelable: true,
  })
  ours.add(wheel)
  map.dispatchEvent(wheel)
  busyUntil = performance.now() + SETTLE_MS
}

/** The stop the altitude showing opens on. */
function openingStop(stops: readonly number[]): number {
  return stops[Math.min(OPENING[altitude ?? ""] ?? 0, stops.length - 1)]!
}

/** One step in or out, to the next stop from wherever the map is. */
function step(direction: 1 | -1, at?: { x: number; y: number }): void {
  if (performance.now() < busyUntil) return
  const here = where()
  if (!here) return
  const { now, stops } = here
  const target =
    direction > 0
      ? stops.find((stop) => stop > now + ON_STOP)
      : [...stops].reverse().find((stop) => stop < now - ON_STOP)
  if (target !== undefined) zoomBy(target - now, at)
}

function limits(): { canZoomIn: boolean; canZoomOut: boolean } {
  const here = where()
  if (!here) return { canZoomIn: true, canZoomOut: true }
  return { canZoomIn: here.now < here.stops[here.stops.length - 1]! - ON_STOP, canZoomOut: here.now > here.stops[0]! + ON_STOP }
}

/**
 * Brings the altitude showing to the stop it opens on, about `at`, when it is
 * further out (src/ui/open-closer.ts). Says whether the map could be read: false
 * while it is not there yet, so the caller tries again.
 */
export function toOpening(at?: { x: number; y: number }): boolean {
  const here = where()
  if (!here) return false
  const opening = openingStop(here.stops)
  if (here.now < opening - ON_STOP) zoomBy(opening - here.now, at)
  return true
}

/** Takes the altitude showing to its deepest stop about `at`, when it is further out (src/ui/zoom-on-choose.ts). */
export function toDeepest(at?: { x: number; y: number }): void {
  const here = where()
  if (!here) return
  const deepest = here.stops[here.stops.length - 1]!
  if (here.now < deepest - ON_STOP) zoomBy(deepest - here.now, at)
}

/** Whether the altitude showing is at its opening stop or closer: false while it cannot be read. */
export function atOpening(): boolean {
  const here = where()
  return !!here && here.now >= openingStop(here.stops) - ON_STOP
}

/** Whether the altitude showing is zoomed in from its opening stop: past half of the next step, as a phone's pinch stops anywhere (src/ui/beach-name.ts). */
export function pastOpening(): boolean {
  const here = where()
  return !!here && here.now > openingStop(here.stops) + STEP / 2
}

/* ------------------------------------------------------------------------ */
/* Catching the map's own ways of zooming, while the stepped altitude shows. */

function onTheMap(target: EventTarget | null): boolean {
  const map = container()
  return !!map && target instanceof Node && map.contains(target)
}

function stop(event: Event): void {
  event.preventDefault()
  event.stopImmediatePropagation()
}

const distance = (a: { clientX: number; clientY: number }, b: { clientX: number; clientY: number }) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)

const middle = (a: { clientX: number; clientY: number }, b: { clientX: number; clientY: number }) => ({
  x: (a.clientX + b.clientX) / 2,
  y: (a.clientY + b.clientY) / 2,
})

/**
 * The altitudes zoomed by their + and − and the mouse wheel only (the user,
 * 2026-11-30, of the masterplan: "ana 3ayz fel masterplan a zoom mn hena bas",
 * then "make the zoom also with the scroller"): a pinch, a double click and the
 * keys are still caught, so nothing else moves them, but take no step.
 */
const BUTTONS_ONLY: readonly string[] = ['masterplan']

/*
 * On a phone a pinch zooms every altitude, following the fingers as they move (Nour,
 * 2026-11-30: "on the masterplan and the plans it does not zoom, I want it to zoom as
 * usual (phone)", then "the zoom comes after the fingers have moved"): a pinch there
 * is not caught at all (catchZooming), and the map's own pinch, which the engine leaves
 * on, follows the fingers freely. A double tap still takes a step. A wide screen keeps
 * its steps, and the masterplan its buttons and wheel only.
 */
const PHONE = window.matchMedia('(max-width: 40rem)')

/** A step asked by a pinch, a double click or a key: none where only the buttons and the wheel zoom, but a phone's. */
function byHand(direction: 1 | -1, at?: { x: number; y: number }) {
  if (!BUTTONS_ONLY.includes(altitude ?? '') || PHONE.matches) step(direction, at)
}

function catchZooming(): () => void {
  let lastWheel = 0
  let pinch: { from: number; to: number; at: { x: number; y: number } } | undefined
  const pointers = new Map<number, PointerEvent>()

  const wheel = (event: WheelEvent) => {
    if (ours.has(event) || !onTheMap(event.target)) return
    stop(event)
    const quiet = event.timeStamp - lastWheel > WHEEL_GAP_MS
    lastWheel = event.timeStamp
    if (quiet && event.deltaY !== 0) step(event.deltaY < 0 ? 1 : -1, { x: event.clientX, y: event.clientY })
  }

  const doubleClick = (event: MouseEvent) => {
    if (!onTheMap(event.target)) return
    stop(event)
    byHand(event.shiftKey ? -1 : 1, { x: event.clientX, y: event.clientY })
  }

  const key = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !onTheMap(document.activeElement)) return
    const direction = event.key === '+' || event.key === '=' ? 1 : event.key === '-' || event.key === '_' ? -1 : 0
    if (!direction) return
    stop(event)
    byHand(direction)
  }

  // Shift and drag draws a box to zoom into, which would land between stops.
  const boxZoom = (event: MouseEvent) => {
    if (event.shiftKey && onTheMap(event.target)) stop(event)
  }

  // A pinch on a touch screen: the map never sees the second finger, so it pans with one and never pinches.
  const touchStart = (event: TouchEvent) => {
    if (PHONE.matches || !onTheMap(event.target) || event.touches.length < 2) return
    const [a, b] = [event.touches[0]!, event.touches[1]!]
    pinch = { from: distance(a, b), to: distance(a, b), at: middle(a, b) }
    stop(event)
  }
  const touchMove = (event: TouchEvent) => {
    if (!pinch || event.touches.length < 2) return
    const [a, b] = [event.touches[0]!, event.touches[1]!]
    pinch.to = distance(a, b)
    pinch.at = middle(a, b)
  }
  const touchEnd = (event: TouchEvent) => {
    if (!pinch || event.touches.length >= 2) return
    const ratio = pinch.to / pinch.from
    if (ratio > PINCH || ratio < 1 / PINCH) byHand(ratio > 1 ? 1 : -1, pinch.at)
    pinch = undefined
  }

  // The same, where the browser reports fingers as pointers rather than touches.
  const pointerDown = (event: PointerEvent) => {
    if (PHONE.matches || event.pointerType !== 'touch' || !onTheMap(event.target)) return
    pointers.set(event.pointerId, event)
    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()]
      pinch = { from: distance(a!, b!), to: distance(a!, b!), at: middle(a!, b!) }
      stop(event)
    }
  }
  const pointerMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, event)
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()]
      pinch.to = distance(a!, b!)
      pinch.at = middle(a!, b!)
    }
  }
  const pointerUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return
    if (pinch && pointers.size < 2) {
      const ratio = pinch.to / pinch.from
      if (ratio > PINCH || ratio < 1 / PINCH) byHand(ratio > 1 ? 1 : -1, pinch.at)
      pinch = undefined
    }
  }

  const touchNative = 'ontouchstart' in window
  const listeners: [string, EventListener][] = [
    ['wheel', wheel as EventListener],
    ['dblclick', doubleClick as EventListener],
    ['keydown', key as EventListener],
    ['mousedown', boxZoom as EventListener],
    ...(touchNative
      ? ([
          ['touchstart', touchStart],
          ['touchmove', touchMove],
          ['touchend', touchEnd],
          ['touchcancel', touchEnd],
        ] as [string, EventListener][])
      : ([
          ['pointerdown', pointerDown],
          ['pointermove', pointerMove],
          ['pointerup', pointerUp],
          ['pointercancel', pointerUp],
        ] as [string, EventListener][])),
  ]
  const options = { capture: true, passive: false }
  for (const [type, listener] of listeners) window.addEventListener(type, listener, options)

  return () => {
    for (const [type, listener] of listeners) window.removeEventListener(type, listener, options)
  }
}

/* ------------------------------------------------------------------------ */
/* For the Zoom slot.                                                        */

/**
 * The stepped zoom, while a stepped altitude shows: what + and − do, and when each is
 * off. Absent on every other altitude, which keeps the engine's own zoom.
 */
export function useZoomSteps():
  | { zoomIn: () => void; zoomOut: () => void; canZoomIn: boolean; canZoomOut: boolean; fixed: boolean }
  | undefined {
  const showing = frameOf(useSyncExternalStore(subscribeAltitude, () => altitude, () => undefined)) !== undefined
  const [state, setState] = useState(limits)

  useEffect(() => {
    if (!showing) return
    const release = catchZooming()
    // The map says nothing outside itself when it zooms, so the buttons look a few times a second.
    const update = () =>
      setState((was) => {
        const now = limits()
        return now.canZoomIn === was.canZoomIn && now.canZoomOut === was.canZoomOut ? was : now
      })
    update()
    const settle = window.setInterval(update, 250)
    window.addEventListener('resize', update)
    return () => {
      release()
      window.clearInterval(settle)
      window.removeEventListener('resize', update)
    }
  }, [showing])

  if (!showing) return undefined
  return { zoomIn: () => step(1), zoomOut: () => step(-1), ...state, fixed: (STEPS[altitude ?? ''] ?? 0) === 0 }
}

/** The altitude showing now, as the ladder told it; for controls that belong to one altitude. */
export function useAltitude(): string | undefined {
  return useSyncExternalStore(subscribeAltitude, () => altitude, () => undefined)
}
