/**
 * No press reaches the map while a film plays (the user, 2026-11-29: "lock el
 * press fa 2ay makan le7ad ma el sora tezbat ya3ni el vedio wa howa bylef").
 *
 * The engine cuts a film short at any tap or key (ClipLayer: "any tap or key
 * skips it"), so a press during a turn between the masterplan's views ended the
 * film at once and the view simply jumped; the film then seemed not to play.
 * Here every press, key, wheel and touch is caught before the engine or the map
 * hears it, from the moment a film is on the screen — or a turn is waiting for
 * its film — until the picture has settled after it.
 *
 * The film after Start is let go of when this project fades it early
 * (`rh-film-done`, src/ui/film-cut.ts): the map is already showing then.
 *
 * Settling is a timing choice, not a measurement: the engine's fade off a
 * film (CLIP_FADE_MS, 200 ms) and a little over.
 */

const PLAYING = '.cliplayer[data-running]:not(.rh-film-done), .cliplayer[data-waiting]'
/** How long presses stay locked after the film has gone: its fade out, and a breath. */
const SETTLE_MS = 350

const EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'contextmenu',
  'touchstart',
  'touchmove',
  'touchend',
  'wheel',
  'keydown',
  'keyup',
] as const

let lockedUntil = 0

function locked() {
  if (document.querySelector(PLAYING)) {
    lockedUntil = performance.now() + SETTLE_MS
    return true
  }
  return performance.now() < lockedUntil
}

function swallow(event: Event) {
  // Only the visitor's own: the map's own steps (src/ui/zoom-steps.ts, open-closer.ts) are wheel events this page sends, and must land under the film.
  if (!event.isTrusted || !locked()) return
  event.stopPropagation()
  if (event.cancelable) event.preventDefault()
}

export function startFilmLock() {
  for (const name of EVENTS) window.addEventListener(name, swallow, { capture: true, passive: false })
  // A film that ends with nothing pressed still holds the lock for its settling time, from its end.
  let playing = false
  new MutationObserver(() => {
    const now = document.querySelector(PLAYING) !== null
    if (playing && !now) lockedUntil = performance.now() + SETTLE_MS
    playing = now
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-running', 'data-waiting', 'class'], childList: true })
}
