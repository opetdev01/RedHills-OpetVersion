/**
 * The client's content dashboard (2026-12-23): every name the engine lets a
 * client change has a section on it, and every word the dashboard says is in
 * every catalogue.
 *
 *   npm test
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { redHillsMap } from '../project/index.ts'
import { editableList, kindKey, sectionOf, SECTIONS } from '../src/manage/sections.ts'

const folder = new URL('../project/strings/', import.meta.url)
const read = (file: string): Record<string, string> => JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
const english = read('en.json')
const list = editableList(redHillsMap as never, english)

test('the dashboard offers names to change', () => {
  assert.ok(list.length > 0)
})

test('every name the dashboard lists lands in one of its sections', () => {
  for (const entry of list) {
    const section = sectionOf(entry.kind)
    assert.ok(section !== undefined && SECTIONS.includes(section), entry.key)
  }
})

test('the buildings come first, in the order of their codes', () => {
  const codes = list.filter((entry) => entry.kind === 'building').map((entry) => english[`building.${entry.owner}.code`] ?? entry.owner)
  assert.deepEqual(codes, [...codes].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })))
})

const ownKeys = [
  ...Object.keys(english).filter((key) => key.startsWith('manage.')),
  ...new Set(list.map((entry) => kindKey(entry.kind))),
]

for (const file of readdirSync(folder).filter((name) => name.endsWith('.json'))) {
  test(`the dashboard's words are all in ${file}`, () => {
    const catalogue = read(file)
    assert.deepEqual(ownKeys.filter((key) => !catalogue[key]), [])
  })
}
