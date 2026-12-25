# TOOTH & IRON — A Rustpunk Swarm Strategy

A complete, offline browser real-time swarm RTS in the spirit of *Tooth and Tail* — reimagined with rival robot factions: the **Ember Union** (you) against the **Chrome Legion** (AI).

## Run

Double-click **`index.html`** (or open it in Chrome / Edge / Firefox). No server, build step or internet connection is needed — all art, fonts and audio are generated or stored locally.

## The Match

- **Goal:** destroy the enemy **Chrome Core** (2400 HP) before yours falls. Use the **Field Manual** in-game for the full briefing.
- **Economy:** your Core trickles scrap; each **Scrap Furnace** adds +2.2/sec (up to 5). Glowing **scrap caches** scattered around the basin give +18 when smashed.
- **Supply:** you can field at most **24 supply** at once (queued units count against the cap). Fallen units free their supply immediately.
- **Rally Flag:** all units gather at your flag and engage anything hostile nearby. Plant it forward to advance; plant it home to regroup.

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / arrow keys | Move your **Flag-Bearer** (Commander) |
| Left-click ground | Move Flag-Bearer to point |
| Left-click enemy | Focus fire that target with nearby troops (7s) |
| Right-click ground | Plant the **Rally Flag** for your army |
| Right-click enemy | Focus fire that target |
| `Space` | **Overclock Surge** — heal and supercharge nearby allies |
| `1` – `9` | Recruit units into the training queue |
| `Z` / `X` / `C` | Place Scrap Furnace / Arc Turret / Repair Depot (left-click place, right-click or `Esc` cancel) |
| `Esc` / `P` | Pause · cancel placement · close panels |
| `H` | Field Manual |
| `M` | Mute / unmute audio |
| Minimap click / drag | Rally Flag or focus orders across the basin |

Click a queue slot to cancel a unit for a full refund. On the end screen, `Enter` starts a rematch.

## Units (hotkeys 1–9)

| # | Unit | Cost | Supply | Role |
| --- | --- | --- | --- | --- |
| 1 | **Rambler** | 16 | 1 | Fast wheeled melee vanguard |
| 2 | **Mite Pod** | 22 | 1 | Deploys four tiny Tickers |
| 3 | **Strider** | 28 | 1 | Quad-leg rifle bot, ranged backbone |
| 4 | **Bulwark** | 38 | 2 | Shield tank; takes 40% less ranged damage |
| 5 | **Fixer** | 32 | 1 | Repairs nearby units and structures (never Cores); zaps enemies when idle |
| 6 | **Rotor** | 32 | 1 | Flying twin-rotor strafer |
| 7 | **Phantom** | 48 | 2 | Cloaked assassin; ambush strike deals 1.6× |
| 8 | **Panzer** | 58 | 3 | Mortar tank; splash damage, +50% vs structures |
| 9 | **Titan** | 95 | 5 | Walking siege engine (limit 2); +25% vs structures |

## Structures (hotkeys Z / X / C)

| Key | Structure | Cost | Effect |
| --- | --- | --- | --- |
| `Z` | **Scrap Furnace** (limit 5) | 30 | +2.2 scrap/sec |
| `X` | **Arc Turret** (limit 4) | 55 | Long-range tesla defense against ground and air |
| `C` | **Repair Depot** (limit 2) | 45 | Mends nearby units (4 HP/s) and structures (2 HP/s, including Cores) |

## Difficulty

- **Rookie** — slower Legion economy (82%), smaller base, two-slot queue, forgiving waves.
- **Veteran** — a fair stand-up fight: full Legion economy, three-slot queue, combined-arms waves.
- **Warlord** — 130% Legion economy, four-slot queue, extra turrets and relentless pressure.

Your fastest victory time per difficulty is saved in the browser (`localStorage`), along with the sound setting.

## Project Layout

```
index.html            entry point (classic <script> tags, works from file://)
css/style.css         1280×720 stage UI, HUD, modals
assets/               bundled pixel fonts (Jersey 15, Pixelify Sans, Silkscreen)
js/sprite-engine.js   procedural pixel-art sprite engine
js/sprites-*.js       every robot, structure and obstacle sprite (generated in code)
js/data.js            balance tables, units, buildings, difficulties
js/world.js           map layout, obstacles, pathfinding grid
js/world-terrain.js   pre-rendered basin terrain
js/game.js            match state, economy, commands, camera, FX helpers
js/combat.js          targeting, movement, attacks, healers, commander
js/structures.js      structure logic, projectiles, build/placement, damage
js/ai.js              Chrome Legion tactician (economy, waves, defense, commander)
js/audio.js           procedural WebAudio SFX and ambient score
js/render.js          world rendering, minimap, animated menu diorama
js/ui.js              HUD, cards, tooltips, manual, pause, end screens
js/main.js            bootstrap, input, game loop
tools/                optional dev previews and a Node headless balance simulator
```

## Developer Extras

- `node tools/sim.js [rookie|veteran|warlord] [runs]` — runs AI-vs-AI matches headlessly and prints economy, army and base-building telemetry.
- `index.html?play=veteran` starts a match immediately; `?demo=1&diff=warlord` shows an AI-vs-AI demo.
- `tools/preview-units.html`, `tools/preview-world.html`, `tools/preview-zoom.html` — sprite and terrain previews.

## Tips

- Build 3–5 furnaces early; they pay for themselves in under 15 seconds.
- Mustering at 24 supply and attacking as one ball beats trickling units in.
- Focus the enemy Core (left-click it) once your army is on top of it, and save **Overclock Surge** for the decisive clash.
- Panzers and Titans shred structures — escort them with Bulwarks and keep a Fixer nearby.
- Mind the **wave intel** under the match timer: break the Legion's assault, then counter-push while their foundries are empty.
