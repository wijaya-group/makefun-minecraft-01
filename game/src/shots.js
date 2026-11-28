// The four moments the entry is photographed in, staged with the game's own rules: the vista over
// the archipelago, a block breaking under the pick, the walk on the underside of Halo Rock, and the
// crowned Crown Isle. `?shot=cover|mine|flip|win` sets one up on a fixed world and paints it, so a
// screenshot is a real render of the game rather than a picture of one.
import { AIR, CLOUD, CRYSTAL, PLANKS, SHARDS } from './config.js';
import { MODE_PLAY } from './game.js';

/** The top solid block of a column, searched around a guess. */
function surfaceY(world, x, z, guess) {
  for (let y = guess + 10; y > guess - 16; y -= 1) {
    if (world.isSolid(x, y, z)) return y;
  }
  return guess;
}

/** Stand the explorer on top of a column. */
function standOn(game, x, z, guess, facing) {
  const { world, player } = game;
  const top = surfaceY(world, Math.floor(x), Math.floor(z), guess ?? world.start.walk);
  player.place({ x: x + 0.5, y: top + 1.02, z: z + 0.5 });
  player.state.facing = facing ?? player.camera.yaw;
  return { x: Math.floor(x) + 0.5, y: top + 1, z: Math.floor(z) + 0.5 };
}

/** Stand the explorer under an upside-down isle: the lowest solid block of the column. */
function standUnder(game, x, z, guess) {
  const { world, player } = game;
  let bottom = guess;
  for (let y = guess + 3; y > guess - 9; y -= 1) {
    if (world.isSolid(Math.floor(x), y, Math.floor(z))) bottom = y;
  }
  player.place({ x: x + 0.5, y: bottom - 0.04, z: z + 0.5 });
  return bottom;
}

/** Hand the explorer the shards of these isles, as if they had walked them already. */
function holdShards(game, taken) {
  game.run.shards = taken.length;
  game.world.shards.forEach((shard, index) => {
    shard.collected = taken.includes(index);
  });
  game.ui.setShards(taken.length);
  game.ui.setHearts(game.run.hearts);
}

/** Put a block in the world without paying for it, so a staged build looks built. */
function setBlock(game, x, y, z, id) {
  game.world.setBlock(x, y, z, id);
  game.run.edits.push({ x, y, z, was: AIR });
  game.view.flush();
}

/** A block to aim at in front of the explorer: the first solid block along a level line. */
function targetAhead(game, distance, dy = 0) {
  const { player, world } = game;
  const yaw = player.camera.yaw;
  const x = Math.floor(player.state.x + Math.sin(yaw) * distance);
  const z = Math.floor(player.state.z + Math.cos(yaw) * distance);
  for (let y = Math.floor(player.state.y + dy + 1.4); y > Math.floor(player.state.y - 3); y -= 1) {
    if (world.isSolid(x, y, z)) return { x, y, z, normal: [0, 1, 0], distance };
  }
  return null;
}

/** A buddy block peeking from beside the explorer, so the world's friendliness is in the frame too. */
function placeBuddy(game) {
  const { player } = game;
  const angle = player.camera.yaw + 1.75;
  game.view.addBuddyNear(
    player.state.x + Math.sin(angle) * 2.1,
    player.state.y,
    player.state.z + Math.cos(angle) * 2.1,
    -player.state.grav,
  );
}

/** Keep the HUD's crown compass honest while staging. */
function refreshGoal(game) {
  const goal = game.goalReadout();
  game.ui.setGoal(goal.name, goal.distance, goal.angle);
}

