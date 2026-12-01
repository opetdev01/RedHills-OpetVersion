import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Alias } from 'vite'
import { deploymentHeaders } from 'map-engine/build/cache-headers'
import { documentCopy } from 'map-engine/build/document-copy'
import { jsonImportsInDev } from 'map-engine/build/json-imports'
import { redHillsMap } from './project/index.ts'

const here = (folder: string) => fileURLToPath(new URL(`./${folder}/`, import.meta.url))

/**
 * The engine's source, for the dev server only, when this machine has it.
 *
 * `npm run build` uses the installed engine, exactly as the deployment does.
 * Only the app's imports follow this: the typecheck, the asset commands and the
 * two build helpers imported above always use the installed engine.
 */
const engineSource = fileURLToPath(new URL('../map-engine/src/engine/', import.meta.url))

export default defineConfig(({ command }) => {
  const useEngineSource = command === 'serve' && existsSync(engineSource) && !process.env.VERCEL

  const engineAliases: Alias[] = useEngineSource
    ? [
        // Anchored at both ends, so the first cannot also catch the second.
        { find: /^map-engine$/, replacement: `${engineSource}index.ts` },
        { find: /^map-engine\/core$/, replacement: `${engineSource}core.ts` },
      ]
    : []

  /*
   * The engine's 3D tour view, by the very file its tour door loads, so this
   * project can fetch it ahead (src/ui/tour-ahead.ts) and the build still makes one
   * file of it: the source's when the dev server runs on it, else the installed one.
   * A stopgap until the engine has a setting to fetch the tour ahead.
   */
  const sourceTourView = `${engineSource}scene/tour/BuildingTour.tsx`
  const tourView =
    useEngineSource && existsSync(sourceTourView)
      ? sourceTourView
      : fileURLToPath(new URL('./node_modules/map-engine/dist/src/engine/scene/tour/BuildingTour.js', import.meta.url))

  return {
    plugins: [
      react(),
      // The document's language, direction and title come from this project's
      // catalogue at build time, so no user-visible word is written in markup.
      documentCopy(redHillsMap),
      // The deployment's own cache headers, applied by the dev server and the
      // preview too, so a local reload caches the way production does.
      deploymentHeaders(fileURLToPath(new URL('./vercel.json', import.meta.url))),
      // The languages and cards a visitor loads when first needed, under the dev
      // server too: Vite would otherwise serve them as scripts the browser refuses.
      jsonImportsInDev(),
    ],
    resolve: {
      alias: [
        ...engineAliases,
        { find: /^@project\//, replacement: here('project') },
        { find: /^@engine-tour-view$/, replacement: tourView },
      ],
      // One copy of each library the engine shares with the app, while the
      // engine's source comes from a checkout with its own node_modules.
      ...(useEngineSource ? { dedupe: ['react', 'react-dom', 'leaflet', 'zustand', 'zod'] } : {}),
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      // Two pages: the map, and the client's dashboard, which a visitor to the map never downloads.
      rollupOptions: { input: { map: 'index.html', dashboard: 'dashboard.html', edit: 'edit.html' } },
    },
  }
})
