const sheet=document.querySelector('[data-kaja-lab]');
if(sheet){
 const svg=sheet.querySelector('svg'), controls=sheet.querySelector('.kaja-anim-controls');
 const play=controls.querySelector('[data-play]'), replay=controls.querySelector('[data-replay]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const duration=28; let active=false, started=false;
 const set=(on)=>{active=on; on?svg.unpauseAnimations():svg.pauseAnimations();play.textContent=on?'Pozastavit':'Přehrát';};
 set(false); controls.hidden=false;
 const start=()=>{started=true;svg.setCurrentTime(0);set(true);};
 play.addEventListener('click',()=>{if(active)set(false);else if(!started||svg.getCurrentTime()>=duration)start();else set(true);});
 replay.addEventListener('click',start);
 if(!reduced.matches&&'IntersectionObserver' in window){const obs=new IntersectionObserver(([entry])=>{if(entry.isIntersecting&&entry.intersectionRatio>=.5){if(!started)start();obs.disconnect();}},{threshold:.5});obs.observe(svg);}
 reduced.addEventListener('change',()=>{if(reduced.matches)set(false);});
 setInterval(()=>{if(active&&svg.getCurrentTime()>=duration){svg.setCurrentTime(duration);set(false);}},150);
}
