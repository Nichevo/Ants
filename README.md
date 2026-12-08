# Undersoil (working title)

An ant colony real-time strategy game. You are the will of the colony: the queen makes the ants, the workers run themselves, and you lead the army across a backyard inside a giant glass antarium that you can dig, flood and rebuild.

## What is in this repo

| Folder | What it is |
| --- | --- |
| `docs/plan/` | The game design plan with live 3D mockups. Open `docs/plan/index.html` in a browser (it loads Three.js from a CDN). |
| `prototype/` | The playable browser prototype (coming next). |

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
