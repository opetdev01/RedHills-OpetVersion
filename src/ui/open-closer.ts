import { atOpening, toOpening, watchAltitude } from './zoom-steps.ts'

/**
 * The Location page opens two steps closer (level 2), on the site (Nour, 2026-11-24; the
 * user, 2026-11-26: "default zooming for the basemap, lock it after intro"). The
 * visitor may zoom out from there to the whole picture (the user, 2026-11-29).
 *
 * The engine always opens a page on its whole picture (its `homeView`; no
 * setting chooses another), so on every arrival at the Region the map is taken
 * to its opening stop in src/ui/zoom-steps.ts — level 2 — about the middle of the
 * site, read from the site's own outline on the map. It is done as soon as the
 * map can be read, while the intro or the film still covers it, so the visitor
 * finds it already there rather than watching it zoom. Nothing here is a
 * coordinate.
 */

const REGION = 'region'
const SITE = ".layer-way[data-layer='L1.1-site-outline']"
/** How often to look again while the map is not there to read yet. */
const RETRY_MS = 120
/** How long to keep looking before giving up on this arrival. */
const GIVE_UP_MS = 15000
/** The longest the map stays out of sight waiting for the step to land. */
const LAND_MS = 2000

/*
 * Back from the masterplan no film covers the map, so it is kept out of sight
 * (src/index.css, html[data-rh-settling]) while it steps in, and fades in there.
 */
const settling = (on: boolean) => {
  if (on) document.documentElement.dataset["rhSettling"] = ""
  else delete document.documentElement.dataset["rhSettling"]
}

let pending: number | undefined

function stepIn(since: number) {
  pending = undefined
  const site = document.querySelector<HTMLElement>(SITE)?.getBoundingClientRect()
  const ready = site && site.width > 0 && toOpening({ x: site.x + site.width / 2, y: site.y + site.height / 2 })
  if (ready) landed(performance.now())
  else if (performance.now() - since < GIVE_UP_MS) pending = window.setTimeout(() => stepIn(since), RETRY_MS)
  else settling(false)
}

/** Shows the map again once the step has landed (it can start a moment late), or after LAND_MS. */
function landed(since: number) {
  pending = undefined
  if (atOpening() || performance.now() - since > LAND_MS) settling(false)
  else pending = window.setTimeout(() => landed(since), RETRY_MS / 2)
}

export function startOpenCloser() {
  watchAltitude((id) => {
    if (pending !== undefined) window.clearTimeout(pending)
    pending = undefined
    settling(id === REGION)
    if (id === REGION) stepIn(performance.now())
  })
}
