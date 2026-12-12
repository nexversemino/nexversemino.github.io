import assert from 'node:assert/strict';
import {attachCharacterCamera,flightCameraRadius} from '../assets/character-camera.js';

const origin={x:0,y:0,z:0};
const facing={theta:0,phi:Math.PI/2};
assert.ok(Math.abs(flightCameraRadius([{x:1,y:0,z:0}],origin,facing,60,1)-1/(Math.tan(Math.PI/6)*.91))<1e-10);
assert.ok(flightCameraRadius([{x:1,y:0,z:0}],origin,facing,60,.55)>flightCameraRadius([{x:1,y:0,z:0}],origin,facing,60,1));
assert.ok(flightCameraRadius([{x:0,y:2,z:1}],origin,facing,60,1)>4);

let callback,frame=0,reduced=false,cancelled;
globalThis.requestAnimationFrame=fn=>{callback=fn;return ++frame};
globalThis.cancelAnimationFrame=id=>{cancelled=id};
globalThis.matchMedia=()=>({get matches(){return reduced}});
const tick=()=>callback(++frame*16);
class Vec {
 constructor(x,y,z){Object.assign(this,{x,y,z})}
 clone(){return new Vec(this.x,this.y,this.z)}
}
class Viewer extends EventTarget{
 constructor(){
  super();this.animationName='idle';this.clientWidth=1000;this.clientHeight=740;this.orbits=[];this.jumps=0;
  this.orbit={theta:.25,phi:1.42,radius:8.37};this.attributes={};
 }
 getDimensions(){return{x:2.207,y:3.498,z:.602}}
 getBoundingBoxCenter(){return{x:0,y:1.749,z:0}}
 getCameraTarget(){return this.getBoundingBoxCenter()}
 getCameraOrbit(){return this.orbit}
 getFieldOfView(){return 30}
 setAttribute(name,value){this.attributes[name]=value}
 set cameraOrbit(value){this.orbits.push(value)}
 set cameraTarget(value){this.target=value}
 jumpCameraToGoal(){this.jumps++}
}
const model=new Viewer(),wrap={dataset:{}},pelvis={position:new Vec(0,1.56,0),getWorldPosition(v){Object.assign(v,this.position)}};
const scene={model:{getObjectByName:name=>name==='Pelvis'?pelvis:null,worldToLocal:v=>v,updateWorldMatrix(){}}};
const stop=attachCharacterCamera({wrap,model,scene});
tick();
assert.equal(wrap.dataset.cameraFraming,'body');
assert.equal(model.orbits.length,0);
for(const flight of ['T10_07_SKL_BD_2','Mon_BlackDragon31_Btl_Skl04_2','Mon_BlackDragon31_Btl_Skl05_2','Mon_BlackDragon31_Btl_Skl08_2']){
 model.animationName=flight;tick();
 assert.equal(wrap.dataset.cameraFraming,'flight',flight+' widens at selection, before it rises');
 assert.match(model.orbits.at(-1),/^0[.]2500000rad 1[.]4200000rad /);
 assert.ok(parseFloat(model.orbits.at(-1).split(' ')[2])>model.orbit.radius);
}
const before=model.orbits.length;
model.dispatchEvent(new Event('wheel'));
model.dispatchEvent(new CustomEvent('camera-change',{detail:{source:'user-interaction'}}));
model.clientWidth=350;tick();pelvis.position.y=3;tick();
assert.equal(wrap.dataset.cameraFraming,'manual');
assert.equal(model.orbits.length,before,'Manual zoom remains in control while the clip plays');
model.animationName='idle';pelvis.position.y=1.56;tick();
assert.equal(wrap.dataset.cameraFraming,'body');
assert.match(model.orbits.at(-1),/8[.]3700m$/);
reduced=true;model.animationName='T10_07_SKL_BD_2';tick();
assert.ok(model.jumps>0,'Reduced motion uses an immediate reframing rather than a second animation');
const active=frame;
stop();
assert.equal(cancelled,active);
assert.equal(wrap.dataset.cameraView,undefined);
assert.equal(wrap.dataset.cameraFraming,undefined);
console.log('PASS: perspective fit, anticipatory flight envelopes, orientation, manual zoom, reduced motion, cleanup');
