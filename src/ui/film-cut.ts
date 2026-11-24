/**
 * The step from the intro to the Location page (Nour, 2026-11-23: "fit it to
 * the new design").
 *
 * The film played after Start (`after-start`) ends on the region's opening
 * view and then fades in the place names as they used to look — grey capsules
 * of the old design — in its last moments. Its source is not in this folder,
 * so it cannot be re-cut here: instead the film fades away just before those
 * names appear, onto the map itself, already at that same view. The moment
 * is the film's own (`CUT_BEFORE_END` before its end, read from the playing
 * film) and is a timing choice, not a measurement.
 *
 * As it fades, the page's own controls come in (`rh-chrome-in` on the
 * document, src/theme/red-hills.css): the logo and the pages, the airport's
 * card, the language, the map's buttons, then the places.
 *
 * When the film is re-made from the map in the new design, delete this file
 * and its start in src/main.tsx.
 */

/** How long before the film's end it fades: its old names come in during these last seconds. */
const CUT_BEFORE_END = 1.5

function watch(film: HTMLVideoElement) {
  const player = film.parentElement
  if (!player) return
  const check = () => {
    if (!Number.isFinite(film.duration) || film.currentTime < film.duration - CUT_BEFORE_END) {
      if (!film.paused && !film.ended) requestAnimationFrame(check)
      return
    }
    player.classList.add('rh-film-done')
    document.documentElement.classList.add('rh-chrome-in')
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
      if (Number.isFinite(film.duration) && film.currentTime >= film.duration - CUT_BEFORE_END) {
        film.parentElement?.classList.add('rh-film-done')
        document.documentElement.classList.add('rh-chrome-in')
      }
    },
    true,
  )
}
