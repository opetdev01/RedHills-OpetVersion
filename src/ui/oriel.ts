import { onPage } from './page-watch.ts'
import './Oriel.css'

/**
 * ORIEL, the chat's guide (the user, 2026-12-29): the face and the moves made for Zomra
 * East, over the engine's own chat.
 *
 * The engine's chat keeps everything it does (the question, the answer, the move on the
 * map, the microphone, reading aloud, the words for a screen reader). This only reads its
 * state off the page and says where things stand:
 *
 * - `rest`: the face is the chat's button. It breathes, blinks and glances around.
 * - `ask`: a pill at the foot of the screen, the face over it, listening.
 * - `thinking`: back in its corner, looking up, "ORIEL is thinking…" over its head.
 * - `guide`: it goes to what the answer opened, taps it, looks at it, and its words
 *   stand beside it. Read, it goes back to its corner by itself.
 */
type Mode = 'rest' | 'ask' | 'thinking' | 'guide'
type Face = 'ready' | 'listening' | 'thinking' | 'showing' | 'error'
interface Box { left: number; top: number; right: number; bottom: number }

/** How long it is seen thinking at least, how long its flight takes, and how often it looks where things are. */
const THINKING_MS = 1100
const FLIGHT_MS = 900
const LOOK_MS = 160
const PAD = 16

/** What an answer can open, the nearest to the visitor first, and the thing on the map it is about. */
const SHOWN: readonly { card: string; about?: () => Element | null }[] = [
  { card: '.scene-floor-plan__card', about: () => document.querySelector('.scene-floor-plan__flat[aria-pressed="true"]') },
  { card: '.homes-found' },
  { card: '.unit-card', about: openBuilding },
]

/** What its words must not stand on. */
const IN_THE_WAY =
  '.unit-card, .homes-found, .scene-floor-plan__card, .unit-filters, .breadcrumb-bar, .rh-place-sheet, .rh-onward, .corner-column, .view-orbit, .flat-lists__open, .meeting-open, .language-switch, .floor-plans__close, .floor-plans__floors, .rh-plans-tour'

