// Everything the player sees: the sunlit sky dome, a low sun, the sea of clouds under the isles,
// the chunk meshes of the world, the shard beacons and their pillars of light, the crosshair's
// highlight and the crack spreading over a block being mined. It also keeps the explorer's avatar
// and the camera, rolled to whichever way gravity points.
import { CAMERA, SHARDS, VIEW } from './config.js';
import { createChunkRenderer, chunkMaterials } from './mesher.js';
import { createPuff } from './puff.js';
import {
  drawBlockAtlas, drawCloudFace, drawCloudPuff, drawCrackSheet, drawFriendFace, drawGlow,
  drawSkyGradient, toTexture, atlasDataUrl, TILE_SIZE, ATLAS_COLS, ATLAS_ROWS,
} from './textures.js';

const THREE = window.THREE;

/** The average colour of an atlas tile, used to tint the bits a broken block throws. */
function tileAverage(canvas, tile) {
  const g = canvas.getContext('2d');
  const x = (tile % ATLAS_COLS) * TILE_SIZE;
  const y = Math.floor(tile / ATLAS_COLS) * TILE_SIZE;
  const data = g.getImageData(x, y, TILE_SIZE, TILE_SIZE).data;
  let r = 0;
  let g0 = 0;
  let b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g0 += data[i + 1];
    b += data[i + 2];
  }
  const count = data.length / 4;
  return new THREE.Color(r / count / 255, g0 / count / 255, b / count / 255);
}

