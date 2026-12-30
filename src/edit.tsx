import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// The map beside the names wears the visitors' map's own look.
import './theme/red-hills.css'
import './ui/Chat.css'
import './ui/motion.css'
import { project } from './composition.ts'
import { startMapBehaviours } from './map-behaviours.ts'
import { ContentDashboard } from './manage/ContentDashboard.tsx'

// The map beside the names behaves as the visitors' map does.
startMapBehaviours()

/**
 * The client's content dashboard (2026-12-23), at the edit version's own
 * address and behind its password (EDIT_PASSWORD), on the engine's `api/edit`.
 * It replaces the engine's edit page there: the same server and the same
 * rules, in this project's own design (src/manage/).
 */
/*
 * Its own root, not the map's: the visitors' map's look is written for
 * `#root`, and the map beside the names carries that id itself
 * (src/manage/ContentDashboard.tsx), so the look reaches the map and nothing else.
 */
const container = document.getElementById('dashboard')

if (!container) throw new Error('Root container is missing from the document')

createRoot(container).render(
  <StrictMode>
    <ContentDashboard project={project} />
  </StrictMode>,
)
