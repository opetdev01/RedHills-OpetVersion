import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Alias, Plugin } from 'vite'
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

/**
 * What a shared link shows (the review, 2026-12-06: "the link has no picture and no
 * description when it is sent"): the site's name, a line about it and the masterplan's
 * picture (scripts/write-share-card.mjs), on the map's page only. The words are this
 * project's catalogue's, in its first language, as the document's title is: a link's
 * card is read before any language is chosen. Added after the engine has filled the
 * document, which checks the page as written for words no catalogue holds. The picture
 * is named by its full address where the deployment gives one, as the apps ask.
 */
function shareCard(): Plugin {
  const words = JSON.parse(readFileSync(new URL(`./project/strings/${redHillsMap.defaultLocale}.json`, import.meta.url), 'utf8')) as Record<string, string>
  const site = process.env['VERCEL_PROJECT_PRODUCTION_URL']
  const image = `${site ? `https://${site}` : ''}/share-card.jpg`
  const quote = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  return {
    name: 'red-hills:share-card',
    transformIndexHtml: {
      order: 'post',
      handler: (html, context) => {
        if (!/(^|[\\/])index\.html$/.test(context.filename)) return html
        const name = quote(words['app.shell.name'] ?? '')
        const about = quote(words['app.share.description'] ?? '')
        const tags = [
          `<meta name="description" content="${about}" />`,
          `<meta property="og:type" content="website" />`,
          `<meta property="og:title" content="${name}" />`,
          `<meta property="og:description" content="${about}" />`,
          `<meta property="og:image" content="${image}" />`,
          `<meta property="og:image:width" content="1200" />`,
          `<meta property="og:image:height" content="630" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
        ]
        return html.replace('</head>', `  ${tags.join('\n    ')}\n  </head>`)
      },
    },
  }
}

/**
 * The floor plans' screen fetched ahead, once the page has nothing else to do (the user,
 * 2026-12-20): its code is small (about 22 KB), but asked for only at the tap it waited
 * behind whatever was downloading, up to ten seconds on a slow phone. The engine loads it
 * by `import()` and offers no way to ask sooner, so the page names the built files with
 * `rel="prefetch"`, the browser's lowest priority. Not found by name, nothing is added.
 */
function plansAhead(): Plugin {
  return {
    name: 'red-hills:plans-ahead',
    transformIndexHtml: {
      order: 'post',
      handler: (html, context) => {
        if (!context.bundle || !/(^|[\\/])index\.html$/.test(context.filename)) return html
        const chunks = Object.values(context.bundle).filter((file) => file.type === 'chunk')
        const screen = chunks.find((chunk) => chunk.name === 'FloorPlansScreen')
        if (!screen) return html
        const own = [screen, ...chunks.filter((chunk) => chunk.name === 'FloorPlanView' && screen.imports.includes(chunk.fileName))]
        const files = own.flatMap((chunk) => [chunk.fileName, ...(chunk.viteMetadata?.importedCss ?? [])])
        const links = files.map((file) => `<link rel="prefetch" as="${file.endsWith('.css') ? 'style' : 'script'}" crossorigin href="/${file}" />`)
        return html.replace('</head>', `  ${links.join('\n    ')}\n  </head>`)
      },
    },
  }
}

export default defineConfig(({ command }) => {
  const useEngineSource = command === 'serve' && existsSync(engineSource) && !process.env.VERCEL

  const engineAliases: Alias[] = useEngineSource
    ? [
        // Anchored at both ends, so the first cannot also catch the second.
        { find: /^map-engine$/, replacement: `${engineSource}index.ts` },
        { find: /^map-engine\/core$/, replacement: `${engineSource}core.ts` },
      ]
    : []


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
      shareCard(),
      plansAhead(),
    ],
    resolve: {
      alias: [
        ...engineAliases,
        { find: /^@project\//, replacement: here('project') },
      ],
      // One copy of each library the engine shares with the app, while the
      // engine's source comes from a checkout with its own node_modules.
      ...(useEngineSource ? { dedupe: ['react', 'react-dom', 'leaflet', 'zustand', 'zod'] } : {}),
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      // Two pages: the map, and the client's dashboard, which a visitor to the map never downloads.
      rollupOptions: { input: { map: 'index.html', dashboard: 'dashboard.html', edit: 'edit.html', meeting: 'meeting.html', meetings: 'meetings.html', leads: 'leads.html' } },
    },
  }
})
