const root=document;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let modulePromise,serial=0,current=null;
const dialog=root.createElement('dialog');
dialog.className='foe-dialog';
dialog.setAttribute('aria-labelledby','foe-title');
dialog.innerHTML='<header><h2 id="foe-title"></h2><button type="button" class="foe-close" autofocus aria-label="Zavřít 3D ukázku">✕</button></header><div class="foe-stage"><p class="foe-status" role="status"></p></div><div class="foe-toolbar"><button type="button" class="foe-play" disabled>Přehrát animaci</button><button type="button" class="foe-reset" disabled>Vrátit pohled</button><span>Táhni pro otočení, kolečkem nebo dvěma prsty přibliž.</span><a class="foe-fallback" hidden>Přehrát záložní video</a></div>';
root.body.append(dialog);
const at=(s)=>dialog.querySelector(s);
const stage=at('.foe-stage'), stat=at('.foe-status'), play=at('.foe-play'), reset=at('.foe-reset'), fallback=at('.foe-fallback');
at('.foe-close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
dialog.addEventListener('close',()=>{++serial;current?.pause();current?.remove();current=null;root.documentElement.classList.remove('foe-modal-open');});
function showFailure(){stat.hidden=false;stat.textContent='Interaktivní model se nepodařilo načíst.';fallback.hidden=false;play.disabled=reset.disabled=true;current?.remove();current=null;}
function playback(v){play.textContent=v.paused?'Přehrát animaci':'Pozastavit animaci';}
async function open(trigger){
 const key=++serial;
 at('h2').textContent=trigger.dataset.foeTitle;
 fallback.href=trigger.dataset.fallback;
 fallback.hidden=true;
 play.disabled=reset.disabled=true;
 play.textContent='Přehrát animaci';
 stat.textContent='Načítám 3D model…';stat.hidden=false;
 dialog.showModal();
 root.documentElement.classList.add('foe-modal-open');
 try{
  modulePromise??=import('/assets/vendor/model-viewer-3.5.0.min.js').catch(e=>{modulePromise=null;throw e;});
  await modulePromise;
  if(key!==serial||!dialog.open)return;
  const v=root.createElement('model-viewer');
  current=v;
  const attrs={'alt':trigger.dataset.foeTitle,'camera-controls':'','touch-action':'none','interaction-prompt':'none','environment-image':'neutral','exposure':'1.12','camera-orbit':trigger.dataset.orbit,'min-camera-orbit':'auto auto 42%','max-camera-orbit':'auto auto 210%','field-of-view':'30deg','min-field-of-view':'18deg','max-field-of-view':'40deg','animation-name':trigger.dataset.animation,'loading':'eager'};
  for(const [k,val] of Object.entries(attrs))v.setAttribute(k,val);
  v.addEventListener('error',()=>{if(serial===key)showFailure();},{once:true});
  v.addEventListener('load',()=>{
   if(serial!==key)return;
   if(v.availableAnimations.length!==1||v.availableAnimations[0]!==trigger.dataset.animation){showFailure();return;}
   stat.hidden=true;
   play.disabled=reset.disabled=false;
   play.onclick=()=>{if(v.paused)v.play();else v.pause();playback(v);};
   reset.onclick=()=>{v.cameraOrbit=trigger.dataset.orbit;v.cameraTarget='auto auto auto';v.fieldOfView='30deg';v.jumpCameraToGoal?.();};
   if(!reduced.matches)v.play();
   playback(v);
  },{once:true});
  stage.append(v);v.src=trigger.dataset.foeModel;
 }catch{if(key===serial)showFailure();}
}
for(const button of root.querySelectorAll('button[data-foe-model]'))button.addEventListener('click',()=>open(button));
