import { compose as composeProject, asProjectData } from 'map-engine/core'
import type { AssetManifest, Building, BuildingGroup, Composition, Frames, LayerAssets, UiKit } from 'map-engine/core'
import { redHillsMap } from '@project/index.ts'
import { redHillsMapPresentation } from '@project/presentation.ts'
import { Ladder } from './ui/Ladder.tsx'
import { ViewControls } from './ui/ViewControls.tsx'
import { UnitCard } from './ui/UnitCard.tsx'
import { UnitFilters } from './ui/UnitFilters.tsx'
import { ZoomButtons } from './ui/ZoomButtons.tsx'
import { PlaceTrips } from './ui/PlaceTrips.tsx'
import './ui/PlaceMarks.css'
import './ui/place-pins.css'
import './ui/place-buttons.css'
import './ui/SiteLogo.css'

/**
 * The composition root: the only place the engine meets this project.
 *
 * Everything about *how* a project becomes a running map belongs to the engine.
 * What lives here is which content it runs on and what it draws with.
 *
 * This project draws with the engine's reference controls, so there is no skin
 * to supply yet. Replace one at a time by passing it in `ui` — the rest stay
 * the engine's.
 */
/*
 * The casts are the seam between a checked file and a typed value: a JSON
 * import widens `kind` to `string`. The asset commands validate these files
 * against the engine's schemas when they write them, and asProjectData checks
 * them again at start-up.
 */
const layerAssets = redHillsMap.layerAssets as LayerAssets

/*
 * Where each road grows from: the middle of the site outline as `npm run
 * layers` measured it, so a re-export moves it and nothing is typed (AD-2).
 * An outline the gate refused has no measured region, and then nothing
 * reveals rather than everything growing from a guessed point.
 */
const { from, layers: revealed } = redHillsMapPresentation.reveals
const measured = layerAssets[from]?.target
const revealOrigins = measured
  ? Object.fromEntries(
      revealed.map((id) => [id, { x: measured.x + measured.width / 2, y: measured.y + measured.height / 2 }]),
    )
  : {}

export const project = asProjectData({
  ...redHillsMap,
  frames: redHillsMap.frames as Frames,
  assets: redHillsMap.assets as AssetManifest,
  layerAssets,
  buildings: redHillsMap.buildings as readonly Building[],
  buildingGroups: redHillsMap.buildingGroups as readonly BuildingGroup[],
  presentation: { ...redHillsMap.presentation, revealOrigins },
})

export type { Composition }

/** This project's own controls, over the engine's reference set. */
/**
 * The engine's product-name corner is left empty (2026-11-19): the ladder's
 * first rung already wears the name. It is always on the page, so it carries
 * every place card's drive instead (src/ui/PlaceTrips.tsx).
 */
const NoProductName = PlaceTrips

const redHillsUi: Partial<UiKit> = {
  Ladder,
  ViewControls,
  Zoom: ZoomButtons,
  Shell: NoProductName,
  Index: UnitFilters,
  Selection: UnitCard,
}

export const compose = (
  locale?: string,
  data = project,
  ui: Partial<UiKit> = redHillsUi,
): Composition => composeProject(locale, data, ui)
