import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, applyDocumentLocale, createLanguageChoice, loadLanguage, readPublished, visitBroker } from 'map-engine'
import { beaconAnalytics, browserBeacon } from 'map-engine/adapters/beacon-analytics'
import { qaDoor } from 'map-engine/qa'
import { tour } from './tour.ts'
import { openQaTour } from './ui/qa-tour.tsx'
import './index.css'
import { compose, project } from './composition.ts'
import { stopZoomBounce } from './ui/no-bounce.ts'
// Before any map is made: a pinch stops at the zoom floor (2026-12-03).
stopZoomBounce()
import { startRegionEdge } from './ui/region-edge.ts'
// Before any map is made: on a phone, the region stops at its opening view's right edge (2026-12-03).
startRegionEdge()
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
import { startPlanFlatNames } from './ui/plan-flat-names.ts'
import { startPlansTourButton } from './ui/plans-tour-button.ts'
import { startSiteHit } from './ui/site-hit.ts'
import { startSiteArt } from './ui/site-art.ts'
import { startPlaceLines } from './ui/place-lines.ts'
import { startBeachName } from './ui/beach-name.ts'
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
// Each flat's name on the plans where the engine drew its number alone (Nour, 2026-12-01).
startPlanFlatNames()
// A button from the floor plans to the building's 3D tour (Nour, 2026-12-01).
startPlansTourButton()
// On Location the site takes the pointer on its shape and the wordmark only (Nour, 2026-12-01).
startSiteHit()
// On Location the wordmark and the site drawn sharp, in a layer of their own over the map (Nour, 2026-12-06).
startSiteArt()
// Location's places: a dot, a dashed line and a circle that opens into the card (Nour, 2026-12-20).
startPlaceLines()
// The beach's name along the shore on Location (Nour, 2026-12-20).
startBeachName()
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
 * Opet QA's test sessions on real phones (2026-12-22, as West Gate's): a tester
 * scans a QR code from a Run, and Opet QA's Probe walks this map on the phone.
 * For every visitor the door only looks for `#qa=` in the address and stops:
 * nothing is loaded and nothing is sent. The key is Opet QA's public key (it can
 * check a code and cannot make one), so it is safe to publish.
 * The 3D tour is handed to it by model, as the tour's settings key it
 * (project/tour.ts); src/ui/qa-tour.tsx opens one, only when the Probe asks.
 */
const qa = qaDoor({
  origin: 'https://opet-qa.vercel.app',
  publicKey: { kty: 'EC', crv: 'P-256', x: 'Ub9ZwCu7wf6-wAGSZW1H9KoNI6iRJk-A65zdXWU9gr8', y: 'BzdFSJhuh4U_HyTLdHmD4xxlofziGDUD_aQO-BkSJOU' },
  tour: {
    buildings: Object.keys(tour.buildings),
    open: openQaTour,
  },
})

/*
 * No `availability` is handed to the map, nor asked for (the client, 2026-12-14): the
 * links go to clients and brokers, who must not see what is for sale.
 */
const draw = () => {
  root.render(
    <StrictMode>
      <App {...composition} analytics={analytics} language={language} qa={qa} />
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

draw()
