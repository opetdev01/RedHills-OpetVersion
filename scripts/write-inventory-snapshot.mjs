#!/usr/bin/env node
/**
 * Each flat's status from the client's inventory, until the sales sheet is
 * live (2026-11-24, the user: "put the data now").
 *
 *   node scripts/write-sales-sheet.mjs        (the rows, from the unit sheets)
 *   node --experimental-strip-types scripts/write-inventory-snapshot.mjs
 *
 * Runs the engine's own refresh job over those rows — the same matching the
 * hourly job does against the Google Sheet, every row to a flat on the plans
 * and every flat to a row — and writes what it would publish to
 * project/inventory-snapshot.json. src/main.tsx shows it while the sales
 * sheet has published nothing. The inventory is dated 22 November 2026
 * (RED-HILLS-HANDOFF.md); once the sheet is live, its snapshot replaces this.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { refreshAvailability } from '../node_modules/map-engine/dist/api/refresh-availability.js'
import { googleSheetHomesSource } from '../node_modules/map-engine/dist/src/adapters/google-sheet-availability/index.js'

const root = path.join(import.meta.dirname, '..')
const rows = readFileSync(path.join(root, 'review', 'sales-sheet.csv'), 'utf8').trim().split('\n').map((line) => line.split(','))
const floorPlans = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'floor-plans.json'), 'utf8'))
const { default: config } = await import('../map.config.ts')

/* The sheet's rows handed over as the Sheets API would hand them: nothing is fetched. */
const source = googleSheetHomesSource(
  {
    where: { spreadsheetId: 'inventory', range: 'Inventory!A1:D' },
    columns: { building: 'Building', floor: 'Floor', flat: 'Code', home: 'Code', status: 'Status' },
    statuses: { available: ['Available'], reserved: ['Reserved', 'Blocked'], sold: ['Sold'] },
  },
  {
    fetch: async () => new Response(JSON.stringify({ values: rows }), { status: 200, headers: { 'content-type': 'application/json' } }),
    accessToken: async () => ({ token: 'none', problems: [] }),
  },
)

let written
const result = await refreshAvailability(
  { source, mapping: config.availability.buildings, floorPlans, prices: false },
  {
    store: { read: async () => undefined, write: async (snapshot) => void (written = snapshot) },
    alert: { raise: async () => {} },
  },
)
if (!written) {
  console.error(result.problems.join('\n'))
  process.exit(1)
}
writeFileSync(path.join(root, 'project', 'inventory-snapshot.json'), `${JSON.stringify(written, null, 2)}\n`)
console.log(`${written.units.length} flats in ${written.records.length} buildings written to project/inventory-snapshot.json`)
