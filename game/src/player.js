// The explorer: a body that falls whichever way gravity points, walks on the underside of a
// flipped isle as easily as on its turf, jumps, glides on a scarf, and is stopped by solid blocks.
// The camera orbits it, rolled so that "up" is wherever the explorer's head points, which is what
// turns the whole sky over when gravity flips.
import { CAMERA, PLAYER, VOID_BOTTOM, VOID_TOP } from './config.js';

const EPSILON = 1e-4;
const STEP_LENGTH = 0.08;

export function createPlayer(world) {
  const state = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grav: -1,
    onGround: false,
    gliding: false,
    facing: 0,
    walkPhase: 0,
    lastIsle: world.start,
    fell: false,
  };
  const camera = {
    yaw: 0.7,
    pitch: 0.18,
    distance: CAMERA.distance,
    height: CAMERA.height,
    // 0 rides gravity's roll (what playing feels like); a screenshot may cancel it to show the
    // world the right way up while the explorer hangs head down from an isle.
    roll: 0,
  };
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3();

  function place(point) {
    state.x = point.x;
    state.y = point.y;
    state.z = point.z;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.grav = world.gravityAt(point.x, point.y, point.z);
    state.onGround = false;
    state.fell = false;
  }

  /** Does the body's box touch a solid block at this position? */
  function collides(x, y, z) {
    const half = PLAYER.width / 2;
    const x0 = Math.floor(x - half + EPSILON);
    const x1 = Math.floor(x + half - EPSILON);
    const y0 = Math.floor(y + EPSILON);
    const y1 = Math.floor(y + PLAYER.height - EPSILON);
    const z0 = Math.floor(z - half + EPSILON);
    const z1 = Math.floor(z + half - EPSILON);
    for (let by = y0; by <= y1; by += 1) {
      for (let bz = z0; bz <= z1; bz += 1) {
        for (let bx = x0; bx <= x1; bx += 1) {
          if (world.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Move along one axis in small steps, stopping at the first block: returns the contact sign. */
  function slide(axis, delta) {
    if (delta === 0) return 0;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / STEP_LENGTH));
    const part = delta / steps;
    for (let i = 0; i < steps; i += 1) {
      const nx = axis === 'x' ? state.x + part : state.x;
      const ny = axis === 'y' ? state.y + part : state.y;
      const nz = axis === 'z' ? state.z + part : state.z;
      if (collides(nx, ny, nz)) return Math.sign(delta);
      state[axis] = axis === 'x' ? nx : axis === 'y' ? ny : nz;
    }
    return 0;
  }

  /** One step of the explorer's body: gravity, walking, jumping, gliding, and where it landed. */
  function update(dt, controls) {
    const gravity = world.gravityAt(state.x, state.y, state.z);
    if (gravity !== state.grav) {
      state.grav = gravity;
      state.vy *= 0.15;
      state.onGround = false;
      state.flipped = true;
    } else {
      state.flipped = false;
    }

    // Walking is relative to where the camera looks, so the controls never turn around with gravity.
    const sin = Math.sin(camera.yaw);
    const cos = Math.cos(camera.yaw);
    forward.set(sin, 0, cos);
    right.set(-cos, 0, sin);
    let mx = 0;
    let mz = 0;
    if (controls.forward) {
      mx += forward.x;
      mz += forward.z;
    }
    if (controls.back) {
      mx -= forward.x;
      mz -= forward.z;
    }
    if (controls.right) {
      mx += right.x;
      mz += right.z;
    }
    if (controls.left) {
      mx -= right.x;
      mz -= right.z;
    }
    const length = Math.hypot(mx, mz);
    const speed = controls.sprint ? PLAYER.sprint : PLAYER.speed;
    const falling = state.vy * state.grav;
    const glidingNow = controls.jump && !state.onGround && falling > 0.6;
    state.gliding = glidingNow;
    const target = length > 0 ? speed : 0;
    const accel = state.onGround ? 16 : glidingNow ? 6 : 5;
    if (length > 0) {
      state.vx += ((mx / length) * target - state.vx) * Math.min(1, accel * dt);
      state.vz += ((mz / length) * target - state.vz) * Math.min(1, accel * dt);
      state.facing = Math.atan2(mx, mz);
    } else {
      const drag = state.onGround ? Math.min(1, 14 * dt) : Math.min(1, 2 * dt);
      state.vx -= state.vx * drag;
      state.vz -= state.vz * drag;
    }

    if (controls.jump && state.onGround) {
      state.vy = -state.grav * PLAYER.jump;
      state.onGround = false;
      state.gliding = false;
    }

    const gravityPull = PLAYER.gravity * state.grav;
    if (state.gliding) {
      if (state.vy * state.grav > PLAYER.glideFall) state.vy = PLAYER.glideFall * state.grav;
      else state.vy += gravityPull * 0.25 * dt;
      if (length > 0) {
        state.vx += (mx / length) * PLAYER.glideDrift * dt;
        state.vz += (mz / length) * PLAYER.glideDrift * dt;
      }
    } else {
      state.vy += gravityPull * dt;
      state.vy = Math.max(-38, Math.min(38, state.vy));
    }

    // A step stopped while moving with gravity is a landing; stopped against it is a ceiling.
    const hitY = slide('y', state.vy * dt);
    state.onGround = false;
    if (hitY !== 0) {
      if (hitY === state.grav) state.onGround = true;
      state.vy = 0;
    } else if (collides(state.x, state.y - state.grav * 0.06, state.z)) {
      // resting on a block without moving into it (a build under the feet, or a step down)
      state.onGround = true;
      state.vy = 0;
    }
    // A block the height of a step is walked over, not into: bridges sag in single-block steps.
    const lift = -state.grav * 1.02;
    function stepUp(blockedX, blockedZ) {
      if (!state.onGround) return;
      if (collides(state.x, state.y + lift, state.z)) return;
      const wasY = state.y;
      state.y += lift;
      const restX = blockedX ? slide('x', state.vx * dt) : 0;
      const restZ = blockedZ ? slide('z', state.vz * dt) : 0;
      if (restX !== 0 || restZ !== 0) state.y = wasY;
    }

    const hitX = slide('x', state.vx * dt);
    const hitZ = slide('z', state.vz * dt);
    if (hitX !== 0 || hitZ !== 0) stepUp(hitX !== 0, hitZ !== 0);
    if (hitX !== 0) state.vx = 0;
    if (hitZ !== 0) state.vz = 0;

    if (state.onGround) {
      state.walkPhase += Math.hypot(state.vx, state.vz) * dt * 2.2;
      const isle = world.isleUnder(state.x, state.z);
      if (isle) state.lastIsle = isle;
    }

    state.fell = state.y < VOID_BOTTOM || state.y > VOID_TOP;
    return state;
  }

  /** Where the camera sits and which way it looks, with its up vector following gravity. */
  function cameraPose() {
    up.set(0, -state.grav, 0);
    up.applyAxisAngle(new THREE.Vector3(Math.sin(camera.yaw), 0, Math.cos(camera.yaw)).normalize(), camera.roll);
    const cosPitch = Math.cos(camera.pitch);
    const direction = new THREE.Vector3(
      Math.sin(camera.yaw) * cosPitch,
      Math.sin(camera.pitch) * (state.grav === 1 ? -1 : 1),
      Math.cos(camera.yaw) * cosPitch,
    ).normalize();
    // The eye sits toward the explorer's head, so it follows the head when gravity turns over.
    position.set(state.x, state.y, state.z).addScaledVector(up, PLAYER.eye * 0.86);
    // Pull the camera in if a block would sit between it and the explorer.
    let distance = camera.distance;
    for (let i = 1; i <= 10; i += 1) {
      const t = (i / 10) * camera.distance;
      const px = position.x - direction.x * t;
      const py = position.y - direction.y * t;
      const pz = position.z - direction.z * t;
      if (world.isSolid(Math.floor(px), Math.floor(py), Math.floor(pz))) {
        distance = Math.max(1.5, t - 0.45);
        break;
      }
    }
    const eye = position.clone().addScaledVector(direction, -distance).addScaledVector(up, camera.height * 0.5);
    return { eye, target: position.clone().addScaledVector(up, camera.height * 0.25), up: up.clone(), direction };
  }

  /** Where the crosshair's ray starts: the explorer's eyes, along the camera's line of sight. */
  function aim() {
    const pose = cameraPose();
    const origin = new THREE.Vector3(state.x, state.y, state.z).addScaledVector(up, PLAYER.eye * 0.86);
    return { origin, direction: pose.direction.clone() };
  }

  /** Which way is "up" for the explorer right now. */
  function upVector() {
    return new THREE.Vector3(0, -state.grav, 0);
  }

  return { state, camera, place, update, cameraPose, aim, upVector, collides };
}

/** The little explorer: a scarf, a coat, a pickaxe, and two bright eyes looking where it walks. */
export function createAvatar() {
  const group = new THREE.Group();
  const coat = new THREE.MeshLambertMaterial({ color: '#2f6f8f' });
  const skin = new THREE.MeshLambertMaterial({ color: '#f2c49b' });
  const scarf = new THREE.MeshLambertMaterial({ color: '#ffd35c' });
  const trousers = new THREE.MeshLambertMaterial({ color: '#33415c' });
  const dark = new THREE.MeshLambertMaterial({ color: '#1b2536' });
  const metal = new THREE.MeshLambertMaterial({ color: '#cfdae8' });

  function box(w, h, d, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }

  box(0.52, 0.6, 0.3, coat, 0, 0.95, 0);
  box(0.56, 0.12, 0.34, scarf, 0, 1.24, 0);
  box(0.18, 0.22, 0.1, scarf, 0, 1.2, -0.22);
  const head = box(0.36, 0.34, 0.34, skin, 0, 1.51, 0);
  box(0.4, 0.1, 0.38, dark, 0, 1.7, 0);
  box(0.07, 0.07, 0.02, dark, -0.09, 1.53, 0.18);
  box(0.07, 0.07, 0.02, dark, 0.09, 1.53, 0.18);
  const legLeft = box(0.18, 0.62, 0.22, trousers, -0.14, 0.34, 0);
  const legRight = box(0.18, 0.62, 0.22, trousers, 0.14, 0.34, 0);
  const armLeft = box(0.14, 0.5, 0.18, coat, -0.34, 0.98, 0);
  const armRight = box(0.14, 0.5, 0.18, coat, 0.34, 0.98, 0);
  box(0.2, 0.1, 0.3, dark, -0.14, 0.05, 0.02);
  box(0.2, 0.1, 0.3, dark, 0.14, 0.05, 0.02);
  // A pickaxe in the right hand.
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), new THREE.MeshLambertMaterial({ color: '#8f6640' }));
  handle.position.set(0.42, 0.92, 0.1);
  handle.rotation.z = 0.25;
  group.add(handle);
  const headPick = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.1), metal);
  headPick.position.set(0.44, 1.24, 0.1);
  headPick.rotation.z = 0.25;
  group.add(headPick);

  const state = { phase: 0, facing: 0 };
  const base = new THREE.Vector3(0, 0, 0);
  const flat = new THREE.Vector3();

  /** Place the explorer at a point, its head up along `up` and its nose along `facing`. */
  function pose(x, y, z, up, facing, moving, phase) {
    group.position.set(x, y, z);
    flat.set(Math.sin(facing), 0, Math.cos(facing));
    const rightAxis = new THREE.Vector3().crossVectors(up, flat).normalize();
    const forwardAxis = new THREE.Vector3().crossVectors(rightAxis, up).normalize();
    const basis = new THREE.Matrix4().makeBasis(rightAxis, up, forwardAxis);
    group.quaternion.setFromRotationMatrix(basis);
    const swing = moving ? Math.sin(phase) : 0;
    legLeft.rotation.x = swing * 0.6;
    legRight.rotation.x = -swing * 0.6;
    armLeft.rotation.x = -swing * 0.45;
    armRight.rotation.x = swing * 0.3;
    state.phase = phase;
    state.facing = facing;
  }

  return { group, pose, head };
}
