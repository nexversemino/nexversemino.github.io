const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('assets/valkyra-fx.js','utf8');
(async()=>{
  const mod=await import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {analyzeClip,findBones};').toString('base64'));
  const fd=fs.openSync('assets/valkyra/crimson-valkyra.glb','r');
  const h=Buffer.alloc(20); fs.readSync(fd,h,0,20,0);
  const bytes=Buffer.alloc(h.readUInt32LE(12));fs.readSync(fd,bytes,0,bytes.length,20);fs.closeSync(fd);
  const order=JSON.parse(bytes.toString()).animations.slice(0,37).map(c=>c.name);
  const ids=new Set(mod.VAELITH_FX_CLIP_ORDER);
  assert.equal(ids.size,16);
  assert.deepEqual(order.filter(k=>ids.has(k)),mod.VAELITH_FX_CLIP_ORDER);
  assert(ids.has('T10_07_SKL_BD_2'));
  assert(!ids.has('Mon_BlackDragon31_Btl_Atk02_2'));
  class V {
    constructor(x=0,y=0,z=0){this.set(x,y,z);}
    set(x,y,z){Object.assign(this,{x,y,z});return this;}
    lengthSq(){return this.x**2+this.y**2+this.z**2;}
    normalize(){const l=Math.sqrt(this.lengthSq()) || 1;return this.set(this.x/l,this.y/l,this.z/l);}
    clone(){return new V(this.x,this.y,this.z);}
  }
  let action={time:.37,paused:true,getClip(){return {duration:2};}};
  const mix={update(){},};
  const lev=t=>t<.3?0:t<.74?(t-.3)*2.5:1.10;
  const jump=t=> t<.24?0:t<.65?(t-.24)*2.8:t<1.09?1.15-(t-.65)*2.6:0;
  let motion=jump;
  const bone=(name,p)=>({name,isBone:true,children:[],getWorldPosition(v){return v.set(...p(action.time));}});
  const limbs=[bone('Pelvis',t=>[0,.8+motion(t),0]),bone('foot_l',t=>[.1,motion(t),0]),bone('foot_r',t=>[-.1,motion(t),0]),bone('hand_l',t=>[.35,1.05+motion(t),0]),bone('hand_r',t=>[-.35,1.05+motion(t),0])];
  const root={position:new V(),traverse(cb){limbs.forEach(cb);},getWorldDirection(v){return v.set(0,0,1);},updateMatrixWorld(){}};
  const bones=mod.findBones(root);
  assert.equal(bones.hands.length,2);
  assert.equal(bones.feet.length,2);
  let result=mod.analyzeClip(root,mix,action,bones,1.7,0);
  assert(result.events.some(e=>e.type==='takeoff'));
  assert(result.events.some(e=>e.type==='slam'&&e.t>.85&&e.t<1.3));
  assert.equal(action.time,.37);
  assert(action.paused);
  motion=lev;
  result=mod.analyzeClip(root,mix,action,bones,1.7,0);
  assert(!result.events.some(e=>e.type==='slam'));
  const cast=result.events.find(e=>e.type==='cast');
  assert.equal(cast.bone.name,'hand_r');
  assert(result.events.some(e=>e.type==='charge' && e.t<cast.t));
  console.log('PASS: exact effect order; actual jump, landing, levitation without fake landing; cast/charge and pose restoration.');
})().catch(err=>{console.error(err);process.exitCode=1;});
