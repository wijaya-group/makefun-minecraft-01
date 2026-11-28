// The interface: hearts and shard pips in the corner, the compass to the Crown, the gravity chip
// that turns over when the world does, the nine pocket hotbar, the block pack behind E, and the
// title, pause, lost and crowned screens. It is all plain DOM over the canvas, so the words stay
// crisp at any size and the game code never has to draw a letter.
import { HOTBAR, SHARDS, HEARTS, BLOCKS, PALETTE } from './config.js';
import { ATLAS_COLS, ATLAS_ROWS, TILE_SIZE } from './textures.js';

/** Point an element at one tile of the block atlas, without a stylesheet rule per block. */
function paintIcon(element, atlasUrl, tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  element.style.backgroundImage = `url("${atlasUrl}")`;
  element.style.backgroundSize = `${ATLAS_COLS * 100}% ${ATLAS_ROWS * 100}%`;
  element.style.backgroundPosition = `${(col / (ATLAS_COLS - 1)) * 100}% ${(row / (ATLAS_ROWS - 1)) * 100}%`;
}

export function createUi({ atlasUrl, onStart, onRestart, onResume, onMute }) {
  const el = (id) => document.getElementById(id);
  const hud = el('hud');
  const hearts = el('hearts');
  const pips = el('shard-pips');
  const shardCount = el('shard-count');
  const gravityChip = el('gravity-chip');
  const goalDistance = el('goal-distance');
  const goalName = el('goal-name');
  const compass = el('compass');
  const hotbar = el('hotbar');
  const toast = el('toast');
  const flash = el('flash');
  const banner = el('flip-banner');
  const screens = {
    title: el('title-screen'),
    pause: el('pause-screen'),
    lost: el('lose-screen'),
    won: el('win-screen'),
    pack: el('pack-screen'),
  };
  const stats = {
    time: [el('stat-time'), el('stat-time-win')],
    mined: [el('stat-mined'), el('stat-mined-win')],
    placed: [el('stat-placed'), el('stat-placed-win')],
    shards: [el('stat-shards'), el('stat-shards-win')],
  };

  let toastTimer = 0;
  let flashTimer = 0;

  for (let i = 0; i < HEARTS; i += 1) {
    const heart = document.createElement('span');
    heart.className = 'heart';
    heart.textContent = '♥';
    hearts.appendChild(heart);
  }
  for (let i = 0; i < SHARDS; i += 1) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    pips.appendChild(pip);
  }

  const slots = HOTBAR.map((id, index) => {
    const slot = document.createElement('button');
    slot.className = 'slot';
    slot.type = 'button';
    const label = document.createElement('span');
    label.className = 'key';
    label.textContent = String(index + 1);
    const icon = document.createElement('span');
    icon.className = 'icon';
    paintIcon(icon, atlasUrl, BLOCKS[id].tiles.top);
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = '0';
    slot.append(label, icon, count);
    slot.addEventListener('click', (event) => {
      event.stopPropagation();
      hotbar.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: index }));
    });
    hotbar.appendChild(slot);
    return slot;
  });

  el('play-button').addEventListener('click', (event) => {
    event.stopPropagation();
    onStart();
  });
  el('restart-button').addEventListener('click', (event) => {
    event.stopPropagation();
    onRestart();
  });
  el('resume-button').addEventListener('click', (event) => {
    event.stopPropagation();
    onResume();
  });
  el('again-button').addEventListener('click', (event) => {
    event.stopPropagation();
    onRestart();
  });
  el('mute-button').addEventListener('click', (event) => {
    event.stopPropagation();
    onMute();
  });

  const packRows = new Map();
  const pack = el('pack-list');
  for (const id of HOTBAR) {
    const row = document.createElement('div');
    row.className = 'pack-row';
    const icon = document.createElement('span');
    icon.className = 'icon';
    paintIcon(icon, atlasUrl, BLOCKS[id].tiles.top);
    const name = document.createElement('span');
    name.className = 'pack-name';
    name.textContent = BLOCKS[id].name;
    const count = document.createElement('span');
    count.className = 'pack-count';
    count.textContent = '0';
    row.append(icon, name, count);
    pack.appendChild(row);
    packRows.set(id, count);
  }

  const api = {
    setShards(count) {
      [...pips.children].forEach((pip, index) => pip.classList.toggle('filled', index < count));
      shardCount.textContent = `${count} / ${SHARDS}`;
    },
    setHearts(count) {
      [...hearts.children].forEach((heart, index) => heart.classList.toggle('lost', index >= count));
    },
    setGoal(name, distance, angle) {
      goalName.textContent = name;
      goalDistance.textContent = `${Math.max(0, Math.round(distance))} m`;
      compass.style.transform = `rotate(${angle}rad)`;
    },
    setGravity(inverted) {
      gravityChip.classList.toggle('flipped', inverted);
      gravityChip.textContent = inverted ? 'Gravity · flipped ↑' : 'Gravity · down ↓';
      hud.classList.toggle('upside', inverted);
    },
    setHotbar(selected, counts) {
      slots.forEach((slot, index) => {
        const id = HOTBAR[index];
        slot.classList.toggle('active', index === selected);
        slot.querySelector('.count').textContent = String(counts[id] ?? 0);
        slot.classList.toggle('empty', (counts[id] ?? 0) <= 0);
      });
      for (const [id, node] of packRows) node.textContent = String(counts[id] ?? 0);
    },
    /** Show the crosshair where the aimed block is on screen, or hide it when nothing is aimed at. */
    setCrosshair(screenPoint) {
      const crosshair = document.getElementById('crosshair');
      if (!screenPoint) {
        crosshair.classList.remove('show');
        return;
      }
      crosshair.classList.add('show');
      crosshair.style.left = `${Math.max(4, Math.min(96, screenPoint.x))}%`;
      crosshair.style.top = `${Math.max(6, Math.min(94, screenPoint.y))}%`;
    },
    showToast(text, tone = 'default', ms = 1500) {
      toast.textContent = text;
      toast.className = `toast show ${tone}`;
      toastTimer = ms;
    },
    /** The small line under the banner: whatever cheeky thing the sky is saying this time. */
    setFlipQuip(text) {
      const quip = el('flip-quip');
      if (quip) quip.textContent = text;
    },
    flipBanner(hold = false) {
      banner.classList.remove('show');
      // restart the animation even when flips come quickly
      void banner.offsetWidth;
      banner.classList.add('show');
      // a staged screenshot holds the words still instead of catching them mid-animation
      banner.style.animation = hold ? 'none' : '';
      banner.style.opacity = hold ? '1' : '';
    },
    flashScreen(color = 'rgba(150,240,255,0.5)') {
      flash.style.background = color;
      flash.classList.add('show');
      flashTimer = 0.45;
    },
    setStats({ time, mined, placed, shards }) {
      for (const node of stats.time) node.textContent = time;
      for (const node of stats.mined) node.textContent = String(mined);
      for (const node of stats.placed) node.textContent = String(placed);
      for (const node of stats.shards) node.textContent = `${shards} / ${SHARDS}`;
    },
    screen(name) {
      for (const [key, node] of Object.entries(screens)) node.classList.toggle('hidden', key !== name);
    },
    hideScreens() {
      for (const node of Object.values(screens)) node.classList.add('hidden');
    },
    setPackOpen(open) {
      screens.pack.classList.toggle('hidden', !open);
    },
    tick(dt) {
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) toast.classList.remove('show');
      }
      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) flash.classList.remove('show');
      }
    },
  };

  return api;
}
