import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const script = await readFile(new URL('../assets/article-scenes.js', import.meta.url), 'utf8');
const page = await readFile(new URL('../blog/index.html', import.meta.url), 'utf8');
const load = (reduced = false) => {
  const calls = [];
  const ctx = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'createRadialGradient' || key === 'createLinearGradient')
        return () => ({ addColorStop() {} });
      return (...args) => calls.push([key, ...args]);
    }
  });
  const canvas = { getContext: () => ctx, getBoundingClientRect: () => ({width: 350, height: 142}) };
  const button = i => ({ dataset: { chronicleStar: String(i) }, setAttribute(k,v) { this[k] = v; },
    addEventListener(_type, cb) { this.click = cb; } });
  const buttons = Array.from({length: 5}, (_, i) => button(i + 1));
  const controls = { hidden: true, querySelectorAll: () => buttons };
  const result = {};
  const rating = { querySelector: key => key === '.chronicle-rating-result' ? result :
    key === '.chronicle-rating-stars' ? controls : {querySelector: () => canvas} };
  let frame;
  const sandbox = vm.createContext({
    Image: class {}, URL,
    document: {querySelectorAll: key => key === '.chronicle-rating' ? [rating] : []},
    window: { addEventListener() {}, devicePixelRatio: 1, matchMedia: () => ({matches: reduced}) },
    performance: { now: () => 0 },
    requestAnimationFrame: cb => (frame = cb, 1),
    cancelAnimationFrame: () => { frame = undefined; }, ctx,
  });
  vm.runInContext(script.replaceAll('import.meta.url', JSON.stringify(import.meta.url)), sandbox);
  return { calls, buttons, result, controls,
    texts: () => calls.filter(c => c[0] === 'fillText').map(c => c[1]),
    advance(t) { const cb = frame; calls.length = 0; frame = undefined; cb(t); },
    hasFrame: () => !!frame,
    drawProjects() { calls.length = 0; vm.runInContext('napad.draw(ctx, 8)', sandbox); },
  };
};

test('Chronicle rating click walks, signals fifth star, and can replay', () => {
  assert.match(page, /id="motivacni-oddeleni"/);
  assert.match(page, /data-scene="hodnoceni"/);
  const scene = load();
  assert.equal(scene.controls.hidden, false);
  assert.ok(scene.texts().includes('AUTORKA'));
  assert.ok(scene.calls.some(c => c[0] === 'arc' && c[1] === 297 && c[2] === 126 && c[3] === 18));
  scene.buttons[3].click();
  assert.equal(scene.buttons[3]['aria-pressed'], 'true');
  assert.match(scene.result.textContent, /Tento web se nedá hodnotit/);
  scene.advance(1750);
  assert.ok(scene.calls.some(c => c[0] === 'rotate' && c[1] === .67));
  assert.ok(!scene.calls.some(c => c[0] === 'arc' && c[1] === 404 && c[3] === 20));
  scene.advance(2800);
  assert.ok(scene.texts().includes('PÁTÁ JE TADY. TAHLE!'));
  assert.ok(scene.calls.some(c => c[0] === 'arc' && c[1] === 404 && c[2] === 74 && c[3] === 20));
  assert.ok(scene.calls.some(c => c[0] === 'lineTo' && c[1] === 406 && c[2] === 90));
  scene.advance(4700);
  assert.equal(scene.hasFrame(), false);
  scene.buttons[3].click();
  assert.equal(scene.hasFrame(), true);
});

test('same rating entry point renders the final state with reduced motion', () => {
  const scene = load(true);
  scene.buttons[4].click();
  assert.ok(scene.texts().includes('VÝBORNĚ. STANDARD SPLNĚN.'));
  assert.equal(scene.hasFrame(), false);
});

test('the existing products scene draws all actual projects and splits the long label', () => {
  assert.match(page, /data-scene="napad"/);
  const scene = load();
  scene.drawProjects();
  assert.deepEqual(scene.texts(), [
    'Laya World', 'MORFIAI', 'MahovicArt.cz', 'MILO', 'Asset Engine', 'Commander',
    'AI kamarád', 'pro autisty', 'MinoBuddy',
  ]);
});
