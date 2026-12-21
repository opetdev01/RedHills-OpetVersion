import './place-links.css'
import './place-lines.css'
import { onPage } from './page-watch.ts'

/**
 * Which side of its dot each Location place's card opens to (data-look-side, from
 * place-links.css), for place-lines.css (Nour, 2026-12-20).
 */
const MARK = ".place-mark:not([data-member='airport'])"

function sides() {
  const found = [...document.querySelectorAll<HTMLElement>(MARK)].map((mark) => ({
    mark,
    side: getComputedStyle(mark).getPropertyValue('--btn-keep-right').trim() === '1' ? 'left' : 'right',
  }))
  return () => {
    for (const { mark, side } of found) if (mark.dataset['lookSide'] !== side) mark.dataset['lookSide'] = side
  }
}

/**
 * Under the mouse, a place's card opens as it does when pressed (Nour, 2026-12-21), and
 * stays while the mouse is on its dot, its line's circle or the card. Wider screens only:
 * a phone's chosen place is the sheet at the foot, opened by a press.
 */
const WIDE = matchMedia('(min-width: 40.0625rem)')

function hover() {
  const markOf = (node: EventTarget | null) => (node instanceof Element ? node.closest<HTMLElement>(MARK) : null)
  document.addEventListener('pointerover', (event) => {
    const mark = markOf(event.target)
    if (mark && event.pointerType === 'mouse' && WIDE.matches) mark.dataset['hover'] = ''
  })
  document.addEventListener('pointerout', (event) => {
    const mark = markOf(event.target)
    if (mark && markOf(event.relatedTarget) !== mark) delete mark.dataset['hover']
  })
}

export function startPlaceLines() {
  onPage('.place-mark', sides)
  hover()
}
