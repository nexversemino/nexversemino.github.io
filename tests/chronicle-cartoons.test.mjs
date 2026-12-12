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
    farewell(t) {
      calls.length = 0;
      const trace = vm.runInContext(
        '(() => {const a=ratingAndroid,b=farewellSuitcase,c=person,res={}; ' +
        'try {ratingAndroid=(...args)=>{res.robot=args.slice(1);return a(...args)};' +
        'farewellSuitcase=(...args)=>{res.suitcase=args.slice(1);return b(...args)};' +
        'person=(...args)=>{res.human=args[1];return c(...args)};' +
        'rozlouceni.draw(ctx,' + Number(t) + ');return JSON.stringify(res);' +
        '} finally { ratingAndroid=a;farewellSuitcase=b;person=c; }})()', sandbox);
      return {...JSON.parse(trace), tear: calls.some(c => c[0] === 'arc' && c[1] === 147 && c[3] === 3)};
    },
    farewellPoster: () => vm.runInContext('rozlouceni.poster', sandbox),
    drawLaya(key, t) {
      calls.length = 0;
      vm.runInContext('SCENES[' + JSON.stringify(key) + '].draw(ctx,' + Number(t) + ')', sandbox);
    },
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
  assert.ok(!scene.texts().includes('DĚKUJU!'));
  assert.ok(scene.texts().includes('NE, NE, NE!'));
  assert.ok(scene.texts().includes('TUDY CESTA NEVEDE!'));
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
  assert.ok(scene.texts().includes('DĚKUJU!'));
  assert.ok(!scene.texts().includes('NE, NE, NE!'));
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


test('farewell packs two belongings, closes and lifts the suitcase, and waits for a wave back', () => {
  const scene = load();
  const firstItem = scene.farewell(1.70);
  assert.deepEqual(firstItem.suitcase.slice(2), [0, 1, false]);
  const secondItem = scene.farewell(2.90);
  assert.deepEqual(secondItem.suitcase.slice(2), [0, 2, false]);
  assert.deepEqual(scene.farewell(3.69).suitcase.slice(2), [1, 2, false]);
  const robotWave = scene.farewell(4.55);
  assert.deepEqual(robotWave.suitcase.slice(2), [1, 2, true]);
  assert.equal(robotWave.robot[0], 410);
  assert.equal(robotWave.robot[5].right[1], 99);
  assert.ok(scene.texts().includes('Tak ahoj!'));
  const wipe = scene.farewell(5.56);
  assert.equal(wipe.human.armF[0], 151);
  assert.ok(wipe.tear);
  const authorWave = scene.farewell(6.23);
  assert.equal(authorWave.human.armF[1], 116);
  assert.equal(authorWave.robot[0], 410);
  assert.ok(scene.texts().includes('Ahoj…'));
  const leaving = scene.farewell(7.7);
  assert.ok(leaving.robot[0] > 460 && leaving.robot[0] < 690);
  assert.equal(leaving.suitcase[0], leaving.robot[0] - 36);
  assert.equal(scene.farewell(9).robot[0], 692);
  assert.ok(scene.farewellPoster() > 5.93 && scene.farewellPoster() < 6.65);
});


test('winged Laya picks up all five stones and retains both bicycle gags', () => {
  const scene = load();
  const assertWings = () => {
    assert.equal(scene.calls.filter(c => c[0] === 'quadraticCurveTo' && c[3] === 45 && c[4] === -40).length, 2);
  };
  scene.drawLaya('layastones', .9);
  assertWings();
  assert.ok(scene.texts().includes('0 / 5'));
  for (let n = 1; n <= 5; n++) {
    scene.drawLaya('layastones', .31 + (n-1) * 1.72 + 1.23);
    assert.ok(scene.texts().includes(n + ' / 5'));
  }
  scene.drawLaya('layakolo', .9);
  assertWings();
  assert.ok(scene.texts().includes('ANIMACE JÍZDY: NENALEZENA'));
  scene.drawLaya('layakolo', 2.45);
  assert.ok(scene.texts().includes('ŽUCH!'));
  scene.drawLaya('layakolo', 3.8);
  assertWings();
  assert.ok(scene.texts().includes('ZKUSÍM TO ZNOVA.'));
  scene.drawLaya('layakolo', 6.7);
  assertWings();
  assert.ok(scene.texts().includes('PRO JISTOTU JEŠTĚ JEDNOU.'));
});
