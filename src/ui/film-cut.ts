/**
 * The step from the intro to the Location page (Nour, 2026-11-23: "fit it to
 * the new design"; the user, 2026-11-29: no fade from an empty map to ours).
 *
 * The film played after Start (`after-start`) is the waves from the intro
 * turning, from about 0.6 s to 1.4 s, into the region's whole picture with
 * nothing on it, which it then holds to its end (read from the film's own
 * pictures: none changes after 1.4 s). That bare picture faded into the real
 * map — closer in (level 2) and with its places on — and the visitor saw an
 * empty map and then ours. So the film fades away while it is still the waves,
 * at `CUT_AT`, straight onto the map; and never before the map has taken its
 * opening step (src/ui/open-closer.ts, `data-rh-settling`), so what shows
 * through is the map as it will stay. A slow map lets the film run on and
 * fade later, at worst over its bare picture as before. Its source is not in
 * this folder, so it cannot be re-cut here. The moment is a timing choice,
 * not a measurement.
 *
 * As it fades, the page's own controls come in (`rh-chrome-in` on the
 * document, src/theme/red-hills.css): the logo and the pages, the airport's
 * card, the language, the map's buttons, then the places.
 *
 * When the film is re-made from the map in the new design, delete this file
 * and its start in src/main.tsx.
 */

/** How far into the film it fades: the waves, before they turn into the bare map. */
const CUT_AT = 0.6

/**
 * The film has reached its moment, and the map under it has taken its opening
 * step and faded fully back in (src/index.css): fading the film over a map
 * still fading in let the page's dark backdrop show through both.
 */
function timeToCut(film: HTMLVideoElement) {
  if (film.currentTime < CUT_AT || document.documentElement.hasAttribute('data-rh-settling')) return false
  const pane = document.querySelector<HTMLElement>('#root .mapview .leaflet-map-pane')
  return !pane || getComputedStyle(pane).opacity === '1'
}

function cut(film: HTMLVideoElement) {
  film.parentElement?.classList.add('rh-film-done')
  // While the intro fades onto the bare map (src/ui/intro-fade.ts), that brings the controls in once it is done.
  if (!document.documentElement.hasAttribute('data-rh-intro-fade')) document.documentElement.classList.add('rh-chrome-in')
}

function watch(film: HTMLVideoElement) {
  const player = film.parentElement
  if (!player) return
  const check = () => {
    if (!timeToCut(film)) {
      if (!film.paused && !film.ended) requestAnimationFrame(check)
      return
    }
    cut(film)
  }
  requestAnimationFrame(check)
}

/**
 * Only the film after Start is cut (2026-11-24). Every other film — the turns
 * between the masterplan's views — plays whole, and shows: the films share one
 * layer, so the cut is taken off it again as soon as any other film plays.
 * Before, the cut stayed on the layer and every later film played unseen.
 */
const afterStart = (film: EventTarget | null): film is HTMLVideoElement =>
  film instanceof HTMLVideoElement && film.classList.contains('cliplayer__film') && (film.dataset.film ?? '').includes('after-start')

const otherFilm = (film: EventTarget | null): film is HTMLVideoElement =>
  film instanceof HTMLVideoElement && film.classList.contains('cliplayer__film') && !afterStart(film)

/** Watch the film the page plays after Start. */
export function startFilmCut() {
  document.addEventListener(
    'playing',
    (event) => {
      const film = event.target
      if (afterStart(film)) watch(film)
      else if (otherFilm(film)) film.parentElement?.classList.remove('rh-film-done')
    },
    true,
  )
  // A hidden tab pauses the frames above; the film's own clock still reaches the moment.
  document.addEventListener(
    'timeupdate',
    (event) => {
      const film = event.target
      if (!afterStart(film)) return
      if (timeToCut(film)) cut(film)
    },
    true,
  )
}
