import type { MapConfig } from 'map-engine/config'
import { redHillsMapDelivery } from './project/delivery.ts'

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
}

export default config
