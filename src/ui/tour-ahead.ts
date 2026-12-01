/**
 * The 3D tour, ready before it is asked for ("Red Hills map: what to fix", 2026-12-01:
 * a tour took about 30 seconds to open — 2.5 MB of code, and only then the model,
 * 22 MB on a computer).
 *
 * Once the visitor is on the masterplan and its turn films are in, the tour's code
 * is fetched quietly; and once a building's card is open, the model of its type —
 * the phone's lighter model on a phone (src/tour-files.ts). Pressed before then,
 * the code and the model are asked for together at the press, not one after the
 * other. Nothing is fetched ahead on a slow line or where the visitor asked to save
 * data; a press there still asks for both at once.
 *
 * The model is the very address the tour reads, and the host keeps it for good
 * (vercel.json), so the tour finds it already here. The code is the very module the
 * engine's tour door loads (`@engine-tour-view`, vite.config.ts), so the build
 * makes one file of it and the door finds it already run.
 *
 * **A stopgap, from outside the engine.** The engine's tour has no setting to fetch
 * ahead, and loads its model only after its code. When it gains one, this file and
 * the alias go, and that setting replaces them.
 */

/** The turn films that lead away from the masterplan's first view: two of them. */
const FILMS = /\/clips\/masterplan-\d-to-\d-/
const FILMS_BEFORE = 2

type Connection = { saveData?: boolean; effectiveType?: string }

/** A line fast enough, and a visitor who has not asked to save data. */
function roomy(): boolean {
  const line = (navigator as Navigator & { connection?: Connection }).connection
  if (!line) return true
  return !line.saveData && (line.effectiveType === undefined || line.effectiveType === '4g')
}

let filmsIn = false
let wanted: string | undefined
let code: Promise<unknown> | undefined
const models = new Map<string, Promise<void>>()

function fetchCode() {
  code ??= Promise.all([import('@engine-tour-view'), import('../tour-files.ts')]).catch(() => {
    code = undefined
  })
  return code
}

/** A type's model (and the base it stands on), into the browser's store: the bytes are not kept here. */
function fetchModel(type: string, priority: RequestPriority) {
  const known = models.get(type)
  if (known) return known
  const asked = import('../tour-files.ts').then(async ({ tourFile }) => {
    const files = [tourFile(`${type}/scene.spz`) ?? tourFile(`${type}/scene.sog`), tourFile(`${type}/plane.json`)]
    await Promise.all(
      files.flatMap((url) => (url ? [fetch(url, { priority }).then((answer) => answer.blob()).then(() => undefined)] : [])),
    )
  })
  const kept = asked.catch(() => {
    models.delete(type)
  })
  models.set(type, kept)
  return kept
}

function ahead() {
  if (!filmsIn || !roomy()) return
  void fetchCode()
  if (wanted) void fetchModel(wanted, 'low')
}

/** A building's card is open, and its type has a tour. */
export function tourCardShown(type: string) {
  wanted = type
  ahead()
}

/** The tour was pressed: its code and its model, together, now. */
export function tourPressed(type: string) {
  void fetchCode()
  void fetchModel(type, 'high')
}

export function startTourAhead() {
  if (typeof PerformanceObserver === 'undefined') return
  let films = 0
  const seen = (entries: PerformanceEntryList) => {
    for (const entry of entries) if (FILMS.test(entry.name)) films++
    if (!filmsIn && films >= FILMS_BEFORE) {
      filmsIn = true
      observer.disconnect()
      // When the page has a moment, so nothing the visitor is waiting on is slowed.
      const idle = (window as Window & { requestIdleCallback?: (run: () => void) => void }).requestIdleCallback
      if (idle) idle(ahead)
      else window.setTimeout(ahead, 500)
    }
  }
  const observer = new PerformanceObserver((list) => seen(list.getEntries()))
  observer.observe({ type: 'resource', buffered: true })
}
