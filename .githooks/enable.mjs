// Written by map-init. Run by npm install (the "prepare" script): switches on the
// check before every push by pointing git at .githooks. Refreshed by map-init --update.
import { execFileSync } from 'node:child_process'
import { chmodSync } from 'node:fs'

try {
  execFileSync('git', ['rev-parse', '--git-dir'], { stdio: 'ignore' })
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' })
  // Windows does not record whether a file may run; macOS and Linux need it said.
  if (process.platform !== 'win32') chmodSync('.githooks/pre-push', 0o755)
} catch {
  // Not a git checkout (a deployment's copy): nothing to switch on.
}