export function startOriel(): void {
  const page = document.documentElement
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const one = <T extends Element>(selector: string) => document.querySelector<T>(selector)

  const under = make('div', 'oriel oriel__under')
  under.innerHTML = '<svg class="oriel__line"><path d=""/></svg>'
  const over = make('div', 'oriel')
  const actor = make('div', 'oriel__actor')
  actor.innerHTML = face('oriel-notch-way')
  actor.hidden = true
  const thought = make('div', 'oriel__thought')
  thought.hidden = true
  const words = make('span', 'oriel__words')
  const dots = make('span', 'oriel__dots')
  dots.innerHTML = '<i></i><i></i><i></i>'
  thought.append(words, dots)
  // Its corner, kept while the chat is open and its button is gone.
  const corner = make('div', 'oriel__dock')
  over.append(corner, actor, thought)
  document.body.append(under, over)

  const avatar = actor.querySelector('svg') as SVGSVGElement
  const line = under.querySelector('path') as SVGPathElement

  let mode: Mode = 'rest'
  let shown: Element | undefined
  let since = 0
  /** How long the last answer takes to read. */
  let reading = 0
  /** What was open when the question was asked, and what it said. */
  let before = new Map<Element, string | null>()
  let looking: ReturnType<typeof setInterval> | undefined
  let answering: ReturnType<typeof setTimeout> | undefined
  let settling: ReturnType<typeof setTimeout> | undefined
  let landing: ReturnType<typeof setTimeout> | undefined
  let emoting: ReturnType<typeof setTimeout> | undefined

  /* ---- Its face ---- */

  const look = (next: Face) => {
    avatar.dataset['state'] = next
  }

  const emote = (name: 'nod' | 'happy', ms: number) => {
    if (reduced.matches) return
    clearTimeout(emoting)
    avatar.dataset['emote'] = name
    emoting = setTimeout(() => delete avatar.dataset['emote'], ms)
  }

  const show = (next: Element | undefined) => {
    if (next === shown) return
    shown?.removeAttribute('data-oriel-shown')
    next?.setAttribute('data-oriel-shown', '')
    shown = next
  }

  /* ---- From one state to another ---- */

  const go = (next: Mode, face: Face) => {
    if (mode === 'rest' && next !== 'rest') {
      // It leaves from its button, wherever the page had that.
      clearTimeout(landing)
      delete page.dataset['orielFlying']
      actor.style.transition = 'none'
      actor.style.opacity = ''
      place(dock())
      actor.hidden = false
      void actor.offsetWidth
      actor.style.transition = ''
    }
    mode = next
    page.dataset['oriel'] = next
    look(face)
    thought.hidden = next !== 'thinking'
    if (next !== 'guide') show(undefined)
    clearTimeout(settling)
    clearInterval(looking)
    looking = next === 'guide' || next === 'ask' ? setInterval(position, LOOK_MS) : undefined
    position()
  }

  /** The chat has closed: back to its corner, where its button is drawn again once it lands. */
  const rest = () => {
    clearTimeout(answering)
    go('rest', 'ready')
    line.setAttribute('d', '')
    const button = one('.chat-panel__open')
    const { x, y } = dock()
    const half = actor.offsetWidth / 2
    if (button?.contains(document.elementFromPoint(x + half, y + half))) page.dataset['orielFlying'] = ''
    // With something over its corner, a sheet on a phone, there is nowhere to go back to.
    else actor.style.opacity = '0'
    landing = setTimeout(() => {
      actor.hidden = true
      actor.style.opacity = ''
      delete page.dataset['orielFlying']
    }, reduced.matches ? 0 : FLIGHT_MS)
  }

  /** Closes the chat for the visitor who has read the answer, and leaves the keyboard where it was. */
  const settle = () => {
    const panel = one('.chat-panel')
    const had = document.activeElement
    const inside = panel?.contains(had) === true
    one<HTMLButtonElement>('.chat-panel__close')?.click()
    if (inside) return
    requestAnimationFrame(() => {
      if (had instanceof HTMLElement && had !== document.body && had.isConnected) had.focus({ preventScroll: true })
      else if (document.activeElement?.matches('.chat-panel__open')) (document.activeElement as HTMLElement).blur()
    })
  }

  /** Whether the visitor is still with it: writing, reading, talking or listening. */
  const kept = () => {
    const panel = one('.chat-panel')
    return (
      (one<HTMLInputElement>('.chat-panel__input')?.value ?? '') !== '' ||
      panel?.matches(':hover') === true ||
      one('.chat-voice__aloud[data-speaking], .chat-voice__mic[aria-pressed="true"]') !== null
    )
  }

  const settleIn = (ms: number) => {
    clearTimeout(settling)
    settling = setTimeout(() => {
      if (mode !== 'guide') return
      if (kept()) settleIn(1500)
      else settle()
    }, ms)
  }

  const answer = () => {
    const last = one<HTMLElement>('.chat-panel__log > :last-child')
    const failed = last?.dataset['status'] !== undefined
    reading = readingMs(last?.textContent ?? '')
    go('guide', failed ? 'error' : 'showing')
    if (!failed) emote('nod', 500)
    if (!failed && one('.chat-panel[data-moved]')) {
      // There, it taps what it opened, and is pleased.
      setTimeout(() => {
        if (mode !== 'guide' || !shown) return
        const about = subject()?.getBoundingClientRect()
        if (about && about.width > 0) {
          const tap = make('div', 'oriel__tap')
          tap.style.left = `${Math.round((about.left + about.right) / 2)}px`
          tap.style.top = `${Math.round((about.top + about.bottom) / 2)}px`
          over.append(tap)
          setTimeout(() => tap.remove(), 1300)
        }
        emote('happy', 1400)
      }, reduced.matches ? 0 : FLIGHT_MS)
    }
    settleIn(reading)
  }

  /* ---- Where things stand ---- */

  const place = ({ x, y }: { x: number; y: number }) => {
    actor.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /** Its corner, where the stylesheet stands the chat's button too. */
  const dock = () => {
    const { left, top } = corner.getBoundingClientRect()
    return { x: left, y: top }
  }

  /** What the last answer opened, and what on the map that is about. */
  const target = () => {
    if (!one('.chat-panel[data-moved]')) return undefined
    const plans = one('.floor-plans')
    // The floor plans have the whole window: what lies under them is not what is shown.
    const open = SHOWN.map(({ card }) => one(card)).filter((each) => each !== null && onScreen(each) && (!plans || plans.contains(each))) as Element[]
    // Of those open, the one this answer opened or changed; it may come a moment later.
    const opened = open.filter((each) => before.get(each) !== each.textContent)
    const still = open.find((each) => each === shown)
    return (still && opened.includes(still) ? still : opened[0]) ?? still ?? open[0]
  }
  const subject = () => {
    const about = SHOWN.find(({ card }) => shown?.matches(card))?.about?.() ?? undefined
    return about && onScreen(about) ? about : shown
  }

  function position() {
    const view = window.visualViewport
    const width = view?.width ?? innerWidth
    const height = view?.height ?? innerHeight
    const left = view?.offsetLeft ?? 0
    const top = view?.offsetTop ?? 0
    const size = actor.offsetWidth || 52
    const narrow = width < 641
    const rtl = page.dir === 'rtl'
    const clampX = (x: number, w: number) => Math.max(left + PAD, Math.min(x, left + width - w - PAD))
    const clampY = (y: number, h: number) => Math.max(top + PAD, Math.min(y, top + height - h - PAD))
    const home = dock()

    if (mode === 'rest') return place(home)

    if (mode === 'thinking') {
      const w = thought.offsetWidth
      const h = thought.offsetHeight
      place(home)
      thought.style.transform = `translate(${Math.round(clampX(home.x + size / 2 - w / 2, w))}px, ${Math.round(clampY(home.y - h - 18, h))}px)`
      line.setAttribute('d', '')
      return
    }

    const panel = one<HTMLElement>('.chat-panel')
    if (!panel) return

    const asking = mode === 'ask'
    const w = Math.min(asking ? 620 : narrow ? width - size - 46 : 320, width - 2 * PAD)
    page.style.setProperty('--oriel-w', `${Math.round(w)}px`)
    page.style.setProperty('--oriel-h', asking ? 'none' : `${Math.round(Math.max(120, Math.min(height - 2 * PAD, narrow ? height * 0.39 : 380)))}px`)
    const h = panel.offsetHeight
    const put = (x: number, y: number) => {
      page.style.setProperty('--oriel-x', `${Math.round(clampX(x, w))}px`)
      page.style.setProperty('--oriel-y', `${Math.round(clampY(y, h))}px`)
    }

    if (asking) {
      const y = top + height - h - (narrow ? 24 : 30)
      put(left + (width - w) / 2, y)
      place({ x: left + (width - size) / 2, y: Math.max(top + 8, y - size - 16) })
      eyes(0, 4)
      return
    }

    const was = shown
    show(target())
    // The visitor closed what it was showing: its words have nothing beside them any more.
    // Unless another card is only on its way in, as a flat's is while its building's closes.
    if (was && !shown) settleIn(1500)
    else if (!was && shown) settleIn(reading)

    let { x, y } = home
    const box = shown?.getBoundingClientRect()
    const about = subject()?.getBoundingClientRect()
    const blocks = [...document.querySelectorAll(IN_THE_WAY)].filter((each) => !panel.contains(each) && onScreen(each)).map((each) => each.getBoundingClientRect() as Box)
    const clear = about && !blocks.some((each) => overlap(about.left, about.top, about.width, about.height, each) > (about.width * about.height) / 2)
    if (narrow && about && about !== box && subject() !== shown && clear) {
      // A phone's card takes the whole width: it stands by the thing itself, on the map.
      x = left + width - about.right > size + 20 ? about.right + 8 : about.left - size - 8
      y = (about.top + about.bottom) / 2 - size / 2
    } else if (box) {
      // Beside what it shows, on the side with more room, or over or under it where it takes the whole width.
      const [before, after] = [box.left - left, left + width - box.right]
      if (after > size + 28 && after >= before) x = box.right + 14
      else if (before > size + 28) x = box.left - size - 14
      else x = rtl ? left + width - size - PAD : left + PAD
      if (x > box.right || x + size < box.left) y = (box.top + box.bottom) / 2 - size / 2
      else y = box.top - top > size + 2 * PAD + 14 ? box.top - size - 14 : box.bottom + 14
    }
    x = clampX(x, size)
    y = clampY(y, size)

    const own: Box = { left: x, top: y, right: x + size, bottom: y + size }
    const spots: [number, number][] = []
    for (const sx of rtl ? [x - w - 14, x + size + 14] : [x + size + 14, x - w - 14]) for (const sy of [y, y + size - h, y + size / 2 - h / 2]) spots.push([sx, sy])
    for (const sy of [y - h - 22, y + size + 22]) spots.push([x + size / 2 - w / 2, sy])
    for (const sx of [left + PAD, left + (width - w) / 2, left + width - w - PAD]) for (const sy of [top + 88, top + (height - h) / 2, top + height - h - 24]) spots.push([sx, sy])
    // The thing itself is never covered while there is anywhere else, even over a card.
    const bare = about && subject() !== shown ? about : one('.scene-floor-plan__flat[aria-pressed="true"]')?.getBoundingClientRect()
    let best: [number, number] | undefined
    let least = Infinity
    for (const [wantedX, wantedY] of spots) {
      const sx = clampX(wantedX, w)
      const sy = clampY(wantedY, h)
      const cost =
        100 * [...blocks, own, ...(box ? [box] : [])].reduce((sum, each) => sum + overlap(sx, sy, w, h, each), 0) +
        (bare && bare.width > 0 ? (1e7 * overlap(sx, sy, w, h, bare)) / (bare.width * bare.height) : 0) +
        Math.hypot(sx + w / 2 - (x + size / 2), sy + h / 2 - (y + size / 2))
      if (cost < least) {
        least = cost
        best = [sx, sy]
      }
    }
    if (best) put(...best)
    place({ x, y })

    // Its eyes, and a dashed line, go to the thing itself.
    if (!about) {
      line.setAttribute('d', '')
      return eyes(0, 0)
    }
    const fromX = x + size / 2
    const fromY = y + size / 2
    const toX = Math.max(left + PAD, Math.min((about.left + about.right) / 2, left + width - PAD))
    const toY = Math.max(top + PAD, Math.min((about.top + about.bottom) / 2, top + height - PAD))
    const far = Math.hypot(toX - fromX, toY - fromY) || 1
    eyes(((toX - fromX) / far) * 6, ((toY - fromY) / far) * 5)
    line.setAttribute('d', subject() === shown || !clear ? '' : `M${Math.round(fromX)} ${Math.round(fromY)} Q${Math.round(fromX)} ${Math.round(toY)} ${Math.round(toX)} ${Math.round(toY)}`)
  }

  function eyes(x: number, y: number) {
    avatar.style.setProperty('--look-x', `${x.toFixed(1)}px`)
    avatar.style.setProperty('--look-y', `${y.toFixed(1)}px`)
  }

  /* ---- What the chat is doing, read off the page ---- */

  const follow = () => {
    const panel = one('.chat-panel')
    if (!panel) {
      if (mode !== 'rest') rest()
      const button = one('.chat-panel__open')
      if (button && !button.querySelector('.oriel-avatar')) button.insertAdjacentHTML('beforeend', face('oriel-notch-rest'))
      if (mode === 'rest') position()
      return
    }

    if (mode === 'rest') go('ask', 'listening')

    const waiting = panel.querySelector('.chat-panel__note[data-status="waiting"]')
    if (waiting && mode !== 'thinking') {
      clearTimeout(answering)
      answering = undefined
      since = performance.now()
      before = new Map(SHOWN.flatMap(({ card }) => [...document.querySelectorAll(card)]).map((each) => [each, each.textContent]))
      words.textContent = waiting.textContent
      // A phone puts its keyboard away, so the map is seen.
      if (window.matchMedia('(pointer: coarse)').matches) one<HTMLInputElement>('.chat-panel__input')?.blur()
      go('thinking', 'thinking')
    } else if (!waiting && mode === 'thinking' && answering === undefined) {
      answering = setTimeout(() => {
        answering = undefined
        if (one('.chat-panel')) answer()
      }, Math.max(0, THINKING_MS - (performance.now() - since)))
    }

    const talking = panel.querySelector('.chat-voice__mic[aria-pressed="true"]') !== null
    if (talking) look('listening')
    else if (avatar.dataset['state'] === 'listening' && mode === 'guide') look('showing')
    avatar.dataset['speaking'] = String(panel.querySelector('.chat-voice__aloud[data-speaking]') !== null)
  }

  page.dataset['oriel'] = 'rest'
  look('ready')
  onPage('.chat-panel__open, .chat-panel', () => follow, ['aria-pressed', 'data-speaking', 'data-moved', 'data-status', 'hidden'])

  window.addEventListener('resize', position)
  window.visualViewport?.addEventListener('resize', position)
  window.visualViewport?.addEventListener('scroll', position)
  document.addEventListener('visibilitychange', () => {
    for (const each of document.querySelectorAll<SVGSVGElement>('.oriel-avatar')) each.dataset['paused'] = String(document.hidden)
  })
  // A press on the map while nothing has been written: the visitor has gone back to it.
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (mode === 'ask' && !kept() && !one('.chat-panel')?.contains(event.target as Node)) settle()
    },
    true,
  )
}

