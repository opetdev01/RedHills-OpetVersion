/**
 * The language on a phone (Nour, 2026-11-29): a round globe that opens a small
 * list of the languages, in the bar's look, instead of the phone's own wide grey
 * menu, whose width a page cannot set.
 *
 * The engine's language list (`select.language-switch`) stays where it is and
 * stays the one that changes the language; on a phone it is left unseen under a
 * globe button laid over it, and choosing a language here chooses it there. The
 * languages and their names are the engine's options, as it shows them; the
 * button's name is the engine's own label for the list. A wide screen never sees
 * the globe (red-hills.css): it keeps the engine's list as it was.
 */

const SWITCH = '.language-switch'

let globe: HTMLButtonElement | undefined
let menu: HTMLDivElement | undefined

function close() {
  if (!menu || menu.hidden) return
  menu.hidden = true
  globe?.setAttribute('aria-expanded', 'false')
}

/** Choose a language as the visitor would on the engine's list, so the engine hears the change. */
function choose(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
  setter?.call(select, value)
  select.dispatchEvent(new Event('change', { bubbles: true }))
  close()
}

function fill(select: HTMLSelectElement) {
  if (!menu) return
  menu.replaceChildren(
    ...[...select.options].map((option) => {
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'rh-language-menu__item'
      item.textContent = option.textContent
      item.lang = option.lang
      item.setAttribute('aria-pressed', String(option.value === select.value))
      item.addEventListener('click', () => choose(select, option.value))
      return item
    }),
  )
}

function place() {
  const select = document.querySelector<HTMLSelectElement>(SWITCH)
  if (!select) {
    globe?.remove()
    menu?.remove()
    globe = menu = undefined
    return
  }
  const corner = select.parentElement
  if (!corner) return
  if (!globe || globe.parentElement !== corner) {
    globe?.remove()
    menu?.remove()
    globe = document.createElement('button')
    globe.type = 'button'
    globe.className = 'rh-language-globe'
    globe.setAttribute('aria-haspopup', 'true')
    globe.setAttribute('aria-expanded', 'false')
    globe.addEventListener('click', () => {
      const shown = document.querySelector<HTMLSelectElement>(SWITCH)
      if (!menu || !shown) return
      if (menu.hidden) {
        fill(shown)
        menu.hidden = false
        globe?.setAttribute('aria-expanded', 'true')
      } else close()
    })
    menu = document.createElement('div')
    menu.className = 'rh-language-menu'
    menu.hidden = true
    corner.append(globe, menu)
  }
  // Over the engine's list, wherever the corner has put it.
  const at = `${select.offsetLeft}px`
  const top = `${select.offsetTop}px`
  if (globe.style.left !== at) globe.style.left = at
  if (globe.style.top !== top) globe.style.top = top
  const name = select.getAttribute('aria-label') ?? ''
  if (globe.getAttribute('aria-label') !== name) globe.setAttribute('aria-label', name)
}

let queued = false
function soon() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    place()
  })
}

export function startLanguageMenu() {
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', soon)
  // A press anywhere else, or Escape, closes the list.
  document.addEventListener(
    'pointerdown',
    (event) => {
      const target = event.target as Node | null
      if (target && (globe?.contains(target) || menu?.contains(target))) return
      close()
    },
    true,
  )
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close()
  })
  soon()
}
