// The game's own art, drawn in code: a 16 pixel atlas of every block face, a crack sheet for a
// block being mined, a sky gradient, a soft sun and the cloud sprites of the cloud sea. Nothing
// is loaded from outside the game folder, so the whole look is procedural and the game is offline.
import { TILE } from './config.js';
import { createRandom } from './noise.js';

export const TILE_SIZE = 16;
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 2;

/** A canvas of the atlas's size with a 2d context. */
function sheet(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, g: canvas.getContext('2d') };
}

/** Fill one atlas cell with `paint(g, size)`, clipped to the cell. */
function cell(g, index, paint) {
  const x = (index % ATLAS_COLS) * TILE_SIZE;
  const y = Math.floor(index / ATLAS_COLS) * TILE_SIZE;
  g.save();
  g.beginPath();
  g.rect(x, y, TILE_SIZE, TILE_SIZE);
  g.clip();
  g.translate(x, y);
  paint(g, TILE_SIZE);
  g.restore();
}

/** A speckled coat: base colour, then `count` pixels of each extra tone. */
function speckle(g, size, base, tones, count, random) {
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (const [tone, share] of tones) {
    g.fillStyle = tone;
    for (let i = 0; i < count * share; i += 1) g.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1, 1);
  }
}

/** The block atlas: one 16 pixel tile per entry of TILE. */
export function drawBlockAtlas() {
  const { canvas, g } = sheet(TILE_SIZE * ATLAS_COLS, TILE_SIZE * ATLAS_ROWS);
  g.imageSmoothingEnabled = false;
  const random = createRandom(0x51a7);

  cell(g, TILE.grassTop, (c, s) => {
    speckle(c, s, '#63b64a', [['#79cc5c', 0.5], ['#4d9b3c', 0.5], ['#a5e07a', 0.16]], 150, random);
    c.fillStyle = '#8fd96a';
    for (let i = 0; i < 10; i += 1) c.fillRect(Math.floor(random() * s), Math.floor(random() * s), 1, 2);
  });
  cell(g, TILE.grassSide, (c, s) => {
    speckle(c, s, '#8a6242', [['#a0754f', 0.5], ['#6f4d33', 0.5]], 120, random);
    c.fillStyle = '#63b64a';
    c.fillRect(0, 0, s, 4);
    c.fillStyle = '#79cc5c';
    for (let x = 0; x < s; x += 2) c.fillRect(x, 4, 1, 1 + Math.floor(random() * 3));
  });
  cell(g, TILE.dirt, (c, s) => speckle(c, s, '#8a6242', [['#a0754f', 0.5], ['#6d4a31', 0.5], ['#5c3f2a', 0.2]], 140, random));
  cell(g, TILE.stone, (c, s) => {
    speckle(c, s, '#9aa6b8', [['#b4c0d0', 0.5], ['#8492a6', 0.5]], 130, random);
    c.fillStyle = '#7b889c';
    for (let i = 0; i < 4; i += 1) c.fillRect(Math.floor(random() * s), Math.floor(random() * s), 4, 1);
  });
  cell(g, TILE.bark, (c, s) => {
    speckle(c, s, '#7b5334', [['#8d6140', 0.5], ['#5f3f28', 0.5]], 100, random);
    c.fillStyle = '#5f3f28';
    for (let x = 1; x < s; x += 4) c.fillRect(x, 0, 1, s);
    c.fillStyle = '#a27450';
    for (let x = 3; x < s; x += 5) c.fillRect(x, 0, 1, s);
  });
  cell(g, TILE.planks, (c, s) => {
    c.fillStyle = '#cf9f66';
    c.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      c.fillStyle = y % 8 === 0 ? '#d9ac74' : '#c3915a';
      c.fillRect(0, y, s, 3);
      c.fillStyle = '#8f6640';
      c.fillRect(0, y + 3, s, 1);
      c.fillRect((y * 3) % s, y, 1, 3);
    }
  });
  cell(g, TILE.leaves, (c, s) => {
    speckle(c, s, '#3f8f45', [['#54ab54', 0.5], ['#2d6f36', 0.5], ['#7ac96a', 0.2]], 170, random);
    c.fillStyle = '#245c2c';
    for (let i = 0; i < 6; i += 1) c.fillRect(Math.floor(random() * s), Math.floor(random() * s), 2, 2);
  });
  cell(g, TILE.crystal, (c, s) => {
    c.fillStyle = '#4fd6ef';
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#8df2ff';
    c.beginPath();
    c.moveTo(0, s);
    c.lineTo(s * 0.5, 0);
    c.lineTo(s, s);
    c.closePath();
    c.fill();
    c.fillStyle = '#2aa9c9';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(s * 0.45, 0);
    c.lineTo(0, s * 0.6);
    c.closePath();
    c.fill();
    c.fillStyle = '#eaffff';
    c.fillRect(s * 0.55, s * 0.2, 2, 6);
  });
  cell(g, TILE.frost, (c, s) => {
    speckle(c, s, '#dbeefc', [['#f4fbff', 0.6], ['#bcd9ef', 0.5], ['#9fc6e6', 0.25]], 150, random);
  });
  cell(g, TILE.ember, (c, s) => {
    speckle(c, s, '#c25c3d', [['#d97a4f', 0.5], ['#9c452c', 0.5], ['#7d3a26', 0.3]], 150, random);
    c.fillStyle = '#ffb347';
    for (let i = 0; i < 6; i += 1) c.fillRect(Math.floor(random() * s), Math.floor(random() * s), 2, 1);
  });
  cell(g, TILE.shardOre, (c, s) => {
    speckle(c, s, '#9aa6b8', [['#8492a6', 0.5], ['#b4c0d0', 0.4]], 90, random);
    c.fillStyle = '#63f2ff';
    for (const [x, y] of [[3, 3], [10, 5], [6, 11], [12, 12]]) {
      c.fillRect(x, y, 2, 2);
      c.fillStyle = '#d6ffff';
      c.fillRect(x, y, 1, 1);
      c.fillStyle = '#63f2ff';
    }
  });
  cell(g, TILE.cloud, (c, s) => {
    speckle(c, s, '#ffffff', [['#f2f9ff', 0.6], ['#dcecfb', 0.4]], 110, random);
    c.fillStyle = '#e3f1fc';
    for (let i = 0; i < 5; i += 1) c.fillRect(Math.floor(random() * s), Math.floor(random() * s), 3, 2);
  });
  cell(g, TILE.seam, (c, s) => {
    c.fillStyle = '#33445f';
    c.fillRect(0, 0, s, s);
    speckle(c, s, '#33445f', [['#3f5474', 0.5], ['#28364d', 0.5]], 80, random);
    c.strokeStyle = '#7df3ff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, s * 0.2);
    c.lineTo(s, s * 0.8);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, s * 0.25);
    c.lineTo(s, s * 0.85);
    c.stroke();
  });
  return canvas;
}

