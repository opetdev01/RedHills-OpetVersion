#!/usr/bin/env node
/**
 * Each flat's facts from the client's unit sheets (2026-11-24), for the floor
 * plans' cards (engine bb369f1).
 *
 *   python -I scripts/read-unit-sheets.py "<FinalData folder>"   (the sheets)
 *   node scripts/write-flat-facts.mjs
 *   npm run scenes
 *
 * From `Units`: Type, Gross area and View; from `Rooms`: one room a row, in
 * the sheet's order, its name and its two lengths. Written by flat code — the
 * code the floor plans carry — to assets/floor-plans/facts.json. Whatever a
 * sheet does not give is left out: never a zero, an empty word or an empty
 * list. A room the sheet gives no size for is left out (the engine takes a
 * room with its two lengths): B08-L0-8F's Stair (2), as the handoff notes.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const sheets = JSON.parse(readFileSync(path.join(root, 'assets', 'floor-plans', 'units.json'), 'utf8'))

const word = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined)
const measure = (value) => {
  const number = typeof value === 'number' ? value : Number(word(value))
  return Number.isFinite(number) && number > 0 ? number : undefined
}
/** A column by its heading, read past the sheet's spelling of m² and stray spaces. */
const column = (row, start) => row[Object.keys(row).find((name) => name.trim().toLowerCase().startsWith(start)) ?? '']

const facts = {}
let rooms = 0
for (const [building, sheet] of Object.entries(sheets)) {
  const byCode = new Map()
  for (const row of sheet.rooms) {
    const code = word(row.Code)
    const name = word(row.Room)
    if (!code || !name) continue
    const first = measure(column(row, 'dimension 1'))
    const second = measure(column(row, 'dimension 2'))
    if (first === undefined || second === undefined) {
      console.log(`${code}: ${name} has no size in the sheet, so it is left out`)
      continue
    }
    const list = byCode.get(code) ?? []
    list.push({ name, lengths: [first, second] })
    byCode.set(code, list)
  }
  for (const unit of sheet.units) {
    const code = word(unit.Code)
    if (!code) continue
    const type = word(unit.Type)
    const area = measure(column(unit, 'gross area'))
    const view = word(unit.View)
    const its = byCode.get(code) ?? []
    rooms += its.length
    const entry = { ...(type ? { type } : {}), ...(area !== undefined ? { area } : {}), ...(view ? { view } : {}), ...(its.length > 0 ? { rooms: its } : {}) }
    if (Object.keys(entry).length > 0) facts[code] = entry
  }
  console.log(`${building}: ${sheet.units.length} flats`)
}
writeFileSync(path.join(root, 'assets', 'floor-plans', 'facts.json'), `${JSON.stringify(facts, null, 2)}\n`)
console.log(`${Object.keys(facts).length} flats, ${rooms} rooms written to assets/floor-plans/facts.json`)
