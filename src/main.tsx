import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, applyDocumentLocale, createLanguageChoice, loadLanguage, readPublished, visitBroker } from 'map-engine'
import { blobSnapshotStore } from 'map-engine/adapters/blob-snapshot-store'
import { beaconAnalytics, browserBeacon } from 'map-engine/adapters/beacon-analytics'
import type { AvailabilitySnapshot } from 'map-engine/core'
import './index.css'
import { compose, project } from './composition.ts'
import { stopZoomBounce } from './ui/no-bounce.ts'
// Before any map is made: a pinch stops at the zoom floor (2026-12-03).
stopZoomBounce()
import { startRegionEdge } from './ui/region-edge.ts'
import { setSalesNow, startBlocked } from './ui/sales-now.ts'
// Before any map is made: on a phone, the region stops at its opening view's right edge (2026-12-03).
startRegionEdge()
import inventory from '@project/inventory-snapshot.json' with { type: 'json' }
// Red Hills shapes and sea, after every other stylesheet.
import './theme/red-hills.css'
import './ui/motion.css'
import { startSea } from './ui/sea.ts'
import { startMarkScale } from './ui/mark-scale.ts'
import { startZoomOnChoose } from './ui/zoom-on-choose.ts'
import { startBadgeScale } from './ui/badge-scale.ts'
import { startLabelLift } from './ui/label-lift.ts'
import { startFilmCut } from './ui/film-cut.ts'
import { startFilmLock } from './ui/film-lock.ts'
import { startFilmClock } from './ui/film-clock.ts'
import { startOpenCloser } from './ui/open-closer.ts'
import { startPlanStill } from './ui/plan-still.ts'
import { startPlanLayout } from './ui/plan-layout.ts'
import { startLanguageMenu } from './ui/language-menu.ts'
import { startPlaceSheet } from './ui/place-sheet.ts'
import { startSheetDrag } from './ui/sheet-drag.ts'
import { startBadgeOverlay } from './ui/badge-overlay.ts'
import { startOneCard } from './ui/one-card.ts'
import { startScrollHint } from './ui/scroll-hint.ts'
import { startIntroPlay } from './ui/intro-play.ts'
import { startPanBounds } from './ui/pan-bounds.ts'
import { startChooseNudge } from './ui/choose-nudge.ts'
import { startPanoramaWalk } from './ui/panorama-walk.ts'
import { startInteriorMap } from './ui/interior-map.ts'
import { startMinimapTip } from './ui/minimap-tip.ts'
import { startPlanFade } from './ui/plan-fade.ts'
import { startPlanLabelSpot } from './ui/plan-label-spot.ts'
import { startPlanStatusWord } from './ui/plan-status-word.ts'
import { startPlansTourButton } from './ui/plans-tour-button.ts'
import { startSiteHit } from './ui/site-hit.ts'
import { startSiteArt } from './ui/site-art.ts'
import { startIntroFade } from './ui/intro-fade.ts'
import { startPlanFlatZoom } from './ui/plan-flat-zoom.ts'
import { startRoadThicken } from './ui/road-thicken.ts'
import { startLoadingLook } from './ui/ripple.ts'
import { startTouchRoom } from './ui/touch-room.ts'

