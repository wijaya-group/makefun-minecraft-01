// Keyboard and mouse, read once a frame: WASD walks, Space jumps and glides, Shift runs, the mouse
// looks while the pointer is locked, the left button mines and the right one builds, the number
// keys pick a pocket, E opens the pack, R restarts and Esc pauses. One-shot presses are handed to
// the game once, so a held key never fires twice.
export function createInput(canvas) {
  const held = new Set();
  const state = {
    mouse: { dx: 0, dy: 0 },
    dig: false,
    place: false,
    locked: false,
    pressed: new Set(),
    clicked: false,
  };

  const prevent = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

  window.addEventListener('keydown', (event) => {
    if (prevent.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    state.pressed.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    state.dig = false;
    state.place = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    state.clicked = true;
    if (!state.locked) return;
    if (event.button === 0) state.dig = true;
    if (event.button === 2) state.place = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.dig = false;
    if (event.button === 2) state.place = false;
  });
  window.addEventListener('mousemove', (event) => {
    if (!state.locked) return;
    state.mouse.dx += event.movementX ?? 0;
    state.mouse.dy += event.movementY ?? 0;
  });

  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    if (!state.locked) {
      state.dig = false;
      state.place = false;
    }
  });

  function requestLock() {
    if (canvas.requestPointerLock) canvas.requestPointerLock();
  }

  function down(code) {
    return held.has(code);
  }

  /** The frame's controls, then everything one-shot is cleared for the next frame. */
  function take() {
    const controls = {
      forward: down('KeyW') || down('ArrowUp'),
      back: down('KeyS') || down('ArrowDown'),
      left: down('KeyA') || down('ArrowLeft'),
      right: down('KeyD') || down('ArrowRight'),
      jump: down('Space'),
      sprint: down('ShiftLeft') || down('ShiftRight'),
      dig: state.dig,
      place: state.place,
      mouse: { dx: state.mouse.dx, dy: state.mouse.dy },
      pressed: new Set(state.pressed),
      clicked: state.clicked,
    };
    state.mouse.dx = 0;
    state.mouse.dy = 0;
    state.pressed.clear();
    state.clicked = false;
    state.place = false;
    return controls;
  }

  return { take, requestLock, state, down };
}
