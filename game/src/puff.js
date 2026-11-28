// Puff: a small cloud creature that tags along with the explorer. It bobs at the camera's shoulder,
// looks back at whoever is watching, hops for joy when a shard is taken, and goes cross-eyed with
// little stars orbiting its head when gravity turns over. It is built from spheres and rings like
// everything else in the game, so nothing is loaded from outside the game folder.
const THREE = window.THREE;

/** How far beside the explorer Puff floats, and how high above its boots. */
const SIDE = 1.6;
const LIFT = 0.92;

export function createPuff() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const fluff = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#bcdcff', emissiveIntensity: 0.4 });
  const ink = new THREE.MeshBasicMaterial({ color: '#24334a' });
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blush = new THREE.MeshBasicMaterial({ color: '#ff9fb2' });
  const foot = new THREE.MeshLambertMaterial({ color: '#d7ecff' });
  const gold = new THREE.MeshBasicMaterial({ color: '#ffd35c' });

  function ball(radius, x, y, z, material = fluff, segments = 18) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.max(8, segments - 4)), material);
    mesh.position.set(x, y, z);
    body.add(mesh);
    return mesh;
  }

  // A cloud: one fat middle, two side puffs, a top bump and a little curl on the crown.
  ball(0.34, 0, 0.02, 0);
  ball(0.23, -0.3, -0.06, 0.02);
  ball(0.23, 0.3, -0.06, 0.02);
  ball(0.2, 0, 0.24, 0.06);
  const curl = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.024, 6, 16, Math.PI * 1.25), fluff);
  curl.position.set(0, 0.46, 0);
  curl.rotation.y = Math.PI / 2;
  body.add(curl);

  // Two huge eyes, a smile and round pink cheeks: the whole face turns to the camera every frame.
  const eyes = new THREE.Group();
  body.add(eyes);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), white);
    eye.position.set(side * 0.128, 0.075, 0.33);
    eye.scale.set(1, 1.05, 0.62);
    eyes.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), ink);
    pupil.position.set(side * 0.125, 0.064, 0.393);
    eyes.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), white);
    glint.position.set(side * 0.103, 0.108, 0.427);
    eyes.add(glint);
  }

  // The happy eyes: two little arcs, worn while Puff is cheering.
  const happyEyes = new THREE.Group();
  happyEyes.visible = false;
  body.add(happyEyes);
  for (const side of [-1, 1]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.019, 6, 14, Math.PI), ink);
    arc.position.set(side * 0.13, 0.05, 0.348);
    happyEyes.add(arc);
  }

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 6, 16, Math.PI), ink);
  smile.position.set(0, -0.048, 0.345);
  smile.rotation.z = Math.PI;
  body.add(smile);

  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.068, 16), blush);
    cheek.position.set(side * 0.246, -0.018, 0.248);
    cheek.rotation.y = side * 0.34;
    body.add(cheek);
  }

  for (const side of [-1, 1]) {
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), foot);
    shoe.position.set(side * 0.135, -0.3, 0.07);
    shoe.scale.set(1, 0.5, 1.35);
    body.add(shoe);
  }

  // The stars that circle a dizzy cloud.
  const stars = new THREE.Group();
  stars.visible = false;
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), gold);
    star.position.set(Math.cos(angle) * 0.5, 0.52 + Math.sin(angle) * 0.06, Math.sin(angle) * 0.5);
    stars.add(star);
  }
  group.add(stars);

  const target = new THREE.Vector3();
  const right = new THREE.Vector3();
  const eyePoint = new THREE.Vector3();
  const look = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  let clock = 0;
  let mood = 'idle';
  let moodTime = 0;
  let moodClock = 0;
  let placed = false;

  function setMood(next, seconds = 0) {
    mood = next;
    moodTime = seconds;
    moodClock = 0;
    const cheering = next === 'cheer';
    happyEyes.visible = cheering;
    eyes.visible = !cheering;
    smile.scale.set(cheering ? 1.2 : 1, cheering ? 1.45 : 1, 1);
    stars.visible = next === 'dizzy';
    if (next !== 'dizzy') {
      body.rotation.z = 0;
      eyes.rotation.z = 0;
    }
  }

  /** One hop of joy, for a sky shard taken. */
  function cheer(seconds = 1.6) {
    setMood('cheer', seconds);
  }

  /** Cross eyes and orbiting stars, for gravity letting go. */
  function dizzy(seconds = 2) {
    setMood('dizzy', seconds);
  }

  /** Put Puff somewhere exactly, without the follow smoothing. */
  function place(x, y, z) {
    group.position.set(x, y, z);
    placed = true;
  }

  /** Follow the explorer: beside its shoulder, turned to the camera, wearing whatever mood it is in. */
  function update(dt, player, camera) {
    clock += dt;
    if (moodTime > 0) {
      moodTime -= dt;
      moodClock += dt;
      if (moodTime <= 0) setMood('idle');
    }

    const up = player.upVector();
    camera.getWorldPosition(eyePoint);
    camera.getWorldDirection(look);
    right.crossVectors(look, worldUp);
    if (right.lengthSq() < 0.02) right.set(1, 0, 0);
    else right.normalize();

    const bob = Math.sin(clock * 2.1) * 0.11;
    target.set(player.state.x, player.state.y, player.state.z)
      .addScaledVector(right, SIDE)
      .addScaledVector(look, -0.5)
      .addScaledVector(up, LIFT + bob);
    if (mood === 'cheer') target.addScaledVector(up, Math.abs(Math.sin(moodClock * 8.5)) * 0.44);

    if (!placed) {
      group.position.copy(target);
      placed = true;
    } else {
      group.position.lerp(target, 1 - Math.exp(-10 * dt));
    }
    group.up.copy(up);
    group.lookAt(eyePoint.x, eyePoint.y, eyePoint.z);

    if (mood === 'cheer') {
      const stretch = Math.sin(moodClock * 8.5) * 0.12;
      body.scale.set(1 + stretch * 0.5, 1 - stretch, 1 + stretch * 0.5);
    } else if (mood === 'dizzy') {
      body.scale.set(1, 1, 1);
      body.rotation.z = Math.sin(moodClock * 7) * 0.22;
      eyes.rotation.z = moodClock * 7;
      stars.rotation.y = clock * 5;
    } else {
      body.scale.set(1, 1, 1);
      body.rotation.z *= 0.9;
      eyes.rotation.z *= 0.85;
    }
  }

  return { group, update, cheer, dizzy, setMood, place, mood: () => mood };
}
