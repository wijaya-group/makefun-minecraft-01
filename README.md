# UPSIDE ISLES

[![Make Minecraft entry](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/c/make-minecraft-01)
[![Rank](https://make.fun/badge/make-minecraft-01/wijaya-group/makefun-minecraft-01/rank.svg)](https://make.fun/c/make-minecraft-01)
[![Reward](https://make.fun/badge/make-minecraft-01/wijaya-group/makefun-minecraft-01/reward.svg)](https://make.fun/c/make-minecraft-01)

**Mine the sky. Build upside down.**

A voxel sandbox on an archipelago of floating isles above a sea of clouds. Six sky shards are
scattered across seven isles, and the Crown Isle's beacon lights only when all six are home. The
twist: gravity is not a rule of the world, it is a property of the sky you stand in. Walk into a
seam under an upside-down isle and the world turns over — you fall *up* to its underside, walk on
the ceiling, mine downward into the rock above your head, and build hanging blocks under an isle
that hangs over nothing.

## Play it

No build step and no network: the game is static files under `game/`.

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Open <http://localhost:8080> in a desktop Chrome. Or open `game/index.html` straight from disk.

- **WASD** walk, **mouse** look, **Space** jump (hold in the air to glide on the scarf)
- **Left click** mine, **right click** build, **1–9** pick a block, **E** pack
- **Esc** pause, **R** start the run over

## What is in here

```
game/index.html        the page: one canvas, the HUD, the screens
game/src/main.js       boot and the loop
game/src/game.js       the rules of a run: shards, hearts, the crown, the clock
game/src/world.js      the isles: biomes, trees, shard pedestals, chain bridges, gravity seams
game/src/mesher.js     chunks to triangles, with per-vertex occlusion so the isles read solid
game/src/player.js     the body, its gravity, the camera that rolls with it, the explorer avatar
game/src/interaction.js  the crosshair ray, mining transactions, atomic block placement
game/src/inventory.js  nine pockets, one selected
game/src/scene.js      sky, sun, cloud sea, beacons, cracks, bits of broken blocks
game/src/textures.js   every block face, drawn in canvas — no image files
game/src/audio.js      every sound, synthesised with Web Audio — no audio files
game/src/ui.js         the HUD and the screens
game/src/shots.js      the four photographic moments (?shot=cover|mine|flip|win)
game/vendor/three.min.js  three.js r149, vendored so the game runs offline
main.ts                the hand-in: copies game/ and screenshots/, writes dossier.json
serve.ts               a local static server for playing
```

`vendor/makefun-game.ts` is make.fun's dossier library, unchanged from the kit.

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` from them:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`shots.json` lists the staged scene behind each screenshot.

## License

MIT — see [LICENSE](LICENSE). The isles, their names, blocks, art and sounds are this entry's own;
three.js is MIT and vendored under `game/vendor/`.