/** Four crack stages in a row, drawn white on transparent so they tint over any block. */
export function drawCrackSheet() {
  const { canvas, g } = sheet(TILE_SIZE * 4, TILE_SIZE);
  const random = createRandom(0xc4ac);
  for (let stage = 0; stage < 4; stage += 1) {
    g.save();
    g.translate(stage * TILE_SIZE, 0);
    g.strokeStyle = 'rgba(12,20,32,0.85)';
    g.lineWidth = 1;
    const cracks = 2 + stage * 2;
    for (let i = 0; i < cracks; i += 1) {
      let x = Math.floor(random() * TILE_SIZE);
      let y = Math.floor(random() * TILE_SIZE);
      g.beginPath();
      g.moveTo(x + 0.5, y + 0.5);
      for (let step = 0; step < 3 + stage; step += 1) {
        x += Math.round((random() - 0.5) * 6);
        y += Math.round((random() - 0.5) * 6);
        g.lineTo(x + 0.5, y + 0.5);
      }
      g.stroke();
    }
    g.restore();
  }
  return canvas;
}

/** The sky: a vertical gradient from deep blue overhead to pale haze at the horizon. */
export function drawSkyGradient() {
  const { canvas, g } = sheet(8, 256);
  const gradient = g.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#2a78d2');
  gradient.addColorStop(0.35, '#57a6ec');
  gradient.addColorStop(0.62, '#9ad5f7');
  gradient.addColorStop(0.82, '#ffe9d0');
  gradient.addColorStop(1, '#fff7e6');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 8, 256);
  return canvas;
}

