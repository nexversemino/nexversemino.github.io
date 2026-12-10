// Small jitter buffer for live JPEGs. Invalid, stale and duplicate frames never render.
export function livePicture({paint, availability, reducedMotion = false}) {
  let queue = [], high = '', timer = 0, lastAt = -Infinity, shown = false;
  function draw() {
    timer = 0;
    if (!queue.length) return;
    const frame = queue.shift();
    paint('data:image/jpeg;base64,' + frame.jpeg);
    if (!shown) { shown = true; availability(true); }
    if (queue.length) {
      const dt = (Number(queue[0].id) - Number(frame.id)) / 1e6;
      timer = setTimeout(draw, Math.min(220, Math.max(100, dt || 165)));
    }
  }
  function update(core) {
    const incoming = Array.isArray(core?.game_picture_frames) ? core.game_picture_frames.slice(-4) : [core?.game_picture];
    const valid = incoming.filter(frame => typeof frame?.id === 'string' && /^\d{10,22}$/.test(frame.id) &&
      typeof frame.jpeg === 'string' && frame.jpeg.length <= 96000 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(frame.jpeg));
    const selected = reducedMotion ? valid.slice(-1) : valid;
    for (const f of selected) {
      if (high && (f.id.length < high.length || (f.id.length === high.length && f.id <= high))) continue;
      high = f.id;
      lastAt = performance.now();
      queue.push(f);
    }
    if (queue.length > 5) queue = queue.slice(-4);
    if (!timer && queue.length) draw();
  }
  function clear() {
    clearTimeout(timer);
    timer = 0; queue = []; high = ''; lastAt = -Infinity;
    if (shown) { shown = false; availability(false); }
  }
  return {update, clear, fresh: () => performance.now() - lastAt < 4500};
}
export function liveSessionId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
}
