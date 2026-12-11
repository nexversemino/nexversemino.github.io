// Track root-motion clips while keeping Vaelith in the full-body composition.
export function attachCharacterCamera({wrap,model,scene}){
 const pelvis=scene.model.getObjectByName('Pelvis');
 if(!pelvis)return ()=>{};
 const center=model.getCameraTarget(),v=pelvis.position.clone();
 const localPosition=()=>{scene.model.updateWorldMatrix(true,true);pelvis.getWorldPosition(v);return scene.model.worldToLocal(v).clone()};
 const rest=localPosition();
 let disposed=false,frame,last='';
 function tick(){
  if(disposed)return;
  const p=localPosition();
  const target=[center.x+p.x-rest.x,center.y+p.y-rest.y,center.z+p.z-rest.z].map(x=>x.toFixed(4)+'m').join(' ');
  if(target!==last){model.cameraTarget=target;last=target}
  frame=requestAnimationFrame(tick);
 }
 model.setAttribute('interpolation-decay','60');model.minCameraOrbit='auto auto 0.5m';wrap.dataset.cameraView='body';tick();
 return ()=>{disposed=true;cancelAnimationFrame(frame);delete wrap.dataset.cameraView};
}
