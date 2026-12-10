import {livePicture, liveSessionId} from './laya-picture-feed.js?v=1';
for (const badge of document.querySelectorAll('[data-live-status]')) {
  const box = badge.closest('.laya-live-frame');
  const img = box?.querySelector('.laya-live-game');
  if (!img) continue;
  const endpoint = badge.dataset.liveStatus;
  const ping = new URL('/api/ping.php', endpoint);
  ping.searchParams.set('s', liveSessionId());
  const original = img.getAttribute('src');
  let visible = false, running = false, lastPing = 0, timer = 0;
  let online = false;
  const player = livePicture({
    paint: src => { img.src = src; },
    availability: show => {
      if (!show) img.src = original;
      badge.textContent = show ? '● Živě z původní hry' : online ? 'Laya hraje · čekám na obraz' : 'Laya je offline · snímek ze hry';
      badge.classList.toggle('is-live', show);
    },
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
  });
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
      const now = Date.parse(r.headers.get('Date') || '') / 1000;
      online = Boolean(s?.core && Number.isFinite(now) && now - s.server_time < 8);
      if (online && visible && !document.hidden) player.update(s.core);
    } catch { online = false; }
    if (!online || !player.fresh()) {
      player.clear();
      badge.classList.remove('is-live');
      badge.textContent = online ? 'Laya hraje · čekám na obraz' : 'Laya je offline · snímek ze hry';
    }
    running = false;
    if (visible && !document.hidden) timer = setTimeout(loop, online ? 450 : 2500);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    clearTimeout(timer);
    if (visible) loop(); else {player.clear(); lastPing=0;}
  }, {rootMargin:'100px'}).observe(box);
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (!document.hidden) {lastPing=0; loop();} else player.clear();
  });
}
