import { stopZoomBounce } from './ui/no-bounce.ts'
import { startRegionEdge } from './ui/region-edge.ts'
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
import { onPage } from './ui/page-watch.ts'

/**
 * Everything this project adds to the map beyond the engine — its places'
 * lines, the wordmark on the site, the films' and the plans' behaviour, the
 * phone's sheets — started once for the page. The visitors' map starts it
 * (src/main.tsx), and so does the client's content dashboard for the map it
 * shows beside the names (src/edit.tsx), so that map is the visitors' map.
 */
export function startMapBehaviours(): void {
  // Before any map is made: a pinch stops at the zoom floor (2026-12-03).
  stopZoomBounce()
  // Before any map is made: on a phone, the region stops at its opening view's right edge (2026-12-03).
  startRegionEdge()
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
  // ORIEL, the chat's guide (the user, 2026-12-29): its face and moves, fetched once the chat is on the page.
  let called = false
  onPage('.chat-panel__open', () => {
    if (called) return
    called = true
    void import('./ui/oriel.ts').then(({ startOriel }) => startOriel())
  })
}
