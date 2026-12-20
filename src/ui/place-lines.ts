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

export function startPlaceLines() {
  onPage('.place-mark', sides)
}
