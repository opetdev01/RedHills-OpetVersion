#!/usr/bin/env node
// Written by map-init: the project's session guard. Refreshed by map-init --update; do not edit.
// Claude Code runs it before every file edit and shell command (.claude/settings.json).
// Exit 2 refuses the action; what is written to stderr is the reason Claude is given.
import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const windows = process.platform === 'win32'
let input = {}
try {
  input = JSON.parse(readFileSync(0, 'utf8') || '{}')
} catch {
  input = {}
}
const tool = String(input.tool_name || '')
const args = input.tool_input || {}
const project = path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd())
const engine = path.join(project, 'node_modules', 'map-engine')

function refuse(reason) {
  process.stderr.write('Blocked by this project\'s safety rules: ' + reason + '\n')
  process.exit(2)
}

const NOWHERE = new Set(['/dev/null', 'nul', '$null', '/dev/stdout', '/dev/stderr'])

function unquote(text) {
  const s = String(text).trim()
  if (s.length > 1 && (s[0] === '"' || s[0] === "'") && s[s.length - 1] === s[0]) return s.slice(1, -1)
  return s
}

function absolute(raw, from) {
  let s = unquote(raw)
  if (/^(\$HOME|\$\{HOME\}|\$env:USERPROFILE|\$env:HOME|~)(?=[\\/]|$)/i.test(s)) s = os.homedir() + s.replace(/^(\$HOME|\$\{HOME\}|\$env:USERPROFILE|\$env:HOME|~)/i, '')
  if (windows) {
    const drive = /^\/([a-zA-Z])(\/|$)/.exec(s)
    if (drive) s = drive[1] + ':/' + s.slice(3)
  }
  return path.resolve(from, s)
}

const fold = (s) => (windows ? s.toLowerCase() : s)
function within(child, parent) {
  const r = path.relative(fold(parent), fold(child))
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r))
}

function guardPath(raw, from, what) {
  const s = unquote(raw)
  if (!s || NOWHERE.has(s.toLowerCase()) || /^&\d$/.test(s)) return
  // A variable this guard cannot know the value of: left to the rules in CLAUDE.md.
  if (/^\$(?!HOME\b|\{HOME\}|env:USERPROFILE\b|env:HOME\b)/i.test(s)) return
  const full = absolute(s, from)
  if (within(full, engine)) refuse(what + ' ' + s + ' is inside the installed engine (node_modules/map-engine). Never edit the engine: if it blocks you, stop and say so in one line.')
  if (!within(full, project)) refuse(what + ' ' + s + ' is outside this project\'s folder (' + project + '). Work only inside it.')
}

/* File tools: one path each. */
if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) {
  guardPath(args.file_path || args.notebook_path || '', project, 'Writing')
  process.exit(0)
}

if (tool !== 'Bash' && tool !== 'PowerShell') process.exit(0)

const command = String(args.command || '')
const powershell = tool === 'PowerShell'

/* Whole-command rules: these hold wherever the words appear. */
if (/--no-verify\b/.test(command)) refuse('--no-verify skips the check that runs before every push.')
if (/core\.hookspath/i.test(command)) refuse('core.hooksPath is what switches on the check before every push; it is set by npm install and left alone.')
if (/(^|[\s;&|(])(npx\s+|npm\s+exec\s+(--\s+)?|pnpm\s+(dlx\s+)?|yarn\s+(dlx\s+)?|bunx\s+)?vercel(\.cmd|\.exe)?(\s|$)/i.test(command)) refuse('the vercel command (deploy, env, project settings) is not used from here. A release is a push to the main branch whose last commit says [release].')

/* Split into simple commands, keeping quotes together. */
function segments(text) {
  const out = []
  let current = ''
  let quote = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      current += c
      if (c === quote) quote = ''
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      current += c
      continue
    }
    const two = text.slice(i, i + 2)
    if (two === '&&' || two === '||') {
      out.push(current)
      current = ''
      i++
      continue
    }
    if (c === ';' || c === '\n' || (c === '|' && text[i + 1] !== '|') || (c === '&' && text[i - 1] !== '>' && text[i + 1] !== '>' && !/\d/.test(text[i - 1] || ''))) {
      out.push(current)
      current = ''
      continue
    }
    current += c
  }
  out.push(current)
  return out.map((s) => s.trim()).filter(Boolean)
}

function words(text) {
  const out = []
  let current = ''
  let quote = ''
  let started = false
  for (const c of text) {
    if (quote) {
      if (c === quote) quote = ''
      else current += c
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      started = true
      continue
    }
    if (/\s/.test(c)) {
      if (started || current) out.push(current)
      current = ''
      started = false
      continue
    }
    current += c
  }
  if (started || current) out.push(current)
  return out
}

const READ_ONLY_GIT = new Set(['status', 'log', 'diff', 'show', 'ls-files', 'ls-tree', 'rev-parse', 'cat-file', 'describe', 'blame', 'grep', 'shortlog', 'rev-list', 'for-each-ref', 'show-ref'])

/* Commands that write to every path they are given. */
const WRITES_ALL = new Set(['rm', 'rmdir', 'mv', 'mkdir', 'touch', 'tee', 'chmod', 'chown', 'truncate', 'unlink', 'shred',
  'remove-item', 'ri', 'del', 'erase', 'rd', 'move-item', 'mi', 'move', 'rename-item', 'rni', 'ren', 'new-item', 'ni', 'md',
  'set-content', 'sc', 'add-content', 'ac', 'out-file', 'clear-content', 'clc', 'set-item', 'si'])
