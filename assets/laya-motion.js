const clips=[...document.querySelectorAll('video[data-preview-loop]')];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const playingBeforeHidden=new WeakMap();
function attempt(v){
 if(motion.matches || document.hidden) return;
 v.play().catch(()=>{});
}
if('IntersectionObserver' in window){
 const handles=new WeakMap();
 const watcher=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const v=entry.target;
   const state=handles.get(v)||{visited:false, resume:false};
   if(entry.isIntersecting && entry.intersectionRatio>=.28){
    if(!motion.matches && (!state.visited || state.resume)){
     state.visited=true;
     state.resume=false;
     attempt(v);
    }
   } else if(!v.paused){
    state.resume=true;
    v.pause();
   }
   handles.set(v,state);
  }
 },{threshold:.28});
 clips.forEach(v=>watcher.observe(v));
}
document.addEventListener('visibilitychange',()=>{
 for(const v of clips){
  if(document.hidden){playingBeforeHidden.set(v,!v.paused);if(!v.paused)v.pause();}
  else if(playingBeforeHidden.get(v))attempt(v);
 }
});
motion.addEventListener('change',()=>{
 if(motion.matches) for(const v of clips) if(!v.paused)v.pause();
});

