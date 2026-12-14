const reduced = matchMedia('(prefers-reduced-motion: reduce)');
for (const figure of document.querySelectorAll('.chronicle-kaja-scene,.family-scene')) {
  const img = figure.querySelector('img[data-motion-src]');
  const caption = figure.querySelector('figcaption');
  if (!img || !caption) continue;
  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'kaja-scene-replay';
  replay.textContent = 'Přehrát znovu';
  replay.hidden = reduced.matches;
  let runs = 0, queued = false;
  const viewport = window.visualViewport;
  const watching = [window, viewport].filter(Boolean);
  const stop = () => {
    for (const target of watching) {
      target.removeEventListener('scroll', schedule);
      target.removeEventListener('resize', schedule);
    }
    img.removeEventListener('load', schedule);
    window.removeEventListener('load', schedule);
  };
  const play = () => {
    if (reduced.matches) return;
    if (!runs) stop();
    const url = new URL(img.dataset.motionSrc, document.baseURI);
    url.searchParams.set('play', String(++runs));
    img.src = url.href;
  };
  function schedule() {
    if (queued || runs || reduced.matches) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const frame = img.getBoundingClientRect();
      const midpoint = viewport ? viewport.offsetTop + viewport.height / 2 : innerHeight / 2;
      if (frame.height > 0 && frame.bottom > midpoint && frame.top <= midpoint) play();
    });
  }
  replay.addEventListener('click', play);
  reduced.addEventListener('change', () => { replay.hidden = reduced.matches; schedule(); });
  caption.append(' ', replay);
  for (const target of watching) {
    target.addEventListener('scroll', schedule, {passive:true});
    target.addEventListener('resize', schedule, {passive:true});
  }
  img.addEventListener('load', schedule);
  window.addEventListener('load', schedule);
  schedule();
}