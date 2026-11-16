import type { MapConfig } from 'map-engine/config'
import { redHillsBuildings, redHillsMapDelivery } from './project/delivery.ts'
import { redHillsMapPresentation } from './project/presentation.ts'

/**
 * What the asset commands need to know about this project.
 *
 * Found from the directory the commands are run in, which is this one. Paths
 * default to `assets/source`, `assets/layers`, `assets/buildings`, `public`
 * and `project/data`; override any of them under `paths`.
 *
 * Declared as `MapConfig` rather than checked with `satisfies`: the refresh
 * job reads `config.availability`, which only the declared type has.
 */
const config: MapConfig = {
  delivery: redHillsMapDelivery,
  presentation: redHillsMapPresentation,
  /* Phase 01's buildings, on all three masterplan views (`npm run buildings`). */
  buildings: redHillsBuildings,
  /* Each road grows from the centre of the site outline, traced along its own line. */
  reveals: Object.fromEntries(
    redHillsMapPresentation.reveals.layers.map((id) => [id, { centreOf: redHillsMapPresentation.reveals.from }]),
  ),
  traceReveals: true,
}

export default config
