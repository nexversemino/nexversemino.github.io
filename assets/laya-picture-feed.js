// Hostinger delivers short batches of original viewport JPEGs, not a video stream.
// Decode ahead and paint only complete frames. The last canvas pixels survive network
// gaps and corrupt JPEGs, so HTTP and image decoding can never flash a blank frame.
const FRAME_LAG = 275;
const PICTURE_GAP = 1800;
const FRAME_LIMIT = 7;

export function decodeJpeg(jpeg) {
  const img = new Image();
  if (typeof img.decode === 'function') {
    img.src = 'data:image/jpeg;base64,' + jpeg;
    return img.decode().then(() => img);
  }
  return new Promise((resolve, reject) => {
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = 'data:image/jpeg;base64,' + jpeg;
  });
}

export function paintPicture(canvas, image) {
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return false;
  const w = canvas.width, h = canvas.height;
  const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
  if (!iw || !ih) return false;
  const scale = Math.min(w / iw, h / ih);
  const x = (w - iw * scale) / 2, y = (h - ih * scale) / 2;
  if (x > 0.1 || y > 0.1) { ctx.fillStyle = '#070b0d'; ctx.fillRect(0, 0, w, h); }
  ctx.drawImage(image, x, y, iw * scale, ih * scale);
  return true;
}

export function livePicture({paint, availability, reducedMotion = false, decode = decodeJpeg,
  clock = () => performance.now(), schedule = setTimeout, cancel = clearTimeout}) {
  let queue = [], high = 0n, timer = null, lastPaint = -Infinity, shown = false;
  let sourceStart = 0n, displayStart = 0;
  let inFlight = 0;
  const ready = entry => entry.image && !entry.invalid;

  function pump() {
    if (timer !== null) { cancel(timer); timer = null; }
    while (queue[0]?.invalid) queue.shift();
    const next = queue[0];
    if (!next) return;
    if (!next.image) {
      // A stalled decoder must not hold subsequent valid frames hostage.
      if (clock() < next.enqueued + 600) {
        timer = schedule(pump, Math.max(1, next.enqueued + 600 - clock()));
        return;
      }
      queue.shift();
      pump();
      return;
    }
    const now = clock();
    // Discard backlog after a delayed poll/browser tab instead of replaying old motion.
    while (queue.length > 1 && ready(queue[1]) && queue[1].at + 90 < now) queue.shift();
    if (queue[0].at > now + 2) {
      timer = schedule(pump, Math.max(1, queue[0].at - now));
      return;
    }
    const entry = queue.shift();
    try {
      if (paint(entry.image) !== false) {
        lastPaint = now;
        if (!shown) { shown = true; availability(true); }
      }
    } catch { /* Leave the already painted pixels unchanged. */ }
    if (queue.length) timer = schedule(pump, 1);
  }

  function update(core) {
    const incoming = Array.isArray(core?.game_picture_frames) && core.game_picture_frames.length ?
      core.game_picture_frames.slice(-4) : [core?.game_picture];
    const valid = incoming.filter(frame => typeof frame?.id === 'string' && /^\d{10,22}$/.test(frame.id) &&
      typeof frame.jpeg === 'string' && frame.jpeg.length <= 96000 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(frame.jpeg))
      .map(frame => ({ id: BigInt(frame.id), jpeg: frame.jpeg }))
      .sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).filter(frame => frame.id > high);
    if (!valid.length) return;
    const now = clock(), latest = valid[valid.length - 1];
    if (reducedMotion) queue = [];
    // The local monotonic clock establishes a short playout delay independent of time zones.
    if (!sourceStart || now - lastPaint > 1600 && !queue.length ||
      now - (displayStart + Number(latest.id - sourceStart) / 1e6) > 400) {
      sourceStart = latest.id;
      displayStart = now + (reducedMotion ? 0 : FRAME_LAG);
    }
    const pending = reducedMotion ? [latest] : valid;
    for (const f of pending) {
      if (f.id <= high) continue;
      high = f.id;
      if (inFlight >= 12) continue;
      const at = reducedMotion ? now : displayStart + Number(f.id - sourceStart) / 1e6;
      const entry = {at, enqueued:now, image:null, invalid:false};
      queue.push(entry);
      inFlight++;
      // Decode in parallel, but publish in order. Never paint across clear()/offline.
      Promise.resolve().then(() => decode(f.jpeg)).then(image => { entry.image = image; },
        () => { entry.invalid = true; }).finally(() => { inFlight--; if (queue.includes(entry)) pump(); });
    }
    if (queue.length > FRAME_LIMIT) queue = queue.slice(-FRAME_LIMIT);
    pump();
  }

  function clear() {
    if (timer !== null) cancel(timer);
    timer = null; queue = []; high = 0n; sourceStart = 0n; lastPaint = -Infinity;
    if (shown) { shown = false; availability(false); }
  }
  return {update, clear, fresh: () => clock() - lastPaint < PICTURE_GAP, shown: () => shown};
}
export function liveSessionId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
}
