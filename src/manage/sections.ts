import type { ProjectData } from 'map-engine/core'
/*
 * The engine's own list of what may be edited: the very function its edit
 * version and its server use, so this dashboard offers exactly what the server
 * accepts. Reached by its file because the engine does not export it yet
 * (2026-12-23): when it does, import it from the package and delete this path.
 * Asked of the engine: export `editableTexts` for a project's own edit page.
 */
import { editableTexts, type EditableKind, type EditableText } from '../../node_modules/map-engine/dist/src/engine/edit/editable.js'

/**
 * The client's content dashboard's sections (2026-12-23): the buildings and
 * the places. The map's own names (its levels, views and layers) are not
 * offered (the user, 2026-12-23), nor is a kind the engine adds until it is
 * given a section here.
 */
export const SECTIONS = ['buildings', 'places'] as const
export type Section = (typeof SECTIONS)[number]

const SECTION_OF: Readonly<Partial<Record<EditableKind, Section>>> = {
  building: 'buildings',
  group: 'buildings',
  category: 'buildings',
  place: 'places',
}

/** The section a kind is on, or none: a kind the dashboard does not offer. */
export function sectionOf(kind: EditableKind): Section | undefined {
  return SECTION_OF[kind]
}

/** The words that name a kind on the dashboard, from the project's catalogue. */
export function kindKey(kind: EditableKind): string {
  return ['building', 'group', 'category', 'place', 'project', 'level', 'view', 'lighting', 'layer'].includes(kind)
    ? `manage.kind.${kind}`
    : 'manage.kind.other'
}

export type { EditableKind, EditableText }

/**
 * Every text the client may change on the dashboard, in the order a visitor meets them; the
 * buildings by the code the client reads on them (P1-01 first).
 */
export function editableList(project: ProjectData, words: Readonly<Record<string, string>>): EditableText[] {
  const list = editableTexts(project, words)
  const code = (entry: EditableText) => (entry.kind === 'building' ? (words[`building.${entry.owner}.code`] ?? entry.owner) : '')
  const rank = (entry: EditableText) => SECTIONS.indexOf(sectionOf(entry.kind) as Section)
  return list
    .map((entry, at) => ({ entry, at }))
    .filter(({ entry }) => sectionOf(entry.kind) !== undefined)
    .sort((a, b) => {
      const order = rank(a.entry) - rank(b.entry)
      if (order !== 0) return order
      // The buildings first, by their code; then the rest of the section as a visitor meets it.
      const buildings = Number(b.entry.kind === 'building') - Number(a.entry.kind === 'building')
      if (buildings !== 0) return buildings
      if (a.entry.kind === 'building') return code(a.entry).localeCompare(code(b.entry), undefined, { numeric: true })
      return a.at - b.at
    })
    .map(({ entry }) => entry)
}
