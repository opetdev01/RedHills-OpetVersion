/**
 * Brings the row the pointer is on in the map into view inside the dashboard's
 * list (2026-12-23), never moving the page itself: the map beside it stays put.
 */
export function showLit(row: Element | null | undefined): void {
  const list = row?.closest('.rhd-main')
  if (!row || !list) return
  const box = row.getBoundingClientRect()
  const frame = list.getBoundingClientRect()
  if (box.top < frame.top || box.bottom > frame.bottom) list.scrollBy({ top: box.top - frame.top - (frame.height - box.height) / 2, behavior: 'smooth' })
}
