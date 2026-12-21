import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }

/**
 * A building's floor plans fetched before its 3D model (the user, 2026-12-20). Both are
 * made ready while the building's card shows, but the model (about 22 MB on a PC)
 * took the whole line: on the live map the first plan's picture, under 0.2 MB, came 35 to
 * 60 seconds after its floor was opened. So the plans' pictures come first, and the model
 * only once they are in. A picture that fails holds nothing back: the plans ask again.
 */
type Copy = { readonly path: string }
type Plans = Readonly<Record<string, { floors: readonly { plan?: { desktop: Copy; phone: Copy } }[] }>>

/** A phone's width, as the engine's plans screen tells one: it opens on the lighter copies. */
const PHONE = '(max-width: 640px)'
const asked = new Map<string, Promise<void>>()

function fetched(path: string): Promise<void> {
  return new Promise((done) => {
    const picture = new Image()
    picture.onload = picture.onerror = () => done()
    picture.src = path
  })
}

/** Settles when every floor's picture of this building has come; at once for a building with no plans. */
export function plansReady(building: string): Promise<void> {
  const before = asked.get(building)
  if (before) return before
  const copy = window.matchMedia(PHONE).matches ? 'phone' : 'desktop'
  const paths = ((floorPlans as unknown as Plans)[building]?.floors ?? []).flatMap(({ plan }) => (plan ? [plan[copy].path] : []))
  // The floor the plans open on, the lowest, before the rest: together they shared the line and each came late.
  const [first, ...rest] = [...new Set(paths)]
  const all = (first === undefined ? Promise.resolve() : fetched(first)).then(() => Promise.all(rest.map(fetched))).then(() => undefined)
  asked.set(building, all)
  return all
}

/** Whether the visitor's browser asks for less data: then nothing is fetched before it is asked for. */
export const savingData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
