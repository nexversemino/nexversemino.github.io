// Track Vaelith in full view, with a pre-framed stage for high flights.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const finite=(...v)=>v.every(Number.isFinite);
const point=(x,y,z)=>({x,y,z});
// Bounds from the final skinned Vaelith body, in units of its standing height.
// X/Z are relative to the pelvis; Y is measured from the unskinned floor.
// Widen before playing rather than trying to catch up with fast takeoffs.
const FLIGHT=Object.freeze({
 T10_07_SKL_BD_2:[-.50,.38,-.40,.53,2.25],
 Mon_BlackDragon31_Btl_Skl04_2:[-.48,.43,-.52,.69,1.77],
 Mon_BlackDragon31_Btl_Skl05_2:[-.51,.38,-.43,.66,2.04],
 Mon_BlackDragon31_Btl_Skl08_2:[-.43,.39,-.52,.64,2.11]
});

// Test every envelope point against the real vertical and horizontal aperture.
export function flightCameraRadius(points,target,{theta,phi},fov,aspect){
 const st=Math.sin(theta),ct=Math.cos(theta),sp=Math.sin(phi),cp=Math.cos(phi);
 const slope=Math.tan(clamp(fov,10,75)*Math.PI/360);
 let radius=0;
 for(const p of points){
  const x=p.x-target.x,y=p.y-target.y,z=p.z-target.z;
  const front=x*st*sp+y*cp+z*ct*sp;
  const right=x*ct-z*st,up=-x*st*cp+y*sp-z*ct*cp;
  radius=Math.max(radius,front+Math.max(Math.abs(right)/(slope*aspect*.91),Math.abs(up)/(slope*.90)));
 }
 return radius;
}
export function attachCharacterCamera({wrap,model,scene}){
 const root=scene.model,pelvis=root.getObjectByName('Pelvis');
 if(!pelvis)return ()=>{};
 const center=model.getCameraTarget(),dims=model.getDimensions(),initialOrbit=model.getCameraOrbit();
 const H=dims.y,W=dims.x,D=dims.z;
 if(!finite(H,W,D)||H<=0)return ()=>{};
 const boundCenter=model.getBoundingBoxCenter?.()||center;
 const floor=boundCenter.y-H*.5;
 const v=pelvis.position.clone();
 const localPosition=()=>{pelvis.getWorldPosition(v);return root.worldToLocal(v).clone()};
 root.updateWorldMatrix(true,true);
 const rest=localPosition();
 const media=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const baseRadius=initialOrbit.radius>0?initialOrbit.radius:H*2.35;
 let disposed=false,frame,lastTarget='',lastRadius=baseRadius,clip='',manual=false,wantsZoom=0,unexpectedLift=0;
 const pointers=new Set();
 const claimManual=()=>{manual=true;wrap.dataset.cameraFraming='manual'};
 const onPointerDown=e=>{pointers.add(e.pointerId);if(pointers.size>1)claimManual()};
 const onPointerEnd=e=>pointers.delete(e.pointerId);
 const onWheel=e=>{if(e.defaultPrevented)claimManual();else wantsZoom=performance.now()+800};
 const onKey=e=>{if(['+','-','=','Add','Subtract'].includes(e.key))wantsZoom=performance.now()+800};
 const onCamera=e=>{if(e.detail?.source==='user-interaction'&&performance.now()<wantsZoom)claimManual()};
 model.addEventListener('pointerdown',onPointerDown);
 model.addEventListener('lostpointercapture',onPointerEnd);
 model.addEventListener('pointerup',onPointerEnd);
 model.addEventListener('pointercancel',onPointerEnd);
 model.addEventListener('wheel',onWheel,{passive:true});
 model.addEventListener('keydown',onKey);
 model.addEventListener('camera-change',onCamera);
 model.setAttribute('interpolation-decay','60');
 model.minCameraOrbit='auto auto 0.5m';
 model.maxCameraOrbit='auto auto '+(Math.max(baseRadius*4,H*8)).toFixed(3)+'m';
 wrap.dataset.cameraView='body';
 function tick(){
  if(disposed)return;
  const currentClip=model.animationName||'';
  if(clip!==currentClip){
   if(manual)lastRadius=NaN; // A new clip returns control to the automatic framing.
   clip=currentClip;manual=false;wantsZoom=0;unexpectedLift=0;
  }
  root.updateWorldMatrix(true,false);
  const p=localPosition(),lift=p.y-rest.y;
  if(!finite(p.x,p.y,p.z,lift)){frame=requestAnimationFrame(tick);return}
  const known=Object.hasOwn(FLIGHT,clip)?FLIGHT[clip]:null;
  // A later added animation with sustained high vertical travel gets an automatic fallback.
  const measured=clamp((lift-H*.32)/(H*.24),0,1);
  unexpectedLift=known?0:Math.max(measured,unexpectedLift*.94);
  if(unexpectedLift<.02)unexpectedLift=0;
  const fitSpec=known||(unexpectedLift?[Math.min(-.46,-W/H*.6),Math.max(.46,W/H*.6),-.55,.60,Math.max(1.40,1.12+lift/H)]:null);
  const orbit=model.getCameraOrbit();
  const aspect=clamp(model.clientWidth/(model.clientHeight||1),.2,5);
  const fov=model.getFieldOfView();
  if(!finite(orbit.theta,orbit.phi,aspect,fov)){frame=requestAnimationFrame(tick);return}
  const target=point(center.x+p.x-rest.x,center.y+lift,center.z+p.z-rest.z);
  let radius=baseRadius;
  if(fitSpec){
   const [xmin,xmax,zmin,zmax,top]=fitSpec;
   const lower=floor-H*.065,upper=floor+H*top;
   const boxCenter=(upper+lower)*.5;
   // The ground rune is part of the shot, not a crop that follows the head.
   target.y=known?boxCenter:target.y+(boxCenter-target.y)*unexpectedLift;
   const envelope=[];
   for(const x of [xmin,xmax])for(const z of [zmin,zmax])for(const y of [lower,upper])
    envelope.push(point(p.x+x*H,y,p.z+z*H));
   for(let i=0;i<16;i++){
    const a=2*Math.PI*i/16,ring=H*.65;
    envelope.push(point(p.x+ring*Math.sin(a),lower,p.z+ring*Math.cos(a)));
   }
   const fit=flightCameraRadius(envelope,target,orbit,fov,aspect)+H*.06;
   radius=known?Math.max(baseRadius*1.12,fit):baseRadius+(Math.max(baseRadius,fit)-baseRadius)*unexpectedLift;
  }
  let changed=false;
  if(!manual&&pointers.size===0&&(!Number.isFinite(lastRadius)||Math.abs(radius-lastRadius)>H*.004)){
   model.cameraOrbit=orbit.theta.toFixed(7)+'rad '+orbit.phi.toFixed(7)+'rad '+radius.toFixed(4)+'m';
   lastRadius=radius;changed=true;
  }
  const value=[target.x,target.y,target.z].map(x=>x.toFixed(4)+'m').join(' ');
  // While the viewer is being operated, don't overwrite the native pan or zoom goal.
  if(pointers.size===0&&value!==lastTarget){
   model.cameraTarget=value;lastTarget=value;changed=true;
  }
  if(changed&&media?.matches)model.jumpCameraToGoal?.();
  wrap.dataset.cameraFraming=manual?'manual':fitSpec?'flight':'body';
  frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
 return ()=>{
  disposed=true;cancelAnimationFrame(frame);
  model.removeEventListener('pointerdown',onPointerDown);model.removeEventListener('lostpointercapture',onPointerEnd);
  model.removeEventListener('pointerup',onPointerEnd);model.removeEventListener('pointercancel',onPointerEnd);
  model.removeEventListener('wheel',onWheel);model.removeEventListener('keydown',onKey);model.removeEventListener('camera-change',onCamera);
  delete wrap.dataset.cameraView;delete wrap.dataset.cameraFraming;
 };
}
