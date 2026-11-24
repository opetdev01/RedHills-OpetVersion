#!/usr/bin/env node
/**
 * TEMPORARY (2026-11-24), until the engine's layer manifest keeps `spots`.
 *
 *   npm run layers
 *   node scripts/keep-panorama-spots.mjs
 *
 * map-layers reads each masterplan view's panorama spots (it prints them),
 * but in engine bb369f1 tools/asset-pipeline/layer-manifest.js leaves them out
 * of layer-assets.json, and the map then refuses to start. This reads the same
 * layers with the engine's own reader and writes their spots where the fixed
 * engine will. Run it after every `npm run layers`; delete it once the engine
 * keeps them (the prompt for the engine's session is in the session notes).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { spotsOf } from '../node_modules/map-engine/dist/tools/asset-pipeline/panorama-spots.js'
import { parseSvg } from '../node_modules/map-engine/dist/tools/asset-pipeline/layer-gate.js'

const root = path.join(import.meta.dirname, '..')
const file = path.join(root, 'project', 'data', 'layer-assets.json')
const assets = JSON.parse(readFileSync(file, 'utf8'))
const { default: config } = await import('../map.config.ts')
for (const layer of Object.values(config.presentation.panoramas?.spots ?? {})) {
  if (assets[layer]?.spots) {
    console.log(`${layer}: the engine kept its spots — this script is no longer needed`)
    continue
  }
  const read = spotsOf(parseSvg(readFileSync(path.join(root, 'assets', 'layers', `${layer}.svg`), 'utf8')))
  if (!read.spots) throw new Error(`${layer}: ${read.problems?.join('; ')}`)
  assets[layer].spots = read.spots
  console.log(`${layer}: ${read.spots.length} spot(s) kept`)
}
writeFileSync(file, `${JSON.stringify(assets, null, 2)}\n`)