/* Water rings where a visitor presses a button. */
startSea()
/* Place marks that grow and shrink with the map, as their roads do. */
startMarkScale()
/* Choosing a place zooms in one step on it (the user, 2026-11-29). */
startZoomOnChoose()
/* Every building's status badge one size on the screen. */
startBadgeScale()
startLabelLift()
startFilmCut()
/* No press reaches the map while a film plays, until the picture settles (the user, 2026-11-29). */
startFilmLock()
/* A film played backwards drawn on the page's clock, not the hidden film's (stopgap, the user, 2026-11-29). */
startFilmClock()
/* The Location page opens one step in, on the site (the user, 2026-11-26). */
startOpenCloser()
/* A pressed flat brought close on the floor plans. */
startPlanStill()
/* The floor plans in two columns on a wide screen: the stylesheet is told how tall the filter and the card come out. */
startPlanLayout()
// The language as a globe and a small list on a phone (Nour, 2026-11-29).
startLanguageMenu()
// The chosen place as a sheet from the bottom on a phone (Nour, 2026-11-29, direction A).
startPlaceSheet()
// The big sheets move up and down under the finger on a phone (Nour, 2026-11-30).
startSheetDrag()
// The buildings' badges drawn beside the map's picture on a phone, where Safari draws them wrong (Nour, 2026-11-30).
startBadgeOverlay()
// One card at a time on a phone: opening one closes the others (Nour, 2026-11-30).
startOneCard()
// A scroll line under the rows of floors on a phone, so a visitor sees they slide (Nour, 2026-11-30).
startScrollHint()
// The intro's film starts on the first touch where the phone would not start it alone (Nour, 2026-11-30).
startIntroPlay()
// Zoomed in on the masterplan, only the picture it opened on can be reached (stopgap, the user, 2026-12-01).
startPanBounds()
// A building chosen on the masterplan: a very slight zoom about it, on every screen (stopgap, the user, 2026-12-01).
startChooseNudge()
// Inside a 360° panorama, spots on the ground that walk to the others (stopgap, the user, 2026-12-01).
startPanoramaWalk()
// Inside a flat's interior 360°, a small map of the flat to move between its rooms (stopgap, the user, 2026-12-03).
startInteriorMap()
// A point of either small map, under the pointer: its name in a small note (the user, 2026-12-03).
startMinimapTip()

// Only the plans' filter's flats show; the rest of the plan, stairs and corridors too, fades (Nour, 2026-12-01).
startPlanFade()
// Each flat's name in a fairly empty spot of its flat, off the plan's lines (Nour, 2026-12-01).
startPlanLabelSpot()
// A flat's status in its name while the pointer is on it (Nour, 2026-12-01).
startPlanStatusWord()
// A button from the floor plans to the building's 3D tour (Nour, 2026-12-01).
startPlansTourButton()
// On Location the site takes the pointer on its shape and the wordmark only (Nour, 2026-12-01).
startSiteHit()
// On Location the wordmark and the site drawn sharp, in a layer of their own over the map (Nour, 2026-12-06).
startSiteArt()
// A light passage from the intro to Location (Nour, 2026-12-01).
startIntroFade()
// A flat pressed on the plans: a little closer to it, or the plan glides to it when zoomed in (stopgap, the user, 2026-12-02).
startPlanFlatZoom()
// A place's road keeps its weight as the map zooms out (Nour, 2026-12-02).
startRoadThicken()
// One loading look, the ripple, wherever the map waits (Nour, 2026-12-02).
startLoadingLook()
// Touch areas of close-set buttons reach halfway to the next, never over it (2026-12-03).
startTouchRoom()


const container = document.getElementById('root')

if (!container) throw new Error('Root container is missing from the document')

/*
 * The visitor's language: the link's (?lang=), then the one chosen earlier in
 * this visit, then the browser's, among those this project offers — else its
 * own. The map shows a control to switch when it offers more than one.
 */
const offered = compose()
const language = createLanguageChoice(offered.languages, offered.project.defaultLocale)
/*
 * Its words first (2026-10-15): a language other than the default is loaded
 * when a visitor reads in it, not by every visitor. The page's own loading
 * words show meanwhile. Should it not load, the map opens in the default.
 */
/*
 * And what the project's developer published from the edit version
 * (2026-10-18), read beside the words and laid over them. Nothing published,
 * or no answer within a moment, and the map shows its words as built.
 */
const [first, published] = await Promise.all([
  loadLanguage(project, language.current).catch((error: unknown) => {
    console.error('the "' + language.current + '" words could not be loaded:', error)
    return undefined
  }),
  readPublished('/api/content'),
])
const withEdits = <T extends object>(data: T): T => (published ? { ...data, content: published } : data)
let composition = first ? compose(language.current, withEdits(first)) : compose()

// The document's language, direction and title come from the catalogue, not
// from `index.html` (AD-13).
applyDocumentLocale(document, composition.catalogue)

const root = createRoot(container)

