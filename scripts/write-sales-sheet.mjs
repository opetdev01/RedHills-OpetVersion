#!/usr/bin/env node
/**
 * The sales sheet's first rows, from the client's inventory (2026-11-24).
 *
 *   node scripts/write-sales-sheet.mjs
 *
 * The refresh job (api/refresh-availability.ts) reads a Google Sheet with one
 * row per flat: Building, Floor, Code, Status. This writes those rows from the
 * client's unit sheets (assets/floor-plans/units.json) for every flat drawn on
 * the floor plans (project/floor-plans.json) — a duplex once on each floor it
 * is drawn on — into review/sales-sheet.csv, to import into the sheet once.
 * After that the sales team keeps the sheet, and the map follows it.
 *
 * The statuses are the inventory's own words, dated as the handoff dates them.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const sheets = JSON.parse(readFileSync(path.join(root, 'assets', 'floor-plans', 'units.json'), 'utf8'))
const plans = JSON.parse(readFileSync(path.join(root, 'project', 'floor-plans.json'), 'utf8'))

const cell = (value) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
const rows = [['Building', 'Floor', 'Code', 'Status']]
const problems = []
for (const [building, floors] of Object.entries(plans)) {
  const status = new Map(sheets[building].units.map((unit) => [unit.Code, unit.Availability]))
  for (const floor of floors) {
    for (const code of Object.values(floor.codes)) {
      const said = status.get(code)
      if (!said) problems.push(`${code}: no status in the sheet`)
      rows.push([building.toUpperCase(), floor.level, code, said ?? ''])
    }
  }
}
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
const out = path.join(root, 'review', 'sales-sheet.csv')
mkdirSync(path.dirname(out), { recursive: true })
writeFileSync(out, `${rows.map((row) => row.map(cell).join(',')).join('\n')}\n`)
console.log(`${rows.length - 1} rows written to ${path.relative(root, out)}`)