/** A soft round sun (or a shard's glow), white hot in the middle. */
export function drawGlow(inner = 'rgba(255,247,206,1)', outer = 'rgba(255,224,140,0)') {
  const { canvas, g } = sheet(128, 128);
  const gradient = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.35, 'rgba(255,250,220,0.85)');
  gradient.addColorStop(1, outer);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  return canvas;
}

/** One soft cloud puff for the cloud sea below the isles. */
export function drawCloudPuff() {
  const { canvas, g } = sheet(256, 128);
  const random = createRandom(0xc10d);
  g.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 22; i += 1) {
    const x = 30 + random() * 196;
    const y = 46 + random() * 42;
    const r = 16 + random() * 34;
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.55, 'rgba(246,252,255,0.55)');
    gradient.addColorStop(1, 'rgba(230,244,255,0)');
    g.fillStyle = gradient;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return canvas;
}

/** A cloud with a face: the smiling puffballs that float inside the archipelago. */
export function drawCloudFace() {
  const { canvas, g } = sheet(256, 160);
  const random = createRandom(0xf4c3);
  g.clearRect(0, 0, 256, 160);
  const lobes = [
    [86, 96, 46],
    [128, 74, 52],
    [172, 96, 42],
    [62, 104, 32],
    [196, 106, 30],
  ];
  for (const [x, y, r] of lobes) {
    const gradient = g.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.7, 'rgba(240,250,255,0.96)');
    gradient.addColorStop(1, 'rgba(214,238,255,0)');
    g.fillStyle = gradient;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // Eyes, a smile and warm cheeks, all soft-edged so they read at a distance.
  g.fillStyle = '#3b4f6b';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(128 + side * 26, 88, 8, 11, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(128 + side * 26 - 3, 84, 3, 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#3b4f6b';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(128, 98, 18, 0.22 * Math.PI, 0.78 * Math.PI);
  g.stroke();
  for (const side of [-1, 1]) {
    const flush = g.createRadialGradient(128 + side * 52, 104, 2, 128 + side * 52, 104, 16);
    flush.addColorStop(0, 'rgba(255,150,175,0.75)');
    flush.addColorStop(1, 'rgba(255,150,175,0)');
    g.fillStyle = flush;
    g.beginPath();
    g.arc(128 + side * 52, 104, 16, 0, Math.PI * 2);
    g.fill();
  }
  // A couple of sparkles so the cloud looks pleased with itself.
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 14; i += 1) {
    g.fillRect(40 + random() * 176, 34 + random() * 24, 3, 3);
  }
  return canvas;
}

/** A friendly face for a buddy block: a warm cream cube with two eyes, a smile and a blush. */
export function drawFriendFace() {
  const { canvas, g } = sheet(64, 64);
  g.fillStyle = '#fff3e0';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255, 214, 170, 0.5)';
  g.fillRect(0, 56, 64, 8);
  g.fillStyle = '#2c3c52';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(32 + side * 11, 26, 4, 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (const side of [-1, 1]) g.fillRect(32 + side * 11 - 1, 24, 2, 2);
  g.strokeStyle = '#2c3c52';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(32, 34, 10, 0.18 * Math.PI, 0.82 * Math.PI);
  g.stroke();
  for (const side of [-1, 1]) {
    const flush = g.createRadialGradient(32 + side * 20, 36, 1, 32 + side * 20, 36, 9);
    flush.addColorStop(0, 'rgba(255,160,180,0.8)');
    flush.addColorStop(1, 'rgba(255,160,180,0)');
    g.fillStyle = flush;
    g.beginPath();
    g.arc(32 + side * 20, 36, 9, 0, Math.PI * 2);
    g.fill();
  }
  return canvas;
}

/** Wrap a canvas as a THREE texture; `nearest` keeps the block pixels crisp. */
export function toTexture(canvas, { nearest = false, clamp = true } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (nearest) {
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
  }
  if (clamp) {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 1;
  return texture;
}

/** The atlas as a data URL, for the interface's block icons. */
export function atlasDataUrl(canvas) {
  return canvas.toDataURL('image/png');
}
