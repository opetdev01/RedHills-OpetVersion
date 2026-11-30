/**
 * The intro's film when the phone will not play it by itself (Nour, 2026-11-30: a big
 * play button over the intro on her iPhone).
 *
 * The film is muted and asked to play at once, but an iPhone in Low Power Mode plays
 * no film until the visitor touches the page, and draws its own play button over it.
 * That button is hidden (red-hills.css): the film's still picture stands in its place,
 * and the first touch anywhere on the intro starts the film.
 */

const FILM = '.intro__picture'

export function startIntroPlay() {
  document.addEventListener(
    'pointerdown',
    () => {
      const film = document.querySelector<HTMLVideoElement>(FILM)
      if (film?.paused) void film.play().catch(() => undefined)
    },
    { capture: true, passive: true },
  )
}
