// Load video only after detecting that Laya is offline; never compete with live JPEGs.
export function offlineFlyover(video,{autoplay=false,button=null,onError=()=>{}}={}){
  if(!video)return {show(){}};
  let active=false,broken=false;
  let wantsPlay=autoplay&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderButton=()=>{
    if(!button)return;
    button.hidden=!active||broken;
    button.textContent=video.paused?'Přehrát záznam':'Pozastavit záznam';
  };
  const play=()=>video.play().catch(renderButton);
  video.addEventListener('play',renderButton);
  video.addEventListener('pause',renderButton);
  video.addEventListener('error',()=>{
    if(broken)return;
    broken=true;video.hidden=true;renderButton();onError();
  });
  button?.addEventListener('click',()=>{
    if(!active||broken)return;
    wantsPlay=video.paused;
    if(wantsPlay)play();else video.pause();
  });
  return {show(next,visible=true){
    if(next===active||broken)return;
    active=next;
    video.hidden=!next;
    if(next){
      if(!video.getAttribute('src'))video.src=video.dataset.src;
      if(wantsPlay&&visible)play();
    }else if(!video.paused)video.pause();
    renderButton();
  }};
}
