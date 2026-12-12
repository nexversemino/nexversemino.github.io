import {livePicture, liveSessionId, paintPicture} from './laya-picture-feed.js?v=smooth-1';
import {offlineFlyover} from './laya-offline-flyover.js?v=1';
for (const badge of document.querySelectorAll('[data-live-status]')) {
  const box = badge.closest('.laya-live-frame');
  const poster = box?.querySelector('img.laya-live-game');
  if (!poster) continue;
  const endpoint = badge.dataset.liveStatus;
  // An empty configured endpoint is an intentional training pause.
  if (!endpoint) {
    const offline = offlineFlyover(box.querySelector('.laya-live-flyover'), {
      button: box.parentElement.querySelector('[data-offline-pause]')
    });
    offline.show(true);
    continue;
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'laya-live-game laya-live-canvas';
  canvas.width = 640; canvas.height = 360;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.hidden = true;
  poster.after(canvas);

  const ping = new URL('/api/ping.php', endpoint);
  ping.searchParams.set('s', liveSessionId());
  let visible = false, running = false, lastPing = 0, timer = 0;
  let online = false, lastOnlineAt = -Infinity, checked=false, videoFailed=false;
  const offline=offlineFlyover(box.querySelector('.laya-live-flyover'),{autoplay:true,
    button:box.parentElement.querySelector('[data-offline-pause]'),onError:()=>{videoFailed=true;updateBadge()}});
  const player = livePicture({
    paint: image => paintPicture(canvas, image),
    availability: show => { canvas.hidden = !show; updateBadge(); },
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
  });
  function updateBadge() {
    const live = player.fresh();
    offline.show(checked && visible && !document.hidden && !online && !player.shown());
    badge.classList.toggle('is-live', live);
    badge.textContent = live ? 'Živě z původní hry' :
      player.shown() ? 'Obnovuji živý obraz…' :
      online ? 'Laya hraje · čekám na obraz' : !checked ? 'Připojuji živý náhled…' :
      videoFailed ? 'Laya je offline · snímek ze hry' : 'Laya je offline · záznam ze hry';
  }
  async function loop() {
    if (running || !visible || document.hidden) return;
    running = true;
    try {
      if (Date.now() - lastPing > 30000) {
        lastPing = Date.now();
        fetch(ping, {cache:'no-store', signal: AbortSignal.timeout(6000)}).catch(() => {lastPing=0;});
      }
      const r = await fetch(endpoint + '?_=' + Date.now(), {cache:'no-store', signal: AbortSignal.timeout(6000)});
      const s = r.ok ? await r.json() : null;
      const serverNow = Date.parse(r.headers.get('Date') || '') / 1000;
      const age = (Number.isFinite(serverNow) ? serverNow : Date.now()/1000) - s?.server_time;
      if (s?.core && age < 8 && age > -10 && visible && !document.hidden) {
        lastOnlineAt = performance.now() - Math.max(age, 0) * 1000;
        player.update(s.core);
      }
    } catch { /* A dropped poll holds the last decoded frame. */ }
    checked = true;
    online = performance.now() - lastOnlineAt < 8000;
    if (!online) player.clear();
    updateBadge();
    running = false;
    if (visible && !document.hidden) timer = setTimeout(loop, online ? 450 : 2500);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    clearTimeout(timer);
    if (visible) loop(); else {player.clear(); offline.show(false); lastPing=0;}
  }, {rootMargin:'100px'}).observe(box);
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (!document.hidden) {lastPing=0; loop();} else {player.clear(); offline.show(false);}
  });
}
