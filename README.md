# Undersoil (working title)

An ant colony real-time strategy game. You are the will of the colony: the queen makes the ants, the workers run themselves, and you lead the army across a backyard inside a giant glass antarium that you can dig, flood and rebuild.

## What is in this repo

| Folder | What it is |
| --- | --- |
| `docs/plan/` | The game design plan with live 3D mockups. Open `docs/plan/index.html` in a browser (it loads Three.js from a CDN). |
| `prototype/` | The playable browser prototype v0. Serve the folder over HTTP (for example `python3 -m http.server` inside `prototype/`) and open `index.html`. It loads Three.js from a CDN. |

## Design in short

- **Economy:** food is the only currency. Your real assets are how many ants of each type you have.
- **The queen** is the production building. She lays eggs that hatch into workers or squads.
- **The hive:** you dig chambers (royal chamber, nursery, granary, halls, barracks) to grow storage and population.
- **Workers are automatic.** They forage, dig your planned tunnels and haul soil. You steer them with plans and scent trails.
- **Army:** nine ant types (scout, guard, soldier, shieldhead, acid gunner, leaper, sapper, bridger, honeypot), moved in squads of 6 (big types in 3s). Every colony can field every type; colonies differ by colour and one perk.
- **Defenses:** spitter towers, sentry posts, pit traps, cave-in traps, flood gates, resin walls, decoy scent, gate chambers.
- **World:** the map is a glass antarium with indestructible walls and floor. All soil inside can be dug. Dug soil is conserved: workers carry it to drop zones where it becomes mounds, walls, ramps or dams.
- **Water flows:** dig into a pond and it floods your tunnels, fills chambers from the bottom up and drains the pond.
- **Seeing below ground:** X-ray, slice view, the glass side view, and fog of war underground (enemy digging is heard as vibration pings).
- **Enemy AI** plays under the same fog. Higher difficulties get openly listed economy bonuses, not extra vision.
- **Aphid farming:** pastures on plants give honeydew, a steady mid-game food that needs defending.
- **Enemies:** rival colonies plus beetles, wolf spiders, wasps, antlion pits, termites and ladybugs.

## Plan

1. **Browser prototype** (now): prove that digging, hauling soil, water and squad combat are fun. Plain JavaScript and Three.js, no build step.
2. **Unity vertical slice:** one polished map, real art, thousands of ants.
3. **Alpha, beta, early access.**

## Prototype v0: what works

- Smooth terrain: soil, tunnels and water are meshed smoothly (surface nets) on top of the cell grid the game runs on.
- Strategy: unit counters (soldiers > acid gunners > shieldheads > soldiers and leapers; leapers > gunners and honeypots; guards > scouts and leapers; sappers > towers; scouts > workers), home-ground bonus (+15% damage, -10% damage taken near your own nest), and contested aphid plants that only the side holding them can milk.
- The enemy AI counters the army types it has seen, raids your foragers with scouts, guards an aphid plant and pulls back from losing raids.

- A voxel antarium (144 × 96 × 36 cells, ants about 0.7 of a cell long) with smooth rolling ground, soil layers, rocks, a pond, crumbs and two aphid plants.
- Your black colony against a red AI colony. Each starts with a queen, 8 workers and one soldier squad.
- The queen hatches workers, soldier squads and acid gunner squads (6 per squad) for food.
- Workers run themselves: they forage crumbs, milk aphids for honeydew and dig whatever you mark.
- Every dug cell becomes a soil pellet that a worker carries to your spoil heap, which grows as a mound. You can move the heap.
- Ants walk on floors, walls and ceilings and climb over ledges.
- Water is conserved and flows: dig into the pond and it drains into your tunnels. Ants in deep water drown.
- Squads: select, attack-move, move, attack a target. Units fight back automatically.
- Slice view, X-ray view (tunnels and chambers glow inside faint soil), a nest side view and fog of war for enemy units.
- Underground planning: tunnel and chamber tools with a preview ghost, aimed at a depth grid in X-ray or at the cut face in slice view.
- The enemy AI builds an economy, digs, builds towers, defends its nest and raids your queen in growing waves. Easy, Normal and Hard differ in raid timing, army size and a small food bonus, all stated in the help screen.
- Scout pairs: fast, and they see almost twice as far as other ants.
- Defenses: spitter towers (shoot anything hostile in range) and hidden pit traps (one-shot damage and stun).
- Wild insects: beetles wander and fight back (40 food when killed); wolf spiders hunt ants on the surface. New ones arrive over time.
- The queen bites ants that reach her.
- Hive chambers: stamp a nursery (eggs hatch 25% faster), granary (+250 food storage) or barracks (+3 squads); they work once dug out. You start with a granary, 500 food storage and 6 squads.
- Underground fog: tunnels you have not explored look like solid soil; enemy digging you can't see shows as purple pings.
- Plan mode slows time and turns on X-ray. Warbands save groups of squads.
- Shieldhead squads of 3: slow and very tough.
- Full roster of nine ant types. Guards (cheap, best at home), leapers (jump up to 9 cells onto gunners, honeypots or the queen), sappers (dig 5× faster when idle, cave in towers, disarm traps), bridgers (chain up on the pond to make a bridge any ant can walk on) and honeypots (follow the army and heal it for food). The enemy AI fields them too.
- Ants sit on the smooth ground mesh instead of floating on the cell grid.
- Readable armies: a badge over every squad (type icon, name, count, health; green border yours, red theirs) and a coloured type mark on each ant's back.
- Formations (Line, Wedge, Ring) and stances (Engage, Hold). Squads keep their places and drift back after a fight; moving several squads puts melee in front and gunners, scouts and honeypots behind.
- Ants have about twice the health, so fights last long enough to manage.
- Orders show the route for a moment; in X-ray, right-click goes to the tunnel under the cursor. Workers carry two soil pellets per trip.

### Controls

| Input | Action |
| --- | --- |
| WASD / arrows, Q/E, wheel, middle-drag | Pan, turn, zoom, orbit |
| Left click / drag box | Select squads (Shift adds, Ctrl+A all) |
| Right click | Move, ignoring enemies (Ctrl: attack-move; on an enemy: attack it) |
| Backspace | Selected squads (or all) fall back to the nest |
| 1 / 2 / 3 / 4 | Hatch worker / soldier squad / acid gunner squad / scout pair |
| B / N | Place a spitter tower / pit trap |
| G | Dig brush: left paints dig marks, right erases |
| T | Tunnel tool: aims straight below the cursor; the wheel (or R / PgDn) sets the depth, and it snaps onto existing tunnels (in X-ray, click a tunnel directly). Click start, then end (Shift keeps going); Alt makes a straight shaft; Shift+wheel zooms |
| C | Chamber stamp (size from the brush slider) |
| K / Delete | Eraser: sweep to remove planned cells, Shift+click removes a connected section |
| Ctrl+Z | Undo the last dig plan change |
| R / PgDn | Raise / lower the dig depth grid (dig tools aim at it in X-ray) |
| V | Side view of your nest through the slice |
| Z | Place the spoil heap |
| Tab, [ and ] | Slice view and move the cut |
| X / F | X-ray / fog of war |
| Space | Plan mode (slow time, X-ray) |
| P, H | Pause, help |
| 5 | Hatch a shieldhead squad |
| Shift+1..5 | Hatch guards / leapers / sappers / bridgers / honeypots |
| L / O | Cycle formation (line, wedge, ring) / switch engage and hold |
| I | Show or hide squad badges |
| Ctrl+6..9 / 6..9 | Save / select a warband (twice jumps the camera) |
