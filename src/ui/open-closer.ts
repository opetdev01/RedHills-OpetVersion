import layerAssets from '../../project/data/layer-assets.json' with { type: 'json' }
import { atOpening, toOpening, watchAltitude } from './zoom-steps.ts'

/**
 * The Location page opens two steps closer (level 2), on the site (Nour, 2026-11-24; the
 * user, 2026-11-26: "default zooming for the basemap, lock it after intro"). The
 * visitor may zoom out from there to the whole picture (the user, 2026-11-29).
 *
 * The engine always opens a page on its whole picture (its `homeView`; no
 * setting chooses another), so on every arrival at the Region the map is taken
 * to its opening stop in src/ui/zoom-steps.ts — level 2 — about the middle of the
 * site: the middle of the box `npm run layers` measured round the site's
 * outline, placed by the outline's own picture on the map, which spans the
 * whole region. That picture is there under the intro, where the drawn outline
 * is not yet, so the step is done while the intro still covers the map and
 * Start shows it already there (the user, 2026-11-29). Nothing here is a
 * coordinate.
 */

const REGION = 'region'
const SITE_LAYER = 'L1.1-site-outline'
/** The outline's picture on the map: as wide and tall as the whole region. */
const SITE_PICTURE = `img.layerstack__layer[src*="${SITE_LAYER}"]`
/** The box round the site, in the region's own pixels, as measured. */
const SITE_BOX = (layerAssets as unknown as Record<string, { target?: { x: number; y: number; width: number; height: number } }>)[SITE_LAYER]?.target

/** Where the middle of the site is on the screen now; absent until the map is there to read. */
function siteMiddle(): { x: number; y: number } | undefined {
  const picture = document.querySelector<HTMLImageElement>(SITE_PICTURE)
  if (!SITE_BOX || !picture?.naturalWidth) return undefined
  const box = picture.getBoundingClientRect()
  if (!(box.width > 0)) return undefined
  const scale = box.width / picture.naturalWidth
  return { x: box.x + (SITE_BOX.x + SITE_BOX.width / 2) * scale, y: box.y + (SITE_BOX.y + SITE_BOX.height / 2) * scale }
}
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
  const middle = siteMiddle()
  const ready = middle !== undefined && toOpening(middle)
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
