import { compose as composeProject, asProjectData } from 'map-engine/core'
import type { AssetManifest, Composition, Frames, LayerAssets, UiKit } from 'map-engine/core'
import { redHillsMap } from '@project/index.ts'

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
export const project = asProjectData({
  ...redHillsMap,
  frames: redHillsMap.frames as Frames,
  assets: redHillsMap.assets as AssetManifest,
  layerAssets: redHillsMap.layerAssets as LayerAssets,
})

export type { Composition }

export const compose = (
  locale?: string,
  data = project,
  ui: Partial<UiKit> = {},
): Composition => composeProject(locale, data, ui)
