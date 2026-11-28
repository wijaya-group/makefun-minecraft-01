// Turning chunks into triangles: every visible block face becomes a quad, the six faces of a block
// are shaded by which way they look, and each corner is darkened by the blocks that crowd it, so
// the isles read as solid shapes instead of noise. Glowing blocks go in a second material group,
// drawn unlit so a crystal or a seam stone shines. Rebuilding one chunk is all a mined block costs.
import { AIR, BLOCKS, CHUNK } from './config.js';
import { ATLAS_COLS, ATLAS_ROWS } from './textures.js';

/** The six faces: their normal, the quad's two edges and its first corner, and how bright they are. */
const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], p: [1, 0, 1], light: 0.84, side: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], p: [0, 0, 0], light: 0.84, side: 'side' },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], p: [0, 1, 1], light: 1, side: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], p: [0, 0, 0], light: 0.56, side: 'bottom' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], p: [0, 0, 1], light: 0.73, side: 'side' },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], p: [1, 0, 0], light: 0.73, side: 'side' },
];

/** Where a tile sits in the atlas, inset by half a texel so neighbouring tiles never bleed in. */
function tileUv(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const insetU = 0.5 / (ATLAS_COLS * 16);
  const insetV = 0.5 / (ATLAS_ROWS * 16);
  const u0 = col / ATLAS_COLS + insetU;
  const u1 = (col + 1) / ATLAS_COLS - insetU;
  const v1 = 1 - row / ATLAS_ROWS - insetV;
  const v0 = 1 - (row + 1) / ATLAS_ROWS + insetV;
  return [u0, v0, u1, v1];
}

/** How dark a corner of a face is, from the three blocks that touch it: 3 open, 0 boxed in. */
function cornerOcclusion(side1, side2, corner) {
  if (side1 && side2) return 0;
  return 3 - (side1 + side2 + corner);
}

/**
 * Mesh one chunk. Returns a geometry with two groups (lit blocks, then glowing blocks) or null
 * when the chunk holds nothing to draw.
 */
export function meshChunk(world, chunk) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const litIndices = [];
  const glowIndices = [];
  const ox = chunk.cx * CHUNK;
  const oy = chunk.cy * CHUNK;
  const oz = chunk.cz * CHUNK;

  for (let y = 0; y < CHUNK; y += 1) {
    for (let z = 0; z < CHUNK; z += 1) {
      for (let x = 0; x < CHUNK; x += 1) {
        const id = chunk.data[y * CHUNK * CHUNK + z * CHUNK + x];
        if (id === AIR) continue;
        const block = BLOCKS[id];
        const wx = ox + x;
        const wy = oy + y;
        const wz = oz + z;
        for (const face of FACES) {
          const nx = wx + face.n[0];
          const ny = wy + face.n[1];
          const nz = wz + face.n[2];
          if (BLOCKS[world.getBlock(nx, ny, nz)].solid) continue;
          const uv = tileUv(block.tiles[face.side]);
          const base = positions.length / 3;
          for (let cornerIndex = 0; cornerIndex < 4; cornerIndex += 1) {
            const du = cornerIndex === 1 || cornerIndex === 2 ? 1 : 0;
            const dv = cornerIndex >= 2 ? 1 : 0;
            positions.push(
              wx + face.p[0] + face.u[0] * du + face.v[0] * dv,
              wy + face.p[1] + face.u[1] * du + face.v[1] * dv,
              wz + face.p[2] + face.u[2] * du + face.v[2] * dv,
            );
            normals.push(face.n[0], face.n[1], face.n[2]);
            uvs.push(du ? uv[2] : uv[0], dv ? uv[3] : uv[1]);
            const su = du ? 1 : -1;
            const sv = dv ? 1 : -1;
            const side1 = BLOCKS[world.getBlock(nx + face.u[0] * su, ny + face.u[1] * su, nz + face.u[2] * su)].solid ? 1 : 0;
            const side2 = BLOCKS[world.getBlock(nx + face.v[0] * sv, ny + face.v[1] * sv, nz + face.v[2] * sv)].solid ? 1 : 0;
            const diagonal = BLOCKS[
              world.getBlock(
                nx + face.u[0] * su + face.v[0] * sv,
                ny + face.u[1] * su + face.v[1] * sv,
                nz + face.u[2] * su + face.v[2] * sv,
              )
            ].solid ? 1 : 0;
            const ao = cornerOcclusion(side1, side2, diagonal);
            const shade = face.light * (0.6 + 0.133 * ao);
            colors.push(shade, shade, shade);
          }
          const indices = block.glow ? glowIndices : litIndices;
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  if (!litIndices.length && !glowIndices.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const index = litIndices.concat(glowIndices);
  geometry.setIndex(index);
  if (litIndices.length) geometry.addGroup(0, litIndices.length, 0);
  if (glowIndices.length) geometry.addGroup(litIndices.length, glowIndices.length, 1);
  geometry.computeBoundingSphere();
  return geometry;
}

/** The materials a chunk geometry uses: the sunlit blocks, then the glowing ones. */
export function chunkMaterials(atlas) {
  const lit = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true });
  return [lit, glow];
}

/** Adds and redraws the chunk meshes of a world as its blocks change. */
export function createChunkRenderer(scene, world, materials) {
  const meshes = new Map();
  const keyOf = (chunk) => `${chunk.cx},${chunk.cy},${chunk.cz}`;

  function rebuild(chunk) {
    const key = keyOf(chunk);
    const existing = meshes.get(key);
    if (existing) {
      scene.remove(existing);
      existing.geometry.dispose();
      meshes.delete(key);
    }
    const geometry = meshChunk(world, chunk);
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.frustumCulled = true;
    mesh.matrixAutoUpdate = false;
    meshes.set(key, mesh);
    scene.add(mesh);
  }

  function buildAll() {
    for (const chunk of world.chunks.values()) rebuild(chunk);
  }

  /** Redraw every chunk touched since the last call (mining, building). */
  function flush() {
    for (const key of world.takeDirty()) {
      const chunk = world.chunks.get(key);
      if (chunk) rebuild(chunk);
    }
  }

  return { buildAll, flush, rebuild, meshes };
}
