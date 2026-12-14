const reduced = matchMedia('(prefers-reduced-motion: reduce)');
for (const figure of document.querySelectorAll('.chronicle-kaja-scene,.family-scene')) {
  const img = figure.querySelector('img[src*="projekt-kaja-rodina.svg"]');
  const caption = figure.querySelector('figcaption');
  if (!img || !caption) continue;
  const source = img.src;
  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'kaja-scene-replay';
  replay.textContent = 'Přehrát znovu';
  replay.hidden = reduced.matches;
  let runs = 0;
  const play = () => {
    if (reduced.matches) return;
    const url = new URL(source);
    url.searchParams.set('play', String(++runs));
    img.src = url.href;
  };
  replay.addEventListener('click', play);
  reduced.addEventListener('change', () => { replay.hidden = reduced.matches; });
  caption.append(' ', replay);
  if (!reduced.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        if (!runs) play();
      }
    }, {threshold: .4});
    observer.observe(img);
  }
}