import { onPage } from './page-watch.ts'

/**
 * One loading look for the whole map (Nour, 2026-12-02: "use the Ripple for the loading,
 * and make the loading screens one look"): two rings spreading out from the middle and
 * fading, one half a beat behind the other, in the page's blue. Drawn by the drawing
 * itself (SVG <animate>), so it needs nothing loaded and runs before the page's styles.
 *
 * It stands in for the engine's own waits, from outside it:
 *  - the page itself, before the map is drawn (index.html carries the same rings);
 *  - the 3D tour's "Loading…" card and its bar (.building-tour__status);
 *  - the turning building's bar of pictures arriving (.spin-view__loading).
 * The engine's words stay for screen readers (they are its role="status"); only the
 * rings are seen. A tour that failed keeps its words, seen. Sizes and colours are in
 * red-hills.css (.rh-ripple).
 */
const RING = (delay: string) =>
  `<circle cx="22" cy="22" r="1">` +
  `<animate attributeName="r" begin="${delay}" calcMode="spline" dur="1.8s" keySplines="0.165, 0.84, 0.44, 1" keyTimes="0; 1" repeatCount="indefinite" values="1; 20"/>` +
  `<animate attributeName="stroke-opacity" begin="${delay}" calcMode="spline" dur="1.8s" keySplines="0.3, 0.61, 0.355, 1" keyTimes="0; 1" repeatCount="indefinite" values="1; 0"/>` +
  `</circle>`

export const RIPPLE =
  `<svg class="rh-ripple" data-rh-own="" viewBox="0 0 44 44" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">` +
  `<g fill="none" fill-rule="evenodd" stroke-width="2">${RING('0s')}${RING('-0.9s')}</g></svg>`

/** The engine's waits that take the rings, and where in each they go. */
const WAITS = ['.building-tour__status:has(.building-tour__bar)', '.spin-view__loading']

function paint() {
  const bare = [...document.querySelectorAll<HTMLElement>(WAITS.join(', '))].filter((wait) => !wait.querySelector(':scope > .rh-ripple'))
  if (bare.length === 0) return
  return () => {
    for (const wait of bare) wait.insertAdjacentHTML('afterbegin', RIPPLE)
  }
}

/** On the page's one watch (src/ui/page-watch.ts), only while one of the waits is on the page. */
export function startLoadingLook() {
  onPage(WAITS.join(', '), paint)
}
