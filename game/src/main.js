// Boot and the one loop: the game is built once, the run advances in steps of real time, and the
// scene is painted after each step. `?shot=cover|mine|flip|win` instead stages that moment, paints
// it twice and sets window.__shotReady for a screenshot.
import { createGame } from './game.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const game = createGame(canvas);
// A handle for the maker's own screenshot staging and play-testing in the browser console.
window.__upside = game;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

if (shot) {
  stageShot(shot, game);
  let painted = 0;
  function paint() {
    game.render(1 / 60);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  game.boot();
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.render(dt);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === 'play' && document.exitPointerLock) document.exitPointerLock();
  });
}
