import wordArt from './site-logo-word.svg?raw'
import baseArt from './site-logo-base.svg?raw'
import { onPage } from './page-watch.ts'

/**
 * On Location, the site answers the pointer only on its own shape and on the wordmark
 * (Nour, 2026-12-01: the hover reached far from the site). The wordmark is drawn as one
 * picture whose box also holds the empty room down to the site, and the whole box took
 * the pointer.
 *
 * So the site's button is given two shapes it can be pointed at, drawn unseen in the
 * places the wordmark and the site already stand (the --logo-* and --base-* boxes,
 * site-logo.css and site-logo-base.css): the wordmark's letters, from its own picture,
 * thickened a little so the gaps between them count, and the site's outline, from its
 * own small picture. red-hills.css lets only these take the pointer on a wide screen;
 * a press on either still presses the site's button, as before.
 */
const SITE = ".layer-way[data-layer='L1.1-site-outline']"
const HIT = 'rh-site-hit'

/** The picture's viewBox and the shapes in it to be pointed at, as unseen inline SVG. */
function shapes(art: string, pick: (doc: Document) => Element[]): string {
  const doc = new DOMParser().parseFromString(art, 'image/svg+xml')
  const box = doc.documentElement.getAttribute('viewBox') ?? ''
  const parts = pick(doc).map((part) => `<path d="${part.getAttribute('d') ?? ''}"/>`).join('')
  return `<svg viewBox="${box}" preserveAspectRatio="none" aria-hidden="true">${parts}</svg>`
}

let markup: string | undefined
function hitMarkup() {
  markup ??=
    `<span class="${HIT}__word">${shapes(wordArt, (doc) => [...doc.querySelectorAll('path[fill]')])}</span>` +
    // The site's outline: the shape its picture fills (kept in its defs, used by reference).
    `<span class="${HIT}__site">${shapes(baseArt, (doc) => [...doc.querySelectorAll('defs path[id]')])}</span>`
  return markup
}

function paint() {
  const bare = [...document.querySelectorAll<HTMLElement>(SITE)].filter((site) => !site.querySelector(`:scope > .${HIT}`))
  if (bare.length === 0) return
  return () => {
    for (const site of bare) {
      const hit = document.createElement('span')
      hit.className = HIT
      hit.setAttribute('aria-hidden', 'true')
      hit.setAttribute('data-rh-own', '')
      hit.innerHTML = hitMarkup()
      site.append(hit)
    }
  }
}

/** Only while the site's button is on the page. */
export function startSiteHit() {
  onPage(SITE, paint)
}
