// The archipelago: seven floating isles with their biomes, trees, shard pedestals, chain bridges
// and the gravity seam that turns a walker upside down. The world stores its blocks in 16-cube
// chunks that are generated from the seed alone, so any chunk can be made first and every visit
// finds the same isles. Mining and building write into the chunks; the mesher redraws them.
import {
  AIR, BARK, BLOCKS, CHUNK, CLOUD, CRYSTAL, DIRT, EMBER, FROST, GRASS, LEAVES, PLANKS, SEAM,
  SHARD_ORE, STONE, WORLD_TOP,
} from './config.js';
import { SEED } from './config.js';
import { hash01, noise2, noise3, createRandom } from './noise.js';

/** The isles, west to east: the start, five shard isles and the Crown. */
export const ISLANDS = [
  { id: 'dawnrest', name: 'Dawnrest', biome: 'verdant', cx: 0, cz: 0, r: 16, walk: 72, depth: 12, shard: 0 },
  { id: 'fernstep', name: 'Fernstep', biome: 'verdant', cx: 38, cz: 12, r: 12, walk: 76, depth: 10, shard: 1 },
  { id: 'emberspire', name: 'Ember Spire', biome: 'ember', cx: 70, cz: -14, r: 13, walk: 70, depth: 13, shard: 2 },
  { id: 'anchorbase', name: 'Anchorbase', biome: 'verdant', cx: 26, cz: 44, r: 13, walk: 62, depth: 11, shard: 3 },
  { id: 'halorock', name: 'Halo Rock', biome: 'frost', cx: 44, cz: 56, r: 12, walk: 87, depth: 12, shard: 4, inverted: true },
  { id: 'rimecrown', name: 'Rimecrown', biome: 'frost', cx: 74, cz: 66, r: 14, walk: 74, depth: 11, shard: 5 },
  { id: 'crownisle', name: 'Crown Isle', biome: 'verdant', cx: 112, cz: 88, r: 18, walk: 80, depth: 15, crown: true },
];

/** Biome palettes: the block of the walkable crust, the soil under it and the rock of the body. */
const BIOMES = {
  verdant: { crust: GRASS, soil: DIRT, core: STONE, canopy: 'verdant' },
  ember: { crust: EMBER, soil: EMBER, core: STONE, canopy: null },
  frost: { crust: FROST, soil: FROST, core: STONE, canopy: 'frost' },
};

/** Chain bridges, as pairs of isle ids: the walkways the player can trust across the gaps. */
const BRIDGES = [
  ['dawnrest', 'fernstep'],
  ['fernstep', 'emberspire'],
  ['rimecrown', 'crownisle'],
];

/** The lift pad on the isle under an upside-down isle: a marked ring that carries you up to it. */
const LIFTS = [
  { from: 'anchorbase', to: 'halorock', radius: 3.4 },
];

const CHUNK_VOLUME = CHUNK * CHUNK * CHUNK;
const key = (cx, cy, cz) => `${cx},${cy},${cz}`;