export function createScene(canvas, world, avatar) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setClearColor(0x9fd8ff);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdff0ff, 150, 600);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.08, 1600);
  scene.add(camera);

  /** Fill the window: the world is wide open, so the view takes every pixel it can get. */
  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  scene.add(new THREE.HemisphereLight(0xffeccd, 0x93a6bd, 1.14));
  const sunLight = new THREE.DirectionalLight(0xffe8b4, 1.32);
  sunLight.position.set(0.45, 0.78, -0.42).multiplyScalar(100);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0x9fd2ff, 0.35);
  rimLight.position.set(-0.6, 0.2, 0.5).multiplyScalar(100);
  scene.add(rimLight);

  // Art: the block atlas, the crack sheet, the sky, the sun and a cloud puff, all drawn in canvas.
  const atlasCanvas = drawBlockAtlas();
  const atlas = toTexture(atlasCanvas, { nearest: true });
  const crackCanvas = drawCrackSheet();
  const crackTexture = toTexture(crackCanvas, { nearest: true });
  crackTexture.repeat.set(0.25, 1);
  const skyTexture = toTexture(drawSkyGradient());
  skyTexture.magFilter = THREE.LinearFilter;
  const sunTexture = toTexture(drawGlow());
  const cloudTexture = toTexture(drawCloudPuff());
  const atlasUrl = atlasDataUrl(atlasCanvas);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(700, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture, fog: false, depthWrite: false, transparent: true }));
  sun.scale.set(300, 300, 1);
  sun.renderOrder = -9;
  scene.add(sun);

  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);
  const clouds = [];
  const cloudMaterial = new THREE.MeshBasicMaterial({
    map: cloudTexture,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity: 0.92,
    fog: true,
  });
  for (let i = 0; i < 26; i += 1) {
    const puff = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cloudMaterial);
    const angle = (i / 26) * Math.PI * 2 + (i % 3) * 0.4;
    const radius = 60 + ((i * 37) % 260);
    puff.position.set(Math.cos(angle) * radius, 18 + ((i * 29) % 26), Math.sin(angle) * radius);
    const size = 70 + ((i * 53) % 110);
    puff.scale.set(size, size * 0.5, 1);
    puff.rotation.x = -Math.PI / 2;
    puff.rotation.z = (i % 7) * 0.6;
    clouds.push({ mesh: puff, drift: 0.5 + (i % 5) * 0.14, start: puff.position.x });
    cloudGroup.add(puff);
  }

  // Smiling clouds: big soft puffballs with faces, drifting inside the archipelago.
  const cloudFaceTexture = toTexture(drawCloudFace());
  const smilingClouds = [];
  // One smiling neighbour beside every isle, plus a pair floating over the open sky.
  const smileSpots = world.isles.map((isle, index) => {
    const angle = index * 1.31 + 0.6;
    const distance = isle.r + 42;
    return [isle.cx + Math.cos(angle) * distance, isle.walk + 14 + (index % 3) * 6, isle.cz + Math.sin(angle) * distance];
  });
  smileSpots.push([28, 64, 80], [166, 100, 54]);
  smileSpots.forEach(([x, y, z], index) => {
    const material = new THREE.SpriteMaterial({ map: cloudFaceTexture, transparent: true, opacity: 0.96, depthWrite: false, fog: false });
    const sprite = new THREE.Sprite(material);
    const size = 20 + ((index * 7) % 3) * 4;
    sprite.scale.set(size, size * 0.62, 1);
    sprite.position.set(x, y, z);
    smilingClouds.push({ mesh: sprite, base: new THREE.Vector3(x, y, z), drift: 2.2 + (index % 4) * 0.9, phase: index * 0.8 });
    scene.add(sprite);
  });

  // Buddy blocks: little marshmallow cubes with friendly faces on every side, standing about the
  // isles to keep an eye on things. They sit on the ground, so they read from any angle.
  const friendTexture = toTexture(drawFriendFace());
  const friendFace = new THREE.MeshBasicMaterial({ map: friendTexture });
  const friendPlain = new THREE.MeshLambertMaterial({ color: '#fff3e0' });
  const friendMaterials = [friendFace, friendFace, friendPlain, friendPlain, friendFace, friendFace];
  const friendGeometry = new THREE.BoxGeometry(0.86, 0.86, 0.86);
  const friends = [];

  /** Stand a buddy on the ground at a block column, hanging from it when gravity is the other way. */
  function makeBuddy(bx, surface, bz, up) {
    if (world.isSolid(bx, surface + up, bz) || world.isSolid(bx, surface + up * 2, bz)) return null;
    const buddy = new THREE.Mesh(friendGeometry, friendMaterials);
    const base = up > 0 ? surface + 1 : surface;
    buddy.position.set(bx + 0.5, base + up * 0.44, bz + 0.5);
    buddy.rotation.y = (bx * 1.7 + bz * 2.3) % (Math.PI * 2);
    scene.add(buddy);
    friends.push(buddy);
    return buddy;
  }

  /** Put a buddy on whatever ground is under a point, for staging a scene. */
  function addBuddyNear(x, y, z, up = 1) {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    const base = Math.floor(y);
    const offsets = [];
    if (up > 0) for (let dy = 4; dy >= -6; dy -= 1) offsets.push(dy);
    else for (let dy = -6; dy <= 4; dy += 1) offsets.push(dy);
    for (const dy of offsets) {
      const wy = base + dy;
      if (!world.isSolid(bx, wy, bz)) continue;
      const found = makeBuddy(bx, wy, bz, up);
      if (found) return found;
    }
    return null;
  }

  for (const isle of world.isles) {
    const up = isle.inverted ? -1 : 1;
    for (let i = 0; i < 2; i += 1) {
      const angle = isle.index * 1.7 + i * 2.6;
      const reach = isle.r * (0.3 + i * 0.28);
      const bx = Math.round(isle.cx + Math.cos(angle) * reach);
      const bz = Math.round(isle.cz + Math.sin(angle) * reach);
      if (isle.pedestal && Math.hypot(bx - isle.pedestal.x, bz - isle.pedestal.z) < 2) continue;
      if (isle.pad && Math.hypot(bx + 0.5 - isle.pad.x, bz + 0.5 - isle.pad.z) < isle.pad.r + 2) continue;
      let surface = null;
      if (isle.inverted) {
        for (let y = isle.walk - 9; y <= isle.walk; y += 1) if (world.isSolid(bx, y, bz)) { surface = y; break; }
        if (surface !== null) makeBuddy(bx, surface, bz, -1);
      } else {
        for (let y = isle.walk + 6; y >= isle.walk - 9; y -= 1) if (world.isSolid(bx, y, bz)) { surface = y; break; }
        if (surface !== null) makeBuddy(bx, surface, bz, 1);
      }
    }
  }

  const materials = chunkMaterials(atlas);
  const chunkRenderer = createChunkRenderer(scene, world, materials);

  // A shard's beacon: a spinning crystal, a halo and a pillar of light that marks it across the sky.
  const shardVisuals = world.shards.map((shard) => {
    const geometry = new THREE.OctahedronGeometry(0.52, 0);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x9cf7ff, fog: false }));
    mesh.position.set(shard.x, shard.y, shard.z);
    scene.add(mesh);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture, color: 0x7defff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.scale.set(4.2, 4.2, 1);
    halo.position.copy(mesh.position);
    scene.add(halo);
    const height = 42;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.15, height, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x8beeff,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    pillar.position.set(shard.x, shard.y + shard.up * (height / 2), shard.z);
    scene.add(pillar);
    return { shard, mesh, halo, pillar };
  });

  const crownVisuals = (() => {
    const crown = world.crownIsle;
    const y = crown.crownY ?? crown.walk + 8;
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 2.1, 40, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    glow.position.set(crown.cx + 0.5, y + 20, crown.cz + 0.5);
    scene.add(glow);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture, color: 0xffe9a8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.scale.set(9, 9, 1);
    halo.position.set(crown.cx + 0.5, y, crown.cz + 0.5);
    scene.add(halo);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.16, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.7, fog: false }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(crown.cx + 0.5, y - 1, crown.cz + 0.5);
    scene.add(ring);
    return { glow, halo, ring, powered: false };
  })();

  // The lift columns of the upside-down isles: a faint shining shaft of what the seam does.
  const liftHaze = world.lifts.map((lift) => {
    const height = Math.max(4, lift.ceiling - lift.floor + 2);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(lift.radius, lift.radius, height, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    mesh.position.set(lift.padX + 0.5, lift.floor + height / 2 - 0.5, lift.padZ + 0.5);
    scene.add(mesh);
    return mesh;
  });

  // The block the crosshair is on, outlined, and the crack that spreads while it is mined.
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
    new THREE.LineBasicMaterial({ color: 0xfff8d8, transparent: true, opacity: 0.95, fog: false }),
  );
  highlight.visible = false;
  scene.add(highlight);
  const crack = new THREE.Mesh(
    new THREE.BoxGeometry(1.012, 1.012, 1.012),
    new THREE.MeshBasicMaterial({ map: crackTexture, transparent: true, depthWrite: false, opacity: 0.9, fog: false }),
  );
  crack.visible = false;
  scene.add(crack);

  // Bits of a block that fly off when it breaks or a shard is taken.
  const MAX_BITS = 120;
  const bits = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshBasicMaterial({ fog: false }),
    MAX_BITS,
  );
  bits.frustumCulled = false;
  bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(bits);
  const bitState = [];
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_BITS; i += 1) {
    bitState.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 1 });
    bits.setMatrixAt(i, zero);
    bits.setColorAt(i, new THREE.Color(1, 1, 1));
  }
  bits.instanceMatrix.needsUpdate = true;
  let nextBit = 0;
    const bitMatrix = new THREE.Matrix4();
  const bitColor = new THREE.Color();
  const blockColors = new Map();


  function burst(x, y, z, color, count = 10, speed = 3.2) {
    for (let i = 0; i < count; i += 1) {
      const index = nextBit;
      nextBit = (nextBit + 1) % MAX_BITS;
      const bit = bitState[index];
      bit.x = x;
      bit.y = y;
      bit.z = z;
      bit.vx = (Math.random() - 0.5) * speed;
      bit.vy = (Math.random() - 0.5) * speed + 1.4;
      bit.vz = (Math.random() - 0.5) * speed;
      bit.life = 0.5 + Math.random() * 0.5;
      bit.size = 0.6 + Math.random() * 0.8;
      bits.setColorAt(index, bitColor.set(color));
    }
    if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
  }

  function updateBits(dt) {
    let changed = false;
    for (let i = 0; i < MAX_BITS; i += 1) {
      const bit = bitState[i];
      if (bit.life <= 0) {
        if (bit.size !== 0) {
          bit.size = 0;
          bits.setMatrixAt(i, zero);
          changed = true;
        }
        continue;
      }
      bit.life -= dt;
      bit.vy -= 16 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.z += bit.vz * dt;
      const scale = Math.max(0, bit.size * Math.min(1, bit.life * 2.4));
      bitMatrix.makeScale(scale, scale, scale).setPosition(bit.x, bit.y, bit.z);
      bits.setMatrixAt(i, bitMatrix);
      changed = true;
    }
    if (changed) bits.instanceMatrix.needsUpdate = true;
  }

  const explorer = avatar;
  if (explorer) scene.add(explorer.group);

  // Puff the cloud creature, who follows the explorer and reacts to everything worth reacting to.
  const puff = createPuff();
  scene.add(puff.group);

  let clock = 0;

  /** Draw the shard's highlight and crack for the block the crosshair is on. */
  function showTarget(hit, stage) {
    if (!hit) {
      highlight.visible = false;
      crack.visible = false;
      return;
    }
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    highlight.visible = true;
    if (stage >= 0) {
      crack.position.copy(highlight.position);
      crack.visible = true;
      crackTexture.offset.x = Math.min(3, stage) * 0.25;
    } else {
      crack.visible = false;
    }
  }

  /** Point the camera down the explorer's sightline, with its up vector along gravity's opposite. */
  function aimCamera(player) {
    const pose = player.cameraPose();
    camera.position.copy(pose.eye);
    camera.up.copy(pose.up);
    camera.lookAt(pose.target);
    sky.position.copy(camera.position);
    sun.position.copy(camera.position).add(new THREE.Vector3(0.42, 0.72, -0.55).multiplyScalar(600));
    cloudGroup.position.set(Math.round(camera.position.x / 40) * 40, 0, Math.round(camera.position.z / 40) * 40);
    return pose;
  }

  /** Put the avatar where the body is, its head along "up", its nose along the way it walks. */
  function poseExplorer(player, moving) {
    if (!explorer) return;
    const state = player.state;
    const up = player.upVector();
    const facing = moving ? state.facing : player.camera.yaw + Math.PI;
    explorer.pose(state.x, state.y, state.z, up, facing, moving, state.walkPhase, clock);
    explorer.group.visible = true;
  }

  function setCrownPowered(powered) {
    crownVisuals.powered = powered;
    crownVisuals.glow.material.opacity = powered ? 0.22 : 0.09;
    crownVisuals.glow.material.color.set(powered ? 0xffe27a : 0xffd35c);
    crownVisuals.ring.material.color.set(powered ? 0xfff3c0 : 0xffe9a8);
  }

  function update(dt, { shardsHeld = 0 } = {}) {
    clock += dt;
    for (const cloud of clouds) {
      cloud.mesh.position.x = cloud.start + Math.sin(clock * 0.05 + cloud.drift) * 12 + clock * cloud.drift * 0.6;
    }
    for (const visual of shardVisuals) {
      if (visual.shard.collected) {
        visual.mesh.visible = false;
        visual.halo.visible = false;
        visual.pillar.visible = false;
        continue;
      }
      visual.mesh.rotation.y += dt * 1.4;
      visual.mesh.rotation.x = Math.sin(clock * 0.9) * 0.25;
      const bob = Math.sin(clock * 1.6) * 0.16;
      visual.mesh.position.y = visual.shard.y + bob;
      visual.halo.position.y = visual.mesh.position.y;
      visual.halo.material.opacity = 0.7 + Math.sin(clock * 2.2) * 0.15;
      visual.pillar.material.opacity = 0.16 + Math.sin(clock * 1.3) * 0.05;
    }
    for (const cloud of smilingClouds) {
      cloud.mesh.position.x = cloud.base.x + Math.sin(clock * 0.06 * cloud.drift + cloud.phase) * 6;
      cloud.mesh.position.y = cloud.base.y + Math.sin(clock * 0.35 + cloud.phase) * 0.8;
    }
    crownVisuals.ring.rotation.z += dt * 0.6;
    crownVisuals.halo.material.opacity = (crownVisuals.powered ? 0.72 : 0.42) + Math.sin(clock * 2) * 0.06;
    for (const haze of liftHaze) haze.material.opacity = 0.07 + Math.sin(clock * 1.7) * 0.025;
    setCrownPowered(shardsHeld >= SHARDS);
    updateBits(dt);
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    renderer,
    scene,
    camera,
    atlasUrl,
    atlasCanvas,
    chunkRenderer,
    shardVisuals,
    crownVisuals,
    puff,
    smilingClouds,
    friends,
    addBuddyNear,
    buildWorld: () => chunkRenderer.buildAll(),
    flush: () => chunkRenderer.flush(),
    showTarget,
    aimCamera,
    poseExplorer,
    burst,
    update,
    render,
    resize,
    /** The average colour of a block's face, for the bits it throws when it breaks. */
    blockColor: (tile) => {
      if (!blockColors.has(tile)) blockColors.set(tile, tileAverage(atlasCanvas, tile));
      return blockColors.get(tile);
    },
  };
}
