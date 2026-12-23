import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// The map beside the names wears the visitors' map's own look.
import './theme/red-hills.css'
import './ui/motion.css'
import { project } from './composition.ts'
import { ContentDashboard } from './manage/ContentDashboard.tsx'

/**
 * The client's content dashboard (2026-12-23), at the edit version's own
 * address and behind its password (EDIT_PASSWORD), on the engine's `api/edit`.
 * It replaces the engine's edit page there: the same server and the same
 * rules, in this project's own design (src/manage/).
 */
const container = document.getElementById('root')

if (!container) throw new Error('Root container is missing from the document')

createRoot(container).render(
  <StrictMode>
    <ContentDashboard project={project} />
  </StrictMode>,
)