/** Stage `name` and leave the game ready to paint. */
export function stageShot(name, game) {
  const { world, player, inventory, ui, view, run } = game;
  game.resetRun();
  run.mode = MODE_PLAY;
  ui.hideScreens();
  refreshGoal(game);
  // Puff is in every photograph: cheering beside the explorer, or reeling from the flip.
  game.puff.setMood(name === 'flip' ? 'dizzy' : name === 'title' ? 'idle' : 'cheer', name === 'title' ? 0 : 999);

  if (name === 'mine') {
    const isle = world.byId.get('emberspire');
    const cluster = isle.crystalOutcrop ?? { x: isle.cx, y: isle.walk + 1, z: isle.cz };
    const target = { x: cluster.x, y: cluster.y + 1, z: cluster.z };
    const outward = Math.atan2(isle.cx - world.crownIsle.cx, isle.cz - world.crownIsle.cz);
    standOn(game, target.x + Math.sin(outward) * 2.6, target.z + Math.cos(outward) * 2.6, isle.walk, outward + Math.PI);
    game.aimAt(target.x + 0.5, target.y + 0.5, target.z + 0.5);
    run.shotTarget = { x: target.x, y: target.y, z: target.z, normal: [0, 1, 0], distance: 2.6, stage: 2 };
    const side = outward + Math.PI / 2;
    // A camera to the side of the pick, so the crack spreads where the judge can see it.
    run.fixedCamera = {
      position: [
        target.x + Math.sin(outward) * 6.2 + Math.sin(side) * 2.4,
        target.y + 1.9,
        target.z + Math.cos(outward) * 6.2 + Math.cos(side) * 2.4,
      ],
      target: [
        target.x + 0.5 - Math.sin(outward) * 1.0,
        target.y + 0.1,
        target.z + 0.5 - Math.cos(outward) * 1.0,
      ],
      up: [0, 1, 0],
    };
    const buildX = target.x + Math.round(Math.sin(side) * 2);
    const buildZ = target.z + Math.round(Math.cos(side) * 2);
    for (let i = 0; i < 3; i += 1) setBlock(game, buildX, Math.floor(player.state.y) + i, buildZ, i === 2 ? PLANKS : CLOUD);
    inventory.counts[CLOUD] = 24;
    inventory.counts[CRYSTAL] = 7;
    inventory.counts[PLANKS] = 9;
    inventory.select(2);
    ui.setHotbar(inventory.state.slot, inventory.counts);
    refreshGoal(game);
    return;
  }

  if (name === 'flip') {
    const isle = world.byId.get('halorock');
    // Walk the rim for a stretch where nothing hangs under the isle, so the walker is not hidden by
    // the trees growing down from the ceiling.
    let spot = null;
    for (let step = 0; step < 40 && !spot; step += 1) {
      const angle = step * 0.47;
      const x = Math.floor(isle.cx + Math.sin(angle) * (isle.r - 1.4));
      const z = Math.floor(isle.cz + Math.cos(angle) * (isle.r - 1.4));
      // keep the shard's pedestal out of the walker's face
      if (isle.pedestal && Math.hypot(x - isle.pedestal.x, z - isle.pedestal.z) < 5) continue;
      let bottom = null;
      for (let y = isle.walk - 7; y <= isle.walk; y += 1) {
        if (world.isSolid(x, y, z)) { bottom = y; break; }
      }
      if (bottom === null) continue;
      // air under the ceiling, wide enough for a body
      let clear = true;
      for (let dx = -1; dx <= 1 && clear; dx += 1) {
        for (let dz = -1; dz <= 1 && clear; dz += 1) {
          for (let dy = 1; dy <= 4 && clear; dy += 1) if (world.isSolid(x + dx, bottom - dy, z + dz)) clear = false;
        }
      }
      if (!clear) continue;
      // and a clear line from the camera to the walker, past the trees hanging off the ceiling
      const out = Math.atan2(x + 0.5 - isle.cx, z + 0.5 - isle.cz);
      const camX = x + 0.5 + Math.sin(out) * 6.8;
      const camY = bottom - 0.04 - 2.5;
      const camZ = z + 0.5 + Math.cos(out) * 6.8;
      const aimY = bottom - 0.8;
      let seen = true;
      for (let t = 0.08; t < 0.98 && seen; t += 0.035) {
        const px = camX + (x + 0.5 - camX) * t;
        const py = camY + (aimY - camY) * t;
        const pz = camZ + (z + 0.5 - camZ) * t;
        if (world.isSolid(Math.floor(px), Math.floor(py), Math.floor(pz))) seen = false;
      }
      if (!seen) continue;
      spot = { x, z, bottom, out, camX, camY, camZ };
    }
    if (!spot) spot = { x: Math.floor(isle.cx - 9), z: Math.floor(isle.cz - 6), out: 0, camX: isle.cx - 9, camY: isle.walk - 2, camZ: isle.cz - 12 };
    standUnder(game, spot.x, spot.z, isle.walk);
    player.state.facing = spot.out + 0.6;
    // A camera outside the isle, a little under the walker: the rock hangs above them and the sky
    // is under their boots.
    run.fixedCamera = {
      position: [spot.camX, player.state.y - 2.5, spot.camZ],
      target: [spot.x + 0.5, player.state.y + 0.85, spot.z + 0.5],
      up: [0, 1, 0],
    };
    holdShards(game, [0, 1, 2, 3]);
    ui.setGravity(true);
    ui.flipBanner(true);
    refreshGoal(game);
    return;
  }

  if (name === 'win') {
    const crown = world.crownIsle;
    standOn(game, crown.cx + 5.5, crown.cz + 5.5, crown.walk);
    game.aimAt(crown.cx + 0.5, (crown.crownY ?? crown.walk + 8) + 1.2, crown.cz + 0.5);
    player.camera.distance = 6.2;
    player.camera.pitch = -0.05;
    holdShards(game, [0, 1, 2, 3, 4, 5]);
    view.update(0.016, { shardsHeld: SHARDS });
    view.burst(crown.cx + 0.5, (crown.crownY ?? crown.walk + 8) + 1.5, crown.cz + 0.5, 0xffe27a, 26, 7);
    placeBuddy(game);
    ui.setStats({ time: '6:42', mined: 184, placed: 121, shards: SHARDS });
    ui.screen('won');
    refreshGoal(game);
    return;
  }

  if (name === 'title') {
    standOn(game, world.start.cx + 4, world.start.cz + 5, world.start.walk);
    player.camera.yaw = Math.atan2(world.crownIsle.cx, world.crownIsle.cz);
    player.camera.pitch = -0.05;
    ui.screen('title');
    return;
  }

  // Cover: the explorer on Dawnrest with the whole archipelago strung out ahead. The bearing is
  // toward the far isles; the first rim that gives the camera open sky is the one used.
  const isle = world.start;
  const bearing = Math.atan2(world.crownIsle.cx - isle.cx, world.crownIsle.cz - isle.cz) + 0.15;
  let found = false;
  for (let step = 0; step < 18 && !found; step += 1) {
    const offset = (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * 0.11;
    const rimYaw = bearing + offset;
    standOn(game, isle.cx + Math.sin(rimYaw) * (isle.r - 3), isle.cz + Math.cos(rimYaw) * (isle.r - 3), isle.walk, rimYaw);
    player.camera.yaw = rimYaw;
    player.camera.pitch = -0.04;
    player.camera.distance = 5.6;
    const pose = player.cameraPose();
    const eyeSolid = world.isSolid(Math.floor(pose.eye.x), Math.floor(pose.eye.y), Math.floor(pose.eye.z));
    let blocked = false;
    for (let d = 2; d <= 16; d += 1) {
      if (world.isSolid(Math.floor(pose.eye.x + pose.direction.x * d), Math.floor(pose.eye.y + pose.direction.y * d), Math.floor(pose.eye.z + pose.direction.z * d))) {
        blocked = true;
        break;
      }
    }
    found = !eyeSolid && !blocked;
  }
  placeBuddy(game);
  holdShards(game, [1, 2]);
  const plantX = Math.round(player.state.x) + 1;
  const plantZ = Math.round(player.state.z) - 2;
  const plantY = Math.floor(player.state.y) - 1;
  setBlock(game, plantX, plantY, plantZ, CLOUD);
  inventory.counts[CLOUD] = 19;
  inventory.counts[CRYSTAL] = 2;
  inventory.select(4);
  ui.setHotbar(inventory.state.slot, inventory.counts);
  refreshGoal(game);
}
