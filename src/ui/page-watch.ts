import { Map as LeafletMap } from 'leaflet'

/**
 * One watch over the page for the project's helpers (2026-12-02: the map had got slow
 * on phones; eighteen helpers each watched the whole page and measured on every
 * change anywhere, some on every frame).
 *
 * A helper asks for what it really needs, and is run at most once a frame, together
 * with the others, in two steps: every helper reads first (where things are, how big
 * they are), and only then do they all change the page. So the page is laid out once
 * per frame, never measured, changed and measured again.
 *
 * - `onPage(when, read, attributes)`: the page changed — something added or taken
 *   away, or one of `attributes` changed. Run only while `when` (a selector) is on
 *   the page; `null` for always. Changes inside the project's own parts (marked
 *   `data-rh-own`) are not answered.
 * - `onMap(read)`: a map moved or zoomed, once a frame while it moves, and once when
 *   it settles. Nothing runs while the map is still.
 * - `busyFor(read, ms)`: every frame for a little while after the visitor touched,
 *   dragged, scrolled or zoomed, or something slid on the page, then stops.
 *
 * A read returns what it will write, as a function, or nothing.
 */
export type Read = () => (() => void) | void

type Job = { when: string | null; read: Read; attributes: readonly string[] }

const pageJobs: Job[] = []
const mapJobs: Read[] = []
const busyJobs: { read: Read; ms: number }[] = []

const due = new Set<Read>()
let frame = 0
let busyUntil = 0

function run() {
  frame = 0
  const now = performance.now()
  const reads = [...due]
  due.clear()
  if (now < busyUntil) for (const job of busyJobs) reads.push(job.read)
  const writes: (() => void)[] = []
  for (const read of reads) {
    const write = read()
    if (write) writes.push(write)
  }
  for (const write of writes) write()
  if (performance.now() < busyUntil && busyJobs.length > 0) schedule()
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(run)
}

function ask(read: Read) {
  due.add(read)
  schedule()
}

/** Whether a change came only from the project's own parts. */
const own = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest('[data-rh-own]') != null

let watcher: MutationObserver | undefined
const watchedAttributes = new Set<string>()

function pageChanged(records: MutationRecord[]) {
  const outside = records.filter((r) => !own(r.target) && (r.type !== 'childList' || ![...r.addedNodes, ...r.removedNodes].every(own)))
  if (outside.length === 0) return
  const attributes = new Set(outside.filter((r) => r.type === 'attributes').map((r) => r.attributeName ?? ''))
  const structure = outside.some((r) => r.type === 'childList' || r.type === 'characterData')
  for (const job of pageJobs) {
    if (!structure && !job.attributes.some((name) => attributes.has(name))) continue
    if (job.when && !document.querySelector(job.when)) continue
    ask(job.read)
  }
}

function watch() {
  watcher?.disconnect()
  watcher = new MutationObserver(pageChanged)
  watcher.observe(document.body, {
    subtree: true,
    childList: true,
    ...(watchedAttributes.size > 0 ? { attributes: true, attributeFilter: [...watchedAttributes] } : {}),
  })
}

/** Run `read` when the page changes while `when` is on it; returns a way to ask for a run now. */
export function onPage(when: string | null, read: Read, attributes: readonly string[] = []): () => void {
  pageJobs.push({ when, read, attributes })
  const before = watchedAttributes.size
  for (const name of attributes) watchedAttributes.add(name)
  if (!watcher || watchedAttributes.size !== before) watch()
  const now = () => {
    if (!when || document.querySelector(when)) ask(read)
  }
  now()
  return now
}

const settledJobs: Read[] = []
let mapsHooked = false
function hookMaps() {
  if (mapsHooked) return
  mapsHooked = true
  LeafletMap.addInitHook(function (this: LeafletMap) {
    const moving = () => {
      for (const job of mapJobs) ask(job)
    }
    const settled = () => {
      for (const job of mapJobs) ask(job)
      for (const job of settledJobs) ask(job)
    }
    this.on('move zoom', moving)
    this.on('moveend zoomend viewreset resize load', settled)
  })
}

/**
 * Run `read` while a map moves or zooms, once a frame, and when it settles; or, with
 * `settledOnly`, only once it has settled (for a measure too costly for every frame).
 */
export function onMap(read: Read, settledOnly = false) {
  ;(settledOnly ? settledJobs : mapJobs).push(read)
  hookMaps()
}

/** Run `read` every frame for `ms` after the visitor moves something, then stop. */
export function busyFor(read: Read, ms: number) {
  busyJobs.push({ read, ms })
  if (busyJobs.length > 1) return
  const wake = (event: Event) => {
    // Only the visitor's moves, and what slides on the page.
    if (event.type === 'pointermove' && (event as PointerEvent).buttons === 0 && (event as PointerEvent).pointerType === 'mouse') return
    const longest = Math.max(...busyJobs.map((job) => job.ms))
    busyUntil = Math.max(busyUntil, performance.now() + longest)
    schedule()
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'scroll', 'transitionrun', 'transitionend', 'resize']) {
    window.addEventListener(type, wake, { capture: true, passive: true })
  }
}
