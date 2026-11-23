/**
 * Every word the 3D tour says is in every catalogue (2026-11-23): the engine's
 * own tour words and the keys this project's tour settings name.
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { defineTour, tourKeyProblems } from 'map-engine/tour'
import { redHillsTour } from '../project/tour.ts'

const tour = defineTour(redHillsTour)
const folder = new URL('../project/strings/', import.meta.url)

for (const file of readdirSync(folder).filter((name) => name.endsWith('.json'))) {
  test(`the tour's words are all in ${file}`, () => {
    const catalogue: Record<string, unknown> = JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
    assert.deepEqual(tourKeyProblems(tour, (key) => Object.hasOwn(catalogue, key)), [])
  })
}

test('every unit type with a model has a tour', () => {
  assert.deepEqual(Object.keys(tour.buildings).sort(), ['type-a', 'type-b', 'type-c'])
})