/** A box in block coordinates, inclusive. */
function box(minX, minY, minZ, maxX, maxY, maxZ) {
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

function boxOverlaps(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
}

/** Whether the walkable crust block is `id` for an isle. */
function crustOf(isle) {
  return BIOMES[isle.biome].crust;
}

/** What block sits `depth` blocks under (or, upside down, into) an isle's walkable face. */
function blockAtDepth(isle, depth) {
  const biome = BIOMES[isle.biome];
  if (depth <= 0) return biome.crust;
  if (depth <= 3) return biome.soil;
  return biome.core;
}

/**
 * The solid span of one column of an isle, or null outside its footprint. A normal isle rises to a
 * gentle dome over a cone of rock; an upside-down isle mirrors it, its flat face looking down.
 */
export function isleColumn(isle, x, z) {
  const dx = x + 0.5 - isle.cx;
  const dz = z + 0.5 - isle.cz;
  const d = Math.hypot(dx, dz) / isle.r;
  if (d >= 1) return null;
  const fall = 1 - d * d;
  let ripple = (noise2(x * 0.23 + isle.seed * 0.013, z * 0.23 + isle.seed * 0.01, SEED + 5) - 0.5) * 2.6 * d;
  if (d < 0.32) ripple *= 0.12; // the middle of every isle is level enough to build on
  if (isle.pad) {
    const pd = Math.hypot(x + 0.5 - isle.pad.x, z + 0.5 - isle.pad.z);
    if (pd < isle.pad.r + 1.5) ripple *= 0.08;
  }
  const thickness = Math.max(1, Math.round(Math.pow(fall, 1.45) * isle.depth + 0.6));
  if (isle.inverted) {
    const under = Math.round(isle.walk - Math.pow(d, 3) * 2.6 + ripple);
    return { bottom: under, top: under + thickness };
  }
  const top = Math.round(isle.walk + fall * 1.7 + ripple);
  return { bottom: top - thickness, top };
}

/** The isle whose solid body holds a block, if any. */
function isleAtBlock(isles, x, y, z) {
  for (const isle of isles) {
    const span = isleColumn(isle, x, z);
    if (span && y >= span.bottom && y <= span.top) return isle;
  }
  return null;
}

/** Grow the world: every isle's layout, structures and chunk set, then its blocks. */
export function createWorld() {
  const chunks = new Map();
  const dirty = new Set();
  const isles = ISLANDS.map((spec, index) => {
    const isle = { ...spec, index, seed: hash01(index + 1, 7, 3, SEED) };
    return isle;
  });
  const byId = new Map(isles.map((isle) => [isle.id, isle]));
  const structures = [];
  const shards = [];
  let lifts = [];

  for (const isle of isles) {
    const biome = BIOMES[isle.biome];
    isle.crust = biome.crust;
    isle.radius = isle.r;
  }

  for (const spec of LIFTS) {
    const from = byId.get(spec.from);
    const to = byId.get(spec.to);
    if (!from || !to) continue;
    const angle = Math.atan2(to.cz - from.cz, to.cx - from.cx);
    // The pad stands on the lower isle but under the rim of the one above, so the seam lifts a
    // walker straight into that isle's underside instead of leaving them in open sky.
    const padX = Math.round(from.cx + Math.cos(angle) * from.r * 0.72);
    const padZ = Math.round(from.cz + Math.sin(angle) * from.r * 0.72);
    from.pad = { x: padX + 0.5, z: padZ + 0.5, r: spec.radius };
    const lift = {
      id: `${from.id}-lift`,
      padX,
      padZ,
      radius: spec.radius,
      floor: from.walk + 1,
      ceiling: to.walk - 2,
      to: to.id,
    };
    lifts.push(lift);
    to.lift = lift;
    to.liftX = padX;
    to.liftZ = padZ;
  }

  /** A voxel write list: the boxes and blocks of one structure, and where it reaches. */
  function structure(voxels) {
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const v of voxels) {
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
      if (v.z > maxZ) maxZ = v.z;
    }
    if (!voxels.length) return null;
    const found = { box: box(minX, minY, minZ, maxX, maxY, maxZ), voxels };
    structures.push(found);
    return found;
  }

  /** The pedestal that holds a sky shard: a cloud plinth, a seam post and a crystal shard above it. */
  function pedestal(isle, x, z, shardIndex) {
    const up = isle.inverted ? -1 : 1;
    const span = isleColumn(isle, x, z);
    if (!span) return;
    const floor = isle.inverted ? span.bottom - 1 : span.top + 1;
    const voxels = [];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) voxels.push({ x: x + dx, y: floor, z: z + dz, id: CLOUD });
    }
    const postY = floor + up;
    const capY = floor + up * 2;
    voxels.push({ x, y: postY, z, id: SEAM });
    voxels.push({ x, y: capY, z, id: CRYSTAL });
    structure(voxels);
    shards.push({
      index: shardIndex,
      isle: isle.id,
      x: x + 0.5,
      y: capY + up * 1.15,
      z: z + 0.5,
      up,
      collected: false,
      lit: 1,
    });
    isle.pedestal = { x, z };
  }

  /**
   * A tree with a sense of humour: the trunk leans, and the crown is one of five silly shapes — a
   * puffball, a mushroom cap, a lollipop, a pointy party hat or a cloud that lost its other half.
   */
  function tree(isle, x, z) {
    const span = isleColumn(isle, x, z);
    if (!span) return;
    const random = createRandom(hash01(x, z, isle.index, SEED));
    const up = isle.inverted ? -1 : 1;
    const base = isle.inverted ? span.bottom - 1 : span.top + 1;
    const shape = ['puff', 'mushroom', 'lollipop', 'hat', 'cloud'][Math.floor(random() * 5)];
    const height = (shape === 'mushroom' ? 4 : 4) + Math.floor(random() * 4);
    const lean = Math.round((random() - 0.5) * 2);
    const voxels = [];
    for (let i = 0; i < height; i += 1) {
      const drift = Math.round(lean * Math.pow(i / height, 2));
      voxels.push({ x: x + drift, y: base + up * i, z, id: BARK });
    }
    const cx = x + lean;
    const crownY = base + up * height;
    const leaf = (dx, dy, dz) => voxels.push({ x: cx + dx, y: crownY + up * dy, z: z + dz, id: LEAVES });

    if (shape === 'puff' || shape === 'lollipop') {
      const radius = shape === 'puff' ? 2 + (height > 6 ? 1 : 0) : 2;
      for (let dx = -radius; dx <= radius; dx += 1) {
        for (let dz = -radius; dz <= radius; dz += 1) {
          for (let dy = -1; dy <= 2; dy += 1) {
            const spread = Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * (shape === 'puff' ? 1 : 1.6);
            if (spread > radius + 2) continue;
            if (spread === radius + 2 && random() > 0.35) continue;
            leaf(dx, dy, dz);
          }
        }
      }
    } else if (shape === 'mushroom') {
      // a wide flat cap with a wobbly rim
      for (let dx = -3; dx <= 3; dx += 1) {
        for (let dz = -3; dz <= 3; dz += 1) {
          if (Math.abs(dx) + Math.abs(dz) > 4) continue;
          leaf(dx, 0, dz);
          if (Math.abs(dx) + Math.abs(dz) <= 2) leaf(dx, 1, dz);
        }
      }
    } else if (shape === 'hat') {
      // a party hat, four blocks tall
      [3, 2, 2, 1, 0].forEach((radius, dy) => {
        for (let dx = -radius; dx <= radius; dx += 1) {
          for (let dz = -radius; dz <= radius; dz += 1) {
            if (Math.abs(dx) + Math.abs(dz) > radius + 1) continue;
            leaf(dx, dy, dz);
          }
        }
      });
    } else {
      // two lobes drifting apart, like a cloud that lost its other half
      for (const [ox, oy, oz] of [[0, 0, 0], [3, 1, 1]]) {
        for (let dx = -1; dx <= 1; dx += 1) {
          for (let dz = -1; dz <= 1; dz += 1) {
            for (let dy = -1; dy <= 1; dy += 1) {
              if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 2) continue;
              leaf(ox + dx, oy + dy, oz + dz);
            }
          }
        }
      }
    }
    structure(voxels);
  }

  /** A chain bridge: a two wide plank walk, sagging in the middle, with bark posts. */
  function bridge(a, b) {
    const ax = a.cx;
    const az = a.cz;
    const bx = b.cx;
    const bz = b.cz;
    const length = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / length;
    const uz = (bz - az) / length;
    const startX = ax + ux * a.r * 0.86;
    const startZ = az + uz * a.r * 0.86;
    const endX = bx - ux * b.r * 0.86;
    const endZ = bz - uz * b.r * 0.86;
    const startY = a.walk + 1;
    const endY = b.walk + 1;
    const steps = Math.ceil(Math.hypot(endX - startX, endZ - startZ));
    const sideX = -uz;
    const sideZ = ux;
    const voxels = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const x = Math.round(startX + (endX - startX) * t);
      const z = Math.round(startZ + (endZ - startZ) * t);
      const sag = Math.sin(Math.PI * t) * 2.2;
      const y = Math.round(startY + (endY - startY) * t - sag);
      for (const width of [-0.5, 0.5]) {
        voxels.push({ x: Math.round(x + sideX * width), y, z: Math.round(z + sideZ * width), id: PLANKS });
      }
      if (i % 7 === 0) {
        voxels.push({ x: Math.round(x + sideX), y: y + 1, z: Math.round(z + sideZ), id: BARK });
        voxels.push({ x: Math.round(x - sideX), y: y + 1, z: Math.round(z - sideZ), id: BARK });
      }
    }
    structure(voxels);
  }

  /** A cluster of prism crystal bursting out of an ember isle: the ore a pick is for. */
  function crystalOutcrop(isle) {
    const angle = Math.atan2(isle.cz - byId.get('crownisle').cz, isle.cx - byId.get('crownisle').cx) + 1.1;
    const x = Math.round(isle.cx + Math.cos(angle) * isle.r * 0.55);
    const z = Math.round(isle.cz + Math.sin(angle) * isle.r * 0.55);
    const span = isleColumn(isle, x, z);
    if (!span) return;
    const voxels = [];
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, 1], [1, -1]]) {
      voxels.push({ x: x + dx, y: span.top + 1, z: z + dz, id: CRYSTAL });
    }
    for (const [dx, dz] of [[0, 0], [1, 1], [0, 1]]) {
      voxels.push({ x: x + dx, y: span.top + 2, z: z + dz, id: CRYSTAL });
      voxels.push({ x: x + dx, y: span.top + 3, z: z + dz, id: CRYSTAL });
    }
    structure(voxels);
    isle.crystalOutcrop = { x, y: span.top + 2, z };
  }

  /** The marked ring of an upside-down isle's lift, so a walker can see where gravity lets go. */
  function liftPad(lift) {
    const voxels = [];
    for (let dx = -4; dx <= 4; dx += 1) {
      for (let dz = -4; dz <= 4; dz += 1) {
        const d = Math.hypot(dx, dz);
        if (d > lift.radius + 0.4) continue;
        const x = lift.padX + dx;
        const z = lift.padZ + dz;
        if (d > lift.radius - 1.1 || d < 0.9) voxels.push({ x, y: lift.floor - 1, z, id: SEAM });
      }
    }
    structure(voxels);
  }

  for (const isle of isles) {
    const random = createRandom(hash01(isle.index, 11, 5, SEED));
    if (isle.shard !== undefined) {
      const angle = random() * Math.PI * 2;
      const offset = isle.lift ? isle.r * 0.42 : isle.r * 0.34;
      let bx = Math.round(isle.cx + Math.cos(angle) * offset);
      let bz = Math.round(isle.cz + Math.sin(angle) * offset);
      if (isle.lift) {
        // keep the pedestal away from the lift pad so the two never fight for the same ground
        const away = Math.atan2(isle.cz - isle.liftZ, isle.cx - isle.liftX);
        bx = Math.round(isle.cx + Math.cos(away) * isle.r * 0.4);
        bz = Math.round(isle.cz + Math.sin(away) * isle.r * 0.4);
      }
      pedestal(isle, bx, bz, isle.shard);
    }
    if (isle.crown) {
      crown(isle);
      continue;
    }
    if (isle.biome === 'ember') crystalOutcrop(isle);
    const trees = BIOMES[isle.biome].canopy ? 6 + Math.floor(random() * 4) : 0;
    for (let i = 0; i < trees; i += 1) {
      const angle = random() * Math.PI * 2;
      const distance = (0.35 + random() * 0.55) * isle.r;
      const x = Math.round(isle.cx + Math.cos(angle) * distance);
      const z = Math.round(isle.cz + Math.sin(angle) * distance);
      if (isle.pedestal && Math.hypot(x - isle.pedestal.x, z - isle.pedestal.z) < 4) continue;
      if (isle.pad && Math.hypot(x - isle.pad.x, z - isle.pad.z) < 6) continue;
      tree(isle, x, z);
    }
  }
  for (const [aId, bId] of BRIDGES) bridge(byId.get(aId), byId.get(bId));
  for (const lift of lifts) liftPad(lift);

  /** The Crown: six shard sockets around a crystal spire, lit when every shard is home. */
  function crown(isle) {
    const span = isleColumn(isle, isle.cx, isle.cz);
    const floor = span.top + 1;
    const voxels = [];
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dz = -3; dz <= 3; dz += 1) {
        if (Math.hypot(dx, dz) > 3.3) continue;
        voxels.push({ x: isle.cx + dx, y: floor - 1, z: isle.cz + dz, id: CLOUD });
      }
    }
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      voxels.push({ x: isle.cx + dx, y: floor, z: isle.cz + dz, id: SEAM });
    }
    for (let i = 1; i <= 5; i += 1) voxels.push({ x: isle.cx, y: floor + i, z: isle.cz, id: i === 5 ? CRYSTAL : SEAM });
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      const x = Math.round(isle.cx + Math.cos(angle) * 2.2);
      const z = Math.round(isle.cz + Math.sin(angle) * 2.2);
      voxels.push({ x, y: floor, z, id: CRYSTAL });
    }
    structure(voxels);
    isle.crownY = floor + 2.4;
  }

  // The chunks any isle or structure reaches into are made ahead of time; nothing appears
  // afterwards, so a chunk can never miss a neighbour it is meshed against.
  const reach = [];
  for (const isle of isles) {
    reach.push(box(isle.cx - isle.r - 1, isle.walk - isle.depth - 4, isle.cz - isle.r - 1, isle.cx + isle.r + 1, isle.walk + isle.depth + 4, isle.cz + isle.r + 1));
    if (isle.inverted) reach[reach.length - 1] = box(isle.cx - isle.r - 1, isle.walk - 6, isle.cz - isle.r - 1, isle.cx + isle.r + 1, isle.walk + isle.depth + 4, isle.cz + isle.r + 1);
  }
  for (const s of structures) reach.push(s.box);
  for (const b of reach) {
    const c0x = Math.floor(b.minX / CHUNK), c1x = Math.floor(b.maxX / CHUNK);
    const c0y = Math.floor(b.minY / CHUNK), c1y = Math.floor(b.maxY / CHUNK);
    const c0z = Math.floor(b.minZ / CHUNK), c1z = Math.floor(b.maxZ / CHUNK);
    for (let cx = c0x; cx <= c1x; cx += 1) {
      for (let cy = c0y; cy <= c1y; cy += 1) {
        for (let cz = c0z; cz <= c1z; cz += 1) {
          const k = key(cx, cy, cz);
          if (chunks.has(k)) continue;
          chunks.set(k, { cx, cy, cz, data: new Uint8Array(CHUNK_VOLUME), solidCount: 0, built: false });
        }
      }
    }
  }

  /** Carve and fill one chunk from the seed: isles first, then the structures that stand on them. */
  function fillChunk(chunk) {
    const ox = chunk.cx * CHUNK;
    const oy = chunk.cy * CHUNK;
    const oz = chunk.cz * CHUNK;
    const data = chunk.data;
    let solidCount = 0;
    for (const isle of isles) {
      if (ox > isle.cx + isle.r || ox + CHUNK <= isle.cx - isle.r) continue;
      if (oz > isle.cz + isle.r || oz + CHUNK <= isle.cz - isle.r) continue;
      for (let ix = 0; ix < CHUNK; ix += 1) {
        const x = ox + ix;
        for (let iz = 0; iz < CHUNK; iz += 1) {
          const z = oz + iz;
          const span = isleColumn(isle, x, z);
          if (!span) continue;
          // Spurs of rock hanging off the underside: a floating isle's ragged skirt.
          let spur = 0;
          if (!isle.inverted && hash01(x, z, 41, SEED) < 0.24) spur = 1 + Math.floor(hash01(x, z, 43, SEED) * 3);
          const bottom = span.bottom - spur;
          for (let iy = 0; iy < CHUNK; iy += 1) {
            const y = oy + iy;
            if (y < bottom || y > span.top || y < 0 || y >= WORLD_TOP) continue;
            const depth = isle.inverted ? y - span.bottom : span.top - y;
            let id = blockAtDepth(isle, depth);
            if (depth > 2) {
              if (noise3(x * 0.17, y * 0.2, z * 0.17, SEED + 7) > 0.7) id = AIR;
              else if (hash01(x, y, z, SEED + 21) < (isle.biome === 'ember' ? 0.03 : 0.012)) id = SHARD_ORE;
            }
            if (id !== AIR) {
              data[iy * CHUNK * CHUNK + iz * CHUNK + ix] = id;
              solidCount += 1;
            }
          }
        }
      }
    }
    const chunkBox = box(ox, oy, oz, ox + CHUNK - 1, oy + CHUNK - 1, oz + CHUNK - 1);
    for (const s of structures) {
      if (!boxOverlaps(s.box, chunkBox)) continue;
      for (const v of s.voxels) {
        if (v.x < ox || v.x >= ox + CHUNK) continue;
        if (v.y < oy || v.y >= oy + CHUNK) continue;
        if (v.z < oz || v.z >= oz + CHUNK) continue;
        if (v.y < 0 || v.y >= WORLD_TOP) continue;
        const index = (v.y - oy) * CHUNK * CHUNK + (v.z - oz) * CHUNK + (v.x - ox);
        if (data[index] === AIR) solidCount += 1;
        data[index] = v.id;
      }
    }
    chunk.solidCount = solidCount;
    chunk.built = true;
  }

  for (const chunk of chunks.values()) fillChunk(chunk);

  /** The chunk holding a block, or undefined outside the world. */
  function chunkAt(x, y, z) {
    return chunks.get(key(Math.floor(x / CHUNK), Math.floor(y / CHUNK), Math.floor(z / CHUNK)));
  }

  function getBlock(x, y, z) {
    if (y < 0 || y >= WORLD_TOP) return AIR;
    const chunk = chunks.get(key(Math.floor(x / CHUNK), Math.floor(y / CHUNK), Math.floor(z / CHUNK)));
    if (!chunk) return AIR;
    return chunk.data[(y & 15) * CHUNK * CHUNK + (z & 15) * CHUNK + (x & 15)];
  }

  function isSolid(x, y, z) {
    return BLOCKS[getBlock(x, y, z)].solid === true;
  }

  /** Write one block, marking its chunk (and any neighbour whose edge it shows through) for a redraw. */
  function setBlock(x, y, z, id) {
    if (y < 0 || y >= WORLD_TOP) return false;
    const chunk = chunks.get(key(Math.floor(x / CHUNK), Math.floor(y / CHUNK), Math.floor(z / CHUNK)));
    if (!chunk) return false;
    chunk.data[(y & 15) * CHUNK * CHUNK + (z & 15) * CHUNK + (x & 15)] = id;
    touch(chunk);
    return true;
  }

  /** Queue a chunk, and the neighbours an edge block is drawn against, to be meshed again. */
  function touch(chunk) {
    dirty.add(key(chunk.cx, chunk.cy, chunk.cz));
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (!dx && !dy && !dz) continue;
          const k = key(chunk.cx + dx, chunk.cy + dy, chunk.cz + dz);
          if (chunks.has(k)) dirty.add(k);
        }
      }
    }
  }

  /**
   * Which way gravity pulls at a point: -1 down, +1 up. A lift pad carries a walker up to the isle
   * above it, an upside-down isle holds one to its underside, and everywhere else is sky.
   */
  function gravityAt(x, y, z) {
    for (const lift of lifts) {
      if (Math.hypot(x - (lift.padX + 0.5), z - (lift.padZ + 0.5)) <= lift.radius) {
        if (y > lift.floor - 1.4 && y < lift.ceiling + 1.6) return 1;
      }
    }
    for (const isle of isles) {
      if (!isle.inverted) continue;
      const d = Math.hypot(x - isle.cx, z - isle.cz);
      if (d <= isle.r + 1 && y >= isle.walk - 7 && y <= isle.walk + 3) return 1;
    }
    return -1;
  }

  /** The isle whose footprint holds a column, for respawns and for the isle name in the HUD. */
  function isleUnder(x, z) {
    let best = null;
    let bestDistance = Infinity;
    for (const isle of isles) {
      const d = Math.hypot(x - isle.cx, z - isle.cz);
      if (d < isle.r && d < bestDistance) {
        best = isle;
        bestDistance = d;
      }
    }
    return best;
  }

  /** A safe standing point on an isle: the middle of its flat crown, just above the crust. */
  function spawnPoint(isle) {
    const span = isleColumn(isle, isle.cx, isle.cz) ?? { top: isle.walk, bottom: isle.walk };
    const y = isle.inverted ? span.bottom - 2.05 : span.top + 1.05;
    return { x: isle.cx + 0.5, y, z: isle.cz + 0.5 };
  }

  const start = byId.get('dawnrest');
  const crownIsle = byId.get('crownisle');

  return {
    chunks,
    isles,
    byId,
    shards,
    lifts,
    structures,
    getBlock,
    isSolid,
    setBlock,
    gravityAt,
    isleUnder,
    isleAtBlock: (x, y, z) => isleAtBlock(isles, x, y, z),
    spawnPoint,
    start,
    crownIsle,
    takeDirty() {
      const taken = [...dirty];
      dirty.clear();
      return taken;
    },
    markAllDirty() {
      for (const k of chunks.keys()) dirty.add(k);
    },
    stats() {
      let solid = 0;
      for (const chunk of chunks.values()) solid += chunk.solidCount;
      return { chunks: chunks.size, solid };
    },
  };
}
