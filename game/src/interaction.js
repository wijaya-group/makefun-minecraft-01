// Mining and building: a ray from the explorer's eyes walks the block grid one cell at a time
// (Amanatides and Woo), so the crosshair names exactly the block it sees. Holding the button feeds
// the block's hardness until it breaks; the other button puts a block on the face that was hit,
// never inside the explorer and never in a cell already taken.
import { AIR, BLOCKS, PLAYER } from './config.js';

/** The first solid block along a ray, with the face it was entered through. */
export function raycast(world, origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = direction.x > 0 ? 1 : direction.x < 0 ? -1 : 0;
  const stepY = direction.y > 0 ? 1 : direction.y < 0 ? -1 : 0;
  const stepZ = direction.z > 0 ? 1 : direction.z < 0 ? -1 : 0;
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = stepX === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = stepY === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = stepZ === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;
  let normal = [0, 0, 0];
  let distance = 0;

  if (world.isSolid(x, y, z)) return { x, y, z, normal: [0, 0, 0], distance: 0 };

  while (distance <= maxDistance) {
    if (maxX < maxY && maxX < maxZ) {
      x += stepX;
      distance = maxX;
      maxX += deltaX;
      normal = [-stepX, 0, 0];
    } else if (maxY < maxZ) {
      y += stepY;
      distance = maxY;
      maxY += deltaY;
      normal = [0, -stepY, 0];
    } else {
      z += stepZ;
      distance = maxZ;
      maxZ += deltaZ;
      normal = [0, 0, -stepZ];
    }
    if (distance > maxDistance) break;
    if (world.isSolid(x, y, z)) return { x, y, z, normal, distance };
  }
  return null;
}

/** Whether a block cell would overlap the explorer's body (a block may never be placed there). */
export function overlapsPlayer(player, x, y, z) {
  const state = player.state;
  const half = PLAYER.width / 2;
  return (
    x + 1 > state.x - half &&
    x < state.x + half &&
    y + 1 > state.y &&
    y < state.y + PLAYER.height &&
    z + 1 > state.z - half &&
    z < state.z + half
  );
}

/**
 * The mining and building of one explorer. `update` takes the aim ray and the buttons, and returns
 * the events the rest of the game reacts to: a block broken, a block placed, a refusal.
 */
export function createInteraction(world, inventory, player) {
  const mining = { target: null, progress: 0, stage: -1, cooling: 0 };

  function aimHit(aim) {
    return raycast(world, aim.origin, aim.direction, PLAYER.reach);
  }

  function resetMining() {
    mining.target = null;
    mining.progress = 0;
    mining.stage = -1;
  }

  /** Break the aimed block once its hardness is spent, and hand what it is made of to the pockets. */
  function finishMining(hit, events) {
    const id = world.getBlock(hit.x, hit.y, hit.z);
    if (id === AIR) return;
    world.setBlock(hit.x, hit.y, hit.z, AIR);
    const yieldId = BLOCKS[id].yields ?? id;
    inventory.add(yieldId, 1);
    events.push({ type: 'mined', block: id, yieldId, x: hit.x, y: hit.y, z: hit.z });
    resetMining();
  }

  /** Put the selected block on the face the crosshair hit. */
  function placeBlock(hit, events) {
    const id = inventory.selected();
    if (!inventory.canPlace()) {
      events.push({ type: 'empty', block: id });
      return false;
    }
    const x = hit.x + hit.normal[0];
    const y = hit.y + hit.normal[1];
    const z = hit.z + hit.normal[2];
    if (world.getBlock(x, y, z) !== AIR) return false;
    if (overlapsPlayer(player, x, y, z)) {
      events.push({ type: 'blocked', block: id });
      return false;
    }
    let supported = false;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (world.isSolid(x + dx, y + dy, z + dz)) supported = true;
    }
    if (!supported) return false;
    if (!world.setBlock(x, y, z, id)) return false;
    inventory.take(id, 1);
    events.push({ type: 'placed', block: id, x, y, z });
    return true;
  }

  /**
   * One step of aiming: hold `dig` to mine what the crosshair sees, tap `place` to build. Mining is
   * a transaction: the target is the same block as last step or the progress starts over.
   */
  function update(dt, aim, controls) {
    const events = [];
    const hit = aimHit(aim);
    if (!hit) {
      resetMining();
      return { hit: null, events };
    }
    if (controls.place) {
      placeBlock(hit, events);
    }
    if (controls.dig) {
      const id = world.getBlock(hit.x, hit.y, hit.z);
      const block = BLOCKS[id];
      const same = mining.target && mining.target.x === hit.x && mining.target.y === hit.y && mining.target.z === hit.z;
      if (!same) {
        mining.target = { x: hit.x, y: hit.y, z: hit.z };
        mining.progress = 0;
        mining.stage = -1;
        events.push({ type: 'digging', block: id });
      }
      const hardness = block.hardness ?? 1;
      mining.progress += dt / hardness;
      const stage = Math.min(3, Math.floor(mining.progress * 4));
      if (stage !== mining.stage) mining.stage = stage;
      if (mining.progress >= 1) finishMining(hit, events);
    } else {
      resetMining();
    }
    return { hit, events, mining };
  }

  return { update, aimHit, mining, resetMining, placeBlock };
}
