/**
 * From the intro to Location, lightly (Nour, 2026-12-01: "a light step from the intro to
 * the bare base map at the same zoom, and then the pins and everything on it come in
 * smoothly").
 *
 * The engine takes the intro away the moment Start is pressed, and then plays the film
 * after Start (the waves turning into the region) over the map. Instead, as Start is
 * pressed (before the engine hears it):
 *  1. the intro film's frame on screen is laid over the whole page as a picture, and the
 *     page underneath is kept bare (html.rh-bare, red-hills.css): the base map alone, at
 *     the zoom it opens on (src/ui/open-closer.ts steps it there under the intro), with
 *     the film after Start, the places, the site, the controls all out of sight;
 *  2. the picture fades away onto that bare map (BARE_MS);
 *  3. then what lies on the map fades in (html.rh-content-in), and the page's controls
 *     and the pins come in one after another as they did after the film
 *     (html.rh-chrome-in, src/ui/film-cut.ts).
 * With reduced motion asked for, or no frame yet to draw, Start works as it did.
 */
const START = '[data-intro] .intro-start__button'
const FILM = '[data-intro] video.intro__picture'
/** The intro's frame fading onto the bare map. */
const BARE_MS = 1400
/** How long the map's content takes to come in (red-hills.css), and a little over. */
const CONTENT_MS = 1800

const root = document.documentElement

function frameOf(film: HTMLVideoElement): HTMLCanvasElement | undefined {
  if (film.readyState < 2 || film.videoWidth === 0) return undefined
  const box = film.getBoundingClientRect()
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(box.width * ratio)
  canvas.height = Math.round(box.height * ratio)
  const context = canvas.getContext('2d')
  if (!context) return undefined
  // As the film is drawn on screen: covering its box, centred (object-fit: cover).
  const scale = Math.max(canvas.width / film.videoWidth, canvas.height / film.videoHeight)
  const w = film.videoWidth * scale
  const h = film.videoHeight * scale
  try {
    context.drawImage(film, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  } catch {
    return undefined
  }
  canvas.className = 'rh-intro-fade__frame'
  canvas.style.left = `${box.left}px`
  canvas.style.top = `${box.top}px`
  canvas.style.width = `${box.width}px`
  canvas.style.height = `${box.height}px`
  return canvas
}

function contentIn() {
  // The film after Start stays out of sight for good; film-cut.ts no longer brings the controls in.
  document.querySelector('#root .cliplayer')?.classList.add('rh-film-done')
  root.classList.remove('rh-bare')
  root.classList.add('rh-content-in', 'rh-chrome-in')
  delete root.dataset['rhIntroFade']
  // Only this once: the masterplan's map later is not to fade in again.
  setTimeout(() => root.classList.remove('rh-content-in'), CONTENT_MS)
}

function fade() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const film = document.querySelector<HTMLVideoElement>(FILM)
  const frame = film ? frameOf(film) : undefined
  if (!frame) return
  root.dataset['rhIntroFade'] = ''
  root.classList.add('rh-bare')
  root.classList.remove('rh-chrome-in')
  const veil = document.createElement('div')
  veil.className = 'rh-intro-fade'
  veil.setAttribute('aria-hidden', 'true')
  veil.style.setProperty('--rh-intro-fade', `${BARE_MS}ms`)
  veil.append(frame)
  document.body.append(veil)
  // Drawn first as it is, then let go, so the fade runs its whole length.
  void veil.offsetWidth
  veil.classList.add('is-going')
  // Once it has wholly gone (or a little after its time, where the page was out of sight).
  let done = false
  const gone = () => {
    if (done) return
    done = true
    veil.remove()
    contentIn()
  }
  veil.addEventListener('transitionend', (event) => {
    if (event.target === veil && event.propertyName === 'opacity') gone()
  })
  setTimeout(gone, BARE_MS + 300)
}

export function startIntroFade() {
  document.addEventListener(
    'click',
    (event) => {
      if ((event.target as Element | null)?.closest?.(START)) fade()
    },
    true,
  )
}