/*
 * What visitors do, sent to this project's receiver (`api/visits.ts`) when
 * `VITE_VISITS_URL` gives its address — `/api/visits` on a deployment that keeps
 * them. Unset, nothing is sent: working on the map on your own machine counts
 * nothing. Each batch names a random visit, made per page load and stored
 * nowhere, so nothing here says who anybody is.
 */
const visitsUrl = import.meta.env['VITE_VISITS_URL']
/*
 * And the broker whose link brought the visit (2026-10-18): `?b=K7Q2`, or the one
 * this device remembers from such a link in the last thirty days. Only the code
 * travels; the visitor sees nothing of it.
 */
const analytics = visitsUrl ? beaconAnalytics({ url: visitsUrl, broker: visitBroker() }, browserBeacon()) : undefined

/*
 * Until the sales sheet is live (2026-11-24, the user: "put the data now"):
 * each flat's status from the client's inventory of 22 November, matched to
 * the plans by the engine's own refresh job (scripts/write-inventory-snapshot.mjs).
 * Shown as of now, because it is the newest word there is — and only while the
 * sheet has published nothing: the sheet's first snapshot replaces it. Delete
 * this, and the file, once the sheet is live.
 */
const fromInventory = (): AvailabilitySnapshot => ({ ...(inventory as AvailabilitySnapshot), generatedAt: new Date().toISOString() })

/* The latest snapshot, kept so a change of language redraws with it. */
let shown: AvailabilitySnapshot | undefined = project.presentation.availability ? fromInventory() : undefined

const draw = (availability: AvailabilitySnapshot | undefined = shown) => {
  shown = availability
  setSalesNow(availability)
  root.render(
    <StrictMode>
      <App {...composition} availability={availability} analytics={analytics} language={language} />
    </StrictMode>,
  )
}

/*
 * Another language: its words loaded, then every word again, and the page
 * turned to read in it — right to left for Arabic. A visitor who chose again
 * while they loaded is shown their latest choice, not this one.
 */
language.subscribe(() => {
  const chosen = language.current
  loadLanguage(project, chosen).then(
    (ready) => {
      if (language.current !== chosen) return
      composition = compose(chosen, withEdits(ready))
      applyDocumentLocale(document, composition.catalogue)
      draw()
    },
    (error: unknown) => console.error('the "' + chosen + '" words could not be loaded:', error),
  )
})

/*
 * Draw immediately, and again if availability arrives.
 *
 * Never awaited before the first render: what is for sale is an extra the map
 * can do without, and a visitor should not wait on the sales desk's snapshot to
 * see the place. If it never arrives, or arrives too old to believe, the map is
 * simply a map.
 */
draw()

/*
 * What is still for sale, from this project's own server (2026-10-14):
 * `api/availability` reads the snapshot from the store with the store's key,
 * so the store stays private, and hands the map only that. Asked for only when
 * the presentation shows availability at all.
 */
if (offered.project.presentation.availability) {
  /*
   * The browser's fetch, bound to the page: the store calls it as its own
   * method, and a browser refuses a fetch called on anything but the window
   * ("Illegal invocation"), so the snapshot was never read (2026-11-24).
   */
  const store = blobSnapshotStore({ url: '/api/availability', key: 'availability.json' }, { fetch: fetch.bind(globalThis) })
  let shown: string | undefined
  // `read` validates what it finds and answers with nothing when there is
  // none or it is malformed, so there is no failure path to handle here.
  const ask = () =>
    void store.read().then((snapshot) => {
      if (snapshot && snapshot.generatedAt !== shown) {
        shown = snapshot.generatedAt
        draw(snapshot)
      }
    })
  ask()
  // And which flats the sheet marks Blocked, which the snapshot calls Reserved (src/ui/sales-now.ts).
  startBlocked()
  /*
   * Asked again every minute while the page is in sight, and as soon as it
   * comes back into sight (2026-11-19): a home sold in the sales sheet shows
   * on a map already open, without a reload. The server answers from the
   * edge's copy, so this costs the store nothing per visitor.
   */
  setInterval(() => {
    if (document.visibilityState === 'visible') ask()
  }, 60_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ask()
  })
}
