// The rules of a run: one explorer, seven isles, six shards and three hearts. This is where the
// world, the body, the crosshair, the pockets, the sound and the interface meet — a shard taken,
// a fall into the clouds, the crown lit, and the clock that stops when the run does.
import { BLOCKS, HEARTS, SHARDS, STARTING_BLOCKS, AIR, HOTBAR, STEP, QUIPS } from './config.js';
import { createWorld } from './world.js';
import { createPlayer, createAvatar } from './player.js';
import { createInteraction } from './interaction.js';
import { createInventory } from './inventory.js';
import { createScene } from './scene.js';
import { createUi } from './ui.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_WON = 'won';

/** Where a world point falls on the screen, as percentages, or null when it is behind the camera. */
function projectToScreen(camera, x, y, z) {
  const point = new window.THREE.Vector3(x, y, z).project(camera);
  if (point.z > 1) return null;
  return { x: (point.x * 0.5 + 0.5) * 100, y: (-point.y * 0.5 + 0.5) * 100 };
}

/** Seconds as m:ss. */
export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function createGame(canvas) {
  const world = createWorld();
  const avatar = createAvatar();
  const view = createScene(canvas, world, avatar);
  view.buildWorld();

  const audio = createAudio();
  const inventory = createInventory();
  const player = createPlayer(world);
  const interaction = createInteraction(world, inventory, player);
  const input = createInput(canvas);
  const ui = createUi({
    atlasUrl: view.atlasUrl,
    onStart: () => start(),
    onRestart: () => restart(),
    onResume: () => resume(),
    onMute: () => audio.setMuted(!audio.isMuted()),
  });

  let flipCount = 0;

  const run = {
    mode: MODE_TITLE,
    time: 0,
    hearts: HEARTS,
    shards: 0,
    mined: 0,
    placed: 0,
    packOpen: false,
    edits: [],
    lastHit: null,
    shotTarget: null,
    flashTimer: 0,
  };

  player.place(world.spawnPoint(world.start));
  player.camera.yaw = Math.atan2(world.crownIsle.cx - world.start.cx, world.crownIsle.cz - world.start.cz);
  player.camera.pitch = -0.12;
  player.state.facing = player.camera.yaw;

  /** Reset the run's counters, the shards and everything mined or built, in reverse order. */
  function restoreWorld() {
    for (let i = run.edits.length - 1; i >= 0; i -= 1) {
      const edit = run.edits[i];
      world.setBlock(edit.x, edit.y, edit.z, edit.was);
    }
    run.edits.length = 0;
    for (const shard of world.shards) shard.collected = false;
    for (const visual of view.shardVisuals) {
      visual.mesh.visible = true;
      visual.halo.visible = true;
      visual.pillar.visible = true;
    }
    world.markAllDirty();
    view.flush();
  }

  function resetRun() {
    restoreWorld();
    for (const id of HOTBAR) {
      inventory.counts[id] = STARTING_BLOCKS[id] ?? 0;
    }
    inventory.select(0);
    run.time = 0;
    run.hearts = HEARTS;
    run.shards = 0;
    run.mined = 0;
    run.placed = 0;
    run.packOpen = false;
    run.shotTarget = null;
    player.state.lastIsle = world.start;
    player.place(world.spawnPoint(world.start));
    player.camera.yaw = Math.atan2(world.crownIsle.cx - world.start.cx, world.crownIsle.cz - world.start.cz);
    player.camera.pitch = -0.1;
    player.camera.distance = 6.4;
    player.camera.height = 0.6;
    player.camera.roll = 0;
    player.state.facing = player.camera.yaw;
    refreshHud();
  }

  function refreshHud() {
    ui.setShards(run.shards);
    ui.setHearts(run.hearts);
    ui.setHotbar(inventory.state.slot, inventory.counts);
    ui.setGravity(player.state.grav === 1);
  }

  function start() {
    audio.ensure();
    audio.click();
    ui.hideScreens();
    run.mode = MODE_PLAY;
    input.requestLock();
  }

  function resume() {
    ui.hideScreens();
    run.mode = MODE_PLAY;
    input.requestLock();
  }

  function restart() {
    resetRun();
    ui.hideScreens();
    run.mode = MODE_PLAY;
    input.requestLock();
  }

  function pause() {
    run.mode = MODE_PAUSED;
    ui.screen('pause');
  }

  function lose() {
    run.mode = MODE_LOST;
    ui.setStats({ time: formatTime(run.time), mined: run.mined, placed: run.placed, shards: run.shards });
    ui.screen('lost');
    audio.lose();
    if (document.exitPointerLock) document.exitPointerLock();
  }

  function win() {
    run.mode = MODE_WON;
    ui.setStats({ time: formatTime(run.time), mined: run.mined, placed: run.placed, shards: run.shards });
    ui.screen('won');
    audio.win();
    if (document.exitPointerLock) document.exitPointerLock();
    const crown = world.crownIsle;
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      view.burst(crown.cx + 0.5 + Math.cos(angle) * 2.6, (crown.crownY ?? crown.walk + 8) + 1, crown.cz + 0.5 + Math.sin(angle) * 2.6, 0xffe27a, 3, 6);
    }
  }

  /** A fall out of the sky costs a heart and puts the explorer back on the last isle they stood on. */
  function fall() {
    run.hearts -= 1;
    audio.hurt();
    ui.flashScreen('rgba(255, 92, 110, 0.5)');
    ui.setHearts(run.hearts);
    if (run.hearts <= 0) {
      lose();
      return;
    }
    const isle = player.state.lastIsle ?? world.start;
    player.place(world.spawnPoint(isle));
    ui.showToast(`${QUIPS.fall[run.hearts % QUIPS.fall.length]} · ${run.hearts} ${run.hearts === 1 ? 'heart' : 'hearts'} left`, 'gold', 1700);
  }

  /** Take any shard the explorer is standing close enough to touch. */
  function collectShards() {
    const px = player.state.x;
    const py = player.state.y + 0.9;
    const pz = player.state.z;
    for (const shard of world.shards) {
      if (shard.collected) continue;
      if (Math.hypot(shard.x - px, shard.y - py, shard.z - pz) > 1.95) continue;
      shard.collected = true;
      run.shards += 1;
      audio.shard();
      view.puff.cheer();
      ui.setShards(run.shards);
      ui.flashScreen('rgba(160, 250, 255, 0.55)');
      ui.showToast(
        run.shards === SHARDS ? 'Every shard! Puff is doing loops' : `Sky shard ${run.shards} of ${SHARDS} · ${QUIPS.shard[run.shards % QUIPS.shard.length]}`,
        'shard',
        2000,
      );
      view.burst(shard.x, shard.y, shard.z, 0x9cf7ff, 16, 4.5);
    }
  }

  /** The Crown lights when all six shards are home, and crowns the explorer who reaches it. */
  function checkCrown() {
    const crown = world.crownIsle;
    const near = Math.hypot(player.state.x - (crown.cx + 0.5), player.state.y - (crown.crownY ?? crown.walk + 8), player.state.z - (crown.cz + 0.5)) < 7;
    if (near && run.shards >= SHARDS) win();
  }

  /** The Crown's bearing and distance, for the HUD and for staging a screenshot. */
  function goalReadout() {
    const crown = world.crownIsle;
    const dx = crown.cx + 0.5 - player.state.x;
    const dz = crown.cz + 0.5 - player.state.z;
    return { name: run.shards >= SHARDS ? 'Crown Isle · ready' : 'Crown Isle', distance: Math.hypot(dx, dz), angle: Math.atan2(dx, dz) - player.camera.yaw };
  }

  /** Look at a world point from the explorer's eyes, so the crosshair sits on it. */
  function aimAt(x, y, z) {
    const dx = x - player.state.x;
    const dy = y - (player.state.y + 1.1);
    const dz = z - player.state.z;
    const flat = Math.hypot(dx, dz);
    player.camera.yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, flat);
    player.camera.pitch = player.state.grav === 1 ? -pitch : pitch;
    player.state.facing = player.camera.yaw;
  }

  /** React to what mining and building just did: sound, bits of block, the tally, the pockets. */
  function handleEvents(result) {
    for (const event of result.events) {
      if (event.type === 'mined') {
        run.mined += 1;
        const tile = BLOCKS[event.block].tiles.top;
        view.burst(event.x + 0.5, event.y + 0.5, event.z + 0.5, view.blockColor(tile), 10, 3.4);
        audio.dig(BLOCKS[event.block].sound);
        ui.setHotbar(inventory.state.slot, inventory.counts);
      } else if (event.type === 'placed') {
        run.placed += 1;
        audio.place();
        const tile = BLOCKS[event.block].tiles.top;
        view.burst(event.x + 0.5, event.y + 0.5, event.z + 0.5, view.blockColor(tile), 5, 2.2);
        ui.setHotbar(inventory.state.slot, inventory.counts);
      } else if (event.type === 'digging') {
        audio.dig(BLOCKS[event.block].sound);
      } else if (event.type === 'empty') {
        ui.showToast(`No ${BLOCKS[event.block].name} left`, 'default', 1100);
      } else if (event.type === 'blocked') {
        ui.showToast('Too close to stand in', 'default', 1100);
      }
    }
  }

  /** One step of the run: look, walk, mine, build, collect, fall. */
  function update(dt) {
    const controls = input.take();
    ui.tick(dt);

    if (controls.pressed.has('KeyR')) {
      restart();
      return;
    }
    if (controls.pressed.has('KeyE') && (run.mode === MODE_PLAY || run.packOpen)) {
      run.packOpen = !run.packOpen;
      ui.setPackOpen(run.packOpen);
      audio.click();
    }
    if (controls.pressed.has('Escape')) {
      if (run.mode === MODE_PLAY) pause();
      else if (run.mode === MODE_PAUSED) resume();
      return;
    }
    if (run.mode === MODE_TITLE) {
      if (controls.pressed.has('Enter') || controls.pressed.has('Space') || controls.clicked) start();
      player.camera.yaw += dt * 0.06;
      return;
    }
    if (run.mode === MODE_LOST || run.mode === MODE_WON) {
      if (controls.pressed.has('Space') || controls.pressed.has('Enter')) restart();
      return;
    }
    if (run.mode !== MODE_PLAY || run.packOpen) {
      return;
    }

    if (input.state.locked) {
      player.camera.yaw += controls.mouse.dx * 0.0026;
      player.camera.pitch = Math.max(-0.95, Math.min(1.05, player.camera.pitch - controls.mouse.dy * 0.0026));
    }
    for (let slot = 1; slot <= 9; slot += 1) {
      if (controls.pressed.has(`Digit${slot}`)) {
        inventory.select(slot - 1);
        ui.setHotbar(inventory.state.slot, inventory.counts);
        audio.click();
      }
    }

    run.time += dt;
    const wasOnGround = player.state.onGround;
    player.update(dt, controls);
    if (player.state.flipped) {
      audio.boing();
      ui.setGravity(player.state.grav === 1);
      ui.setFlipQuip(QUIPS.flip[flipCount % QUIPS.flip.length]);
      flipCount += 1;
      view.puff.dizzy();
      ui.flipBanner();
      ui.flashScreen(player.state.grav === 1 ? 'rgba(160, 250, 255, 0.45)' : 'rgba(255, 226, 150, 0.4)');
    }
    if (wasOnGround && !player.state.onGround && controls.jump) audio.jump();
    if (player.state.fell) {
      fall();
      return;
    }

    const aim = player.aim();
    const result = interaction.update(dt, aim, { dig: controls.dig, place: controls.place });
    if (controls.place) {
      // a second tap on the same frame is spent; the button is one-shot for building
      controls.place = false;
    }
    run.lastHit = result.hit;
    handleEvents(result);
    collectShards();
    checkCrown();
    view.flush();

    const goal = goalReadout();
    ui.setGoal(goal.name, goal.distance, goal.angle);
    ui.setHotbar(inventory.state.slot, inventory.counts);
  }

  /** Paint one frame: camera, explorer, crosshair target, sky, chunks, bits. */
  function render(dt = 1 / 60) {
    if (run.fixedCamera) {
      const shot = run.fixedCamera;
      view.camera.position.set(shot.position[0], shot.position[1], shot.position[2]);
      view.camera.up.set(shot.up[0], shot.up[1], shot.up[2]);
      view.camera.lookAt(shot.target[0], shot.target[1], shot.target[2]);
    } else {
      view.aimCamera(player);
    }
    const moving = Math.hypot(player.state.vx, player.state.vz) > 0.4 && player.state.onGround;
    view.poseExplorer(player, moving);
    view.puff.update(dt, player, view.camera);
    const target = run.shotTarget ?? run.lastHit;
    const stage = run.shotTarget ? run.shotTarget.stage : interaction.mining.stage;
    view.showTarget(target, stage);
    ui.setCrosshair(target ? projectToScreen(view.camera, target.x + 0.5, target.y + 0.5, target.z + 0.5) : null);
    view.update(dt, { shardsHeld: run.shards });
    view.render();
  }

  function boot() {
    ui.setShards(0);
    ui.setHearts(HEARTS);
    ui.setHotbar(inventory.state.slot, inventory.counts);
    ui.setGravity(false);
    ui.setGoal('Crown Isle', 0, 0);
    ui.screen('title');
  }

  return {
    world, view, player, inventory, interaction, ui, audio, input, run, puff: view.puff,
    boot, start, restart, update, render, refreshHud, aimAt, goalReadout, resetRun, formatTime,
    MODES: { MODE_TITLE, MODE_PLAY, MODE_PAUSED, MODE_LOST, MODE_WON },
  };
}
