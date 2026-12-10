// Keep root-motion clips in view without changing their animation tracks.
export function attachCharacterCamera({wrap,model,scene}){
 const pelvis=scene.model.getObjectByName('Pelvis'),head=scene.model.getObjectByName('head');
 if(!pelvis||!head)return ()=>{};
 const center=model.getCameraTarget(),v=pelvis.position.clone();
 const localPosition=bone=>{scene.model.updateWorldMatrix(true,true);bone.getWorldPosition(v);return scene.model.worldToLocal(v).clone()};
 const rest=localPosition(pelvis),panel=document.createElement('div');panel.className='nex-camera-controls';
 panel.innerHTML='<button type="button" aria-pressed="true">Celá postava</button><button type="button" aria-pressed="false">Detail tváře</button>';
 wrap.querySelector('.nex-model-slot').appendChild(panel);
 const buttons=panel.querySelectorAll('button');let mode='body',disposed=false,frame,last='';
 function view(next){mode=next;last='';buttons[0].setAttribute('aria-pressed',String(mode==='body'));buttons[1].setAttribute('aria-pressed',String(mode==='face'));model.cameraOrbit=mode==='face'?'0deg 80deg 1.15m':'0deg 80deg 125%';wrap.dataset.cameraView=mode}
 buttons[0].addEventListener('click',()=>view('body'));buttons[1].addEventListener('click',()=>view('face'));
 function tick(){
  if(disposed)return;
  const p=localPosition(mode==='face'?head:pelvis);
  if(mode==='body')p.set(center.x+p.x-rest.x,center.y+p.y-rest.y,center.z+p.z-rest.z);
  else p.y+=.16;
  const target=`${p.x.toFixed(4)}m ${p.y.toFixed(4)}m ${p.z.toFixed(4)}m`;
  if(target!==last){model.cameraTarget=target;last=target}
  frame=requestAnimationFrame(tick);
 }
 model.setAttribute('interpolation-decay','60');model.minCameraOrbit='auto auto 0.5m';view('body');tick();
 return ()=>{disposed=true;cancelAnimationFrame(frame);panel.remove();delete wrap.dataset.cameraView};
}