/* Commands whose last path is where they write; the others are only read. */
const WRITES_LAST = new Set(['cp', 'install', 'rsync', 'ln', 'scp', 'copy-item', 'cpi', 'copy', 'robocopy', 'xcopy'])

/* PowerShell parameters that name where to write, and those that name a source. */
const PS_TARGET = /^-(path|literalpath|filepath|destination|lp|pspath)$/i
const PS_VALUE = /^-(value|encoding|itemtype|type|name|newname|include|exclude|filter|width|stream|credential)$/i

let cwd = path.resolve(input.cwd || project)

for (const segment of segments(command)) {
  const w = words(segment)

  /* Redirects: > file, >> file, 2> file, >file. */
  for (let i = 0; i < w.length; i++) {
    const m = /^(\d|&)?>>?(.*)$/.exec(w[i])
    if (!m) continue
    const target = m[2] || w[i + 1] || ''
    if (target.startsWith('&')) continue
    guardPath(target, cwd, 'Writing to')
  }

  const clean = w.filter((word, i) => !/^(\d|&)?>>?/.test(word) && !(i > 0 && /^(\d|&)?>>?$/.test(w[i - 1])))
  let [name, ...rest] = clean
  if (!name) continue
  while (name && /^[A-Za-z_][A-Za-z0-9_]*=/.test(name)) [name, ...rest] = rest
  if (!name) continue
  const verb = name.toLowerCase().replace(/\.exe$/, '')

  if (verb === 'cd' || verb === 'set-location' || verb === 'sl' || verb === 'pushd' || verb === 'chdir') {
    const to = rest.find((word) => !word.startsWith('-'))
    cwd = to ? absolute(to, cwd) : os.homedir()
    continue
  }

  if (verb === 'git') {
    let i = 0
    let at = cwd
    while (i < rest.length && rest[i].startsWith('-')) {
      if (rest[i] === '-C') {
        at = absolute(rest[i + 1] || '.', cwd)
        i += 2
        continue
      }
      i += rest[i] === '-c' ? 2 : 1
    }
    const sub = rest[i] || ''
    const after = rest.slice(i + 1)
    if (sub === 'push' && after.some((word) => /^--force(-with-lease|-if-includes)?(=|$)/.test(word) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(word) || /^\+./.test(word))) {
      refuse('a force-push rewrites what others already have. Push normally; if the push is refused, pull first.')
    }
    if (sub === 'config' && after.some((word) => /^--(global|system)$/.test(word)) && !after.includes('safe.directory')) {
      refuse('git settings outside this project are left alone; only safe.directory may be added (the /take-ui-update skill says how).')
    }
    if (sub === 'clone') {
      const places = after.filter((word) => !word.startsWith('-'))
      if (places.length > 1) guardPath(places[places.length - 1], cwd, 'Cloning into')
      else if (places[0]) guardPath(path.basename(unquote(places[0]).replace(/\.git$/, '')), cwd, 'Cloning into')
      continue
    }
    if (!within(at, project) && !READ_ONLY_GIT.has(sub) && !(sub === 'config' && after.includes('safe.directory'))) {
      refuse('git ' + sub + ' in ' + at + ' acts outside this project\'s folder. Other folders are only read.')
    }
    if (within(at, engine) && !READ_ONLY_GIT.has(sub)) refuse('git ' + sub + ' inside the installed engine. Never edit the engine.')
    continue
  }

  if (verb === 'sed' || verb === 'perl') {
    if (rest.some((word) => /^-[a-zA-Z]*i/.test(word) || word.startsWith('--in-place'))) {
      const files = rest.filter((word) => !word.startsWith('-'))
      for (const file of files.slice(1)) guardPath(file, cwd, 'Editing')
    }
    continue
  }

  if (WRITES_ALL.has(verb) || WRITES_LAST.has(verb)) {
    const paths = []
    const named = []
    for (let i = 0; i < rest.length; i++) {
      const word = rest[i]
      if (powershell || /^-[a-z]{2,}$/i.test(word)) {
        if (PS_TARGET.test(word)) {
          ;(/^-dest/i.test(word) ? named : paths).push(rest[i + 1] || '')
          i++
          continue
        }
        if (PS_VALUE.test(word)) {
          i++
          continue
        }
      }
      if (word.startsWith('-') || word.startsWith('/') && verb === 'robocopy' && /^\/[a-z]+(:.*)?$/i.test(word)) continue
      paths.push(word)
    }
    const targets = named.length > 0 ? named : WRITES_LAST.has(verb) ? paths.slice(-1) : verb === 'set-content' || verb === 'sc' || verb === 'add-content' || verb === 'ac' || verb === 'out-file' ? paths.slice(0, 1) : paths
    if (verb === 'tee' || verb === 'mkdir' || verb === 'touch' || verb === 'rm' || verb === 'mv' || verb === 'chmod') {
      for (const target of targets.slice(verb === 'chmod' ? 1 : 0)) guardPath(target, cwd, 'Writing to')
    } else {
      for (const target of targets) guardPath(target, cwd, 'Writing to')
    }
    continue
  }
}

/* .NET file writes from PowerShell: [IO.File]::WriteAllText('path', ...). */
const dotnet = /\[(?:System\.)?IO\.(?:File|Directory)\]::(?:Write|Append|Delete|Move|Copy|Create|Replace)\w*\(\s*(['"])([^'"]+)\1/gi
for (const m of command.matchAll(dotnet)) guardPath(m[2], cwd, 'Writing to')

process.exit(0)
