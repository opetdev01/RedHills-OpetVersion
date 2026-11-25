import type { MapConfig } from 'map-engine/config'
import { CLIENT_BUILDINGS, redHillsBuildings, redHillsFloorPlans, redHillsMapDelivery } from './project/delivery.ts'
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
  /* The client's floor plans of B01, B02, B03, B04 and B08 (`npm run scenes`). */
  floorPlans: redHillsFloorPlans,
  /*
   * What is for sale (2026-11-24): the sales sheet's building names against the
   * map's buildings. Only the five whose flats were delivered are for sale;
   * the sheet has a row for every flat on their plans. Prices are not shown.
   */
  availability: {
    buildings: { B01: CLIENT_BUILDINGS.b01, B02: CLIENT_BUILDINGS.b02, B03: CLIENT_BUILDINGS.b03, B04: CLIENT_BUILDINGS.b04, B08: CLIENT_BUILDINGS.b08 },
    prices: 'hidden',
  },
}

export default config
