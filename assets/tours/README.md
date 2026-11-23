# The units' virtual tours

One Gaussian splat (a 3D model made of many soft coloured points) per unit
type, delivered 2026-11-22 from
`Y:\OPETShare\OPET-RedHills\Gaussians\Final-Sog-200k\`. Every building of a
type opens that type's splat from the unit card's **Virtual tour** button.

| File         | Delivered as                        | Unit type |
| ------------ | ----------------------------------- | --------- |
| `type-a.sog` | `Final-SogPostshot-Type01-200k.sog` | Type A    |
| `type-b.sog` | `Final-SogPostshot-Type02-200k.sog` | Type B    |
| `type-c.sog` | `Final-SogPostshot-Type03-200k.sog` | Type C    |

**Shown by this project, not the engine (2026-11-23).** The engine's 3D tour
reads only a delivered tour package (`scene.spz` and its settings), not a bare
`.sog`, so `src/ui/tour/` opens these itself with the same splat library.
The view frames itself from each model's size; the models stand with Z up.
When the engine opens a `.sog` per unit type, move to it and delete `src/ui/tour/`.
