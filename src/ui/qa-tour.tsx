import { createRoot, type Root } from 'react-dom/client'
import { TourDoor } from 'map-engine/tour'
import { tourModelOf } from '@project/tour.ts'
import buildings from '@project/data/buildings.json' with { type: 'json' }
import { tour } from '../tour.ts'
import { currentLabel } from './words.ts'

/**
 * The 3D tour opened for an Opet QA test session (2026-12-22), by the model's id —
 * what the tour's settings key it by, and what Opet QA's Probe lists. Called only
 * when the Probe asks for a tour, never for a visitor. It is in the start-up code
 * on purpose: by `import()` it split the start-up code in two and cost every
 * visitor 1.5 KB more than these few lines (2026-12-22).
 *
 * It is the engine's own tour, as a building's card opens it (src/ui/UnitCard.tsx),
 * on its own root over the map. Its title is the first building that shows that
 * model, in the visitor's language.
 */
const tourFiles = () => import('../tour-files.ts').then((file) => file.tourFile)

type Record = { id: string; nameKey: string; typeId?: string }

function titleOf(model: string): string {
  const shown = (buildings.buildings as Record[]).find(({ id, typeId }) => (tourModelOf[id] ?? typeId) === model)
  const label = currentLabel()
  return shown && label ? label(shown.nameKey) : ''
}

let root: Root | undefined
let holder: HTMLElement | undefined

function close() {
  root?.unmount()
  holder?.remove()
  root = undefined
  holder = undefined
}

export function openQaTour(model: string): void {
  close()
  holder = document.createElement('div')
  holder.setAttribute('data-rh-own', '')
  document.body.append(holder)
  root = createRoot(holder)
  root.render(<TourDoor tour={tour} building={model} title={titleOf(model)} files={tourFiles} onClose={close} />)
}
