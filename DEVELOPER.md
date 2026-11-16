# Red Hills Map — for the developer

Read this first. It is short on purpose.

## What the engine is

This repository is **one map project**: its content (`project/`), its words
(`project/strings/`), its look (`src/`) and its pictures (`public/`,
written by the commands). **The engine** — everything that draws the map,
moves the camera, runs the chat, the dashboard and sales — is a separate
library, installed into `node_modules/map-engine`. Every project shares it.

You never change the engine from here. If it stands in your way, say so in one
line to the engine's owner; they fix it in the engine's own repository and you
take the new version.

## The daily work

1. `npm install` once after cloning. It also switches on the check before
   every push.
2. `npm run dev` and open the address it prints. Edit; the page follows.
3. Pictures arrived? Put them in `assets/` and run `npm run assets`
   (base pictures) or `npm run layers` (overlays).
4. UI team's update on the NAS? In Claude: `/take-ui-update <path>`.
5. Commit, then push to `main`. The push first runs `npm run build`
   and stops if it fails.

## The commands

| Command | What it does |
| --- | --- |
| `npm run dev` | the map on your machine, updating as you edit |
| `npm run check` | holds the project to the engine's rules |
| `npm run build` | check, typecheck, then the finished site in `dist/` |
| `npm run preview` | serves that finished site on your machine — **free**, the same thing Vercel would put live |
| `npm run assets` / `npm run layers` | turn delivered artwork into what the map serves |
| `npm run ui` | the list of screens the UI team designs |

## What is blocked, and why

Your Claude session cannot do these; it is told why when it tries.

| Blocked | Why |
| --- | --- |
| editing `node_modules/map-engine` or any engine copy | the engine is shared: a change here would be lost on the next install, and would differ from what every other project runs |
| writing outside this folder | a session for this project must never change another project or a shared drive |
| `git push --force` | it rewrites what is already on GitHub, and can destroy others' work |
| `--no-verify`, changing `core.hooksPath` | they switch off the check before every push |
| the `vercel` command | releases happen by push (below), never by hand, so nothing goes live unchecked or uncounted |

## How to release

Vercel **builds only the `main` branch, and only when the last commit of
a push says `[release]`** in its message. Every build costs money; saving
work does not.

- Saving work: `git commit -m "the cards' new colours"`, then `git push`.
  Nothing is built.
- Going live: make the last commit say it —
  `git commit -m "the cards' new colours [release]"` — then `git push`.
- To see the live result before releasing: `npm run build`, then
  `npm run preview`. It costs nothing.

## Set by hand, once, on Vercel

No file can set these. In the project on Vercel: *Firewall → Configure → New
rule*: if *Request path* equals the path, *Rate limit*, fixed window of 60
seconds, that many requests, keyed on *IP address*, action *Deny*.

| Path | Limit |
| --- | --- |
| `/api/chat` | 10 a minute |
| `/api/visits` | 30 a minute |
| `/api/dashboard` | 20 a minute |

They stop one visitor from running up the bill. Also: a monthly spending cap at
the AI provider, if the map has the chat.

## Words

- **Engine:** the shared library that does the map's work.
- **Commit:** a saved snapshot of the code. **Push:** sending commits to GitHub.
- **Build:** turning the code into the finished site.
- **Deploy / release:** Vercel building it and putting it live.

_Written by map-init; `map-init --update` refreshes it._