/* ---- Small things ---- */

function make(tag: string, className: string): HTMLElement {
  const made = document.createElement(tag)
  made.className = className
  made.setAttribute('aria-hidden', 'true')
  made.dataset['rhOwn'] = ''
  return made
}

/** The building whose card is open, on the map: found by the name both wear. */
function openBuilding(): Element | null {
  const name = document.querySelector('.unit-card__name')?.textContent?.trim()
  return name ? document.querySelector(`path[aria-label="${CSS.escape(name)}"]`) : null
}

function onScreen(element: Element): boolean {
  const box = element.getBoundingClientRect()
  return box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight && getComputedStyle(element).visibility !== 'hidden'
}

function overlap(x: number, y: number, w: number, h: number, box: Box): number {
  return Math.max(0, Math.min(x + w + 10, box.right) - Math.max(x - 10, box.left)) * Math.max(0, Math.min(y + h + 10, box.bottom) - Math.max(y - 10, box.top))
}

/** Long enough to read it: 8 to 25 seconds. */
function readingMs(text: string): number {
  return Math.min(25_000, Math.max(8000, text.trim().split(/\s+/).length * 360 + 2200))
}

/** The face as drawn for ORIEL. `notch` names its mask, which must be one of a kind on the page. */
function face(notch: string): string {
  return `<svg class="oriel-avatar" data-state="ready" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
<defs><mask id="${notch}"><rect width="200" height="200" fill="white"/><path d="M100 153 69 196H131Z" fill="black"/></mask></defs>
<circle cx="100" cy="100" r="98" fill="#061315"/><circle cx="100" cy="100" r="95" fill="none" stroke="#2D6B70"/>
<circle class="oriel-orbit" cx="100" cy="100" r="95" fill="none" stroke="#00F3FF" stroke-width="1.5" stroke-dasharray="28 570"/>
<g class="oriel-body"><circle cx="100" cy="100" r="76" fill="#000" stroke="white" stroke-width="24" mask="url(#${notch})"/>
<g class="oriel-face" fill="#00F3FF"><g class="oriel-look">
<g class="oriel-eyes"><ellipse class="oriel-eye" cx="83" cy="88" rx="5" ry="9"/><ellipse class="oriel-eye" cx="117" cy="88" rx="5" ry="9"/></g>
<path class="oriel-happy-eyes" d="M76 91Q83 80 90 91M110 91Q117 80 124 91" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/></g>
<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path class="oriel-brow oriel-brow-l" d="M75 69Q83 62 91 68"/><path class="oriel-brow oriel-brow-r" d="M109 68Q117 62 125 69"/></g>
<g class="oriel-mouths" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path class="oriel-mouth" d="M80 114 Q100 130 120 114"/><path class="oriel-mouth-grin" d="M78 111Q100 137 122 111"/><path class="oriel-mouth-flat" d="M89 119H111"/><path class="oriel-mouth-concern" d="M85 123Q100 113 115 123"/><ellipse class="oriel-mouth-talk" cx="100" cy="119" rx="8" ry="6" fill="currentColor" stroke="none"/></g>
<g class="oriel-thinking"><circle cx="87" cy="138" r="2.3"/><circle cx="100" cy="138" r="2.3" style="animation-delay:.16s"/><circle cx="113" cy="138" r="2.3" style="animation-delay:.32s"/></g>
</g></g></svg>`
}
