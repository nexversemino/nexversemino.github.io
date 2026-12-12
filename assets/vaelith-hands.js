/** Hand corrections for confirmed Vaelith punches. Other clips keep their original fingers. */
const PUNCHES = {
  __ual1_Punch_Jab: {l: [.07, .17, .46, .71], r: [0, .10, .50, .79], guard: 'r'},
  __ual1_Punch_Cross: {r: [.12, .23, .62, .94], l: [0, .16, .64, .95], guard: 'l'},
  game__ual1_Punch_Jab: {l: [.07, .18, .48, .74], r: [0, .10, .52, .82], guard: 'r'},
  game__ual1_Punch_Cross: {r: [.12, .23, .62, .94], l: [0, .16, .64, .95], guard: 'l'},
};
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const fistName=side=>'morfiaiFist'+side.toUpperCase();
function amountAt(t, [a,b,c,d], strength) {
  if(t<=a || t>=d) return 0;
  if(t<b) return strength*smooth((t-a)/(b-a));
  return t<=c ? strength : strength*(1-smooth((t-c)/(d-c)));
}
function folded(y, n, spread, handMask) {
  // The added corrective shape is in the actual glove's bind space, not the
  // nominal digit bones: several of those have zero weights on this mesh.
  const thumbRegion=smooth((n-.038)/.014)*(1-smooth((spread+.027)/.023));
  const finger=handMask*smooth((y-.035)/.018)*(1-smooth((n-.038)/.021))*(1-smooth((Math.abs(spread)-.039)/.016));
  const thumb=handMask*smooth((y-.024)/.026)*thumbRegion;
  const a=87*Math.PI/180, b=65*Math.PI/180;
  const knuckle=.043, intermediate=.064, centre=.027+.11*spread;
  const s=Math.sin(a), c=Math.cos(a), elbow=intermediate-knuckle;
  const thickness=n-centre, distal=y-intermediate;
  const py=knuckle+(y-knuckle)*c-thickness*s;
  const pn=centre+(y-knuckle)*s+thickness*c;
  const dy=knuckle+elbow*c+distal*Math.cos(a+b)-thickness*Math.sin(a+b);
  const dn=centre+elbow*s+distal*Math.sin(a+b)+thickness*Math.cos(a+b);
  const mix=smooth(distal/.009);
  return [finger*(py+(dy-py)*mix-y)+.007*thumb,
          finger*(pn+(dn-pn)*mix-n)-.012*thumb,
          .022*thumb];
}
function buildShapes(scene) {
  const mesh=scene.model.getObjectByName('Vaelith');
  const geo=mesh?.geometry, joints=geo?.attributes?.skinIndex, weights=geo?.attributes?.skinWeight, pos=geo?.attributes?.position;
  if(!mesh?.isSkinnedMesh||!joints||!weights||!pos||!geo.index||geo.morphAttributes.position?.length)return null;
  const sides=['l','r'].map(side=>({
    side, hand:scene.model.getObjectByName('Hand_'+side.toUpperCase()),
    digits:new Set(mesh.skeleton.bones.flatMap((b,i)=>b.name==='Hand_'+side.toUpperCase()||(/^(thumb|middle|index)_/.test(b.name)&&b.name.endsWith('_'+side))?[i]:[]))
  }));
  if(sides.some(s=>!s.hand||!s.digits.size))return null;
  scene.model.updateWorldMatrix(true,true);
  const revised=geo.clone(), xyz=mesh.position.clone(), output=mesh.position.clone();
  const tmp=xyz.clone(), zero=xyz.clone(), bx=xyz.clone(), by=xyz.clone(), bz=xyz.clone(), mat=mesh.matrix.clone();
  const getters=['getX','getY','getZ','getW'];
  revised.morphTargetsRelative=true;
  revised.morphAttributes.position=sides.map(({side,hand,digits})=>{
    const values=new Float32Array(pos.count*3), mirror=side==='r'?1:-1;
    const handOrigin=mesh.worldToLocal(hand.localToWorld(xyz.clone().set(0,0,0)));
    for(let i=0;i<pos.count;i++){
      let total=0;
      for(const field of getters){
        const id=joints[field](i), w=weights[field](i);
        if(digits.has(id))total+=w;
      }
      if(total<.12)continue;
      mesh.getVertexPosition(i,xyz);mesh.localToWorld(xyz);hand.worldToLocal(xyz);
      if(xyz.y<.021||xyz.y>.12)continue;
      const inward=.875*mirror*xyz.x-.484*xyz.z;
      const [y,normal,radial]=folded(xyz.y,inward,.484*mirror*xyz.x+.875*xyz.z,smooth((total-.12)/.74));
      if(Math.abs(y)+Math.abs(normal)+Math.abs(radial)<1e-8)continue;
      output.set(mirror*(.875*normal+.484*radial),y,-.484*normal+.875*radial);
      mesh.worldToLocal(hand.localToWorld(output)).sub(handOrigin);
      // Translate skinned-space offsets back into pre-skin buffer space.
      mesh.applyBoneTransform(i,zero.set(0,0,0));
      mesh.applyBoneTransform(i,bx.set(1,0,0)).sub(zero);
      mesh.applyBoneTransform(i,by.set(0,1,0)).sub(zero);
      mesh.applyBoneTransform(i,bz.set(0,0,1)).sub(zero);
      mat.set(bx.x,by.x,bz.x,0,bx.y,by.y,bz.y,0,bx.z,by.z,bz.z,0,0,0,0,1).invert();
      tmp.copy(output).applyMatrix4(mat).toArray(values,i*3);
    }
    const attribute=new geo.index.constructor(values,3);
    attribute.name=fistName(side);
    return attribute;
  });
  mesh.geometry=revised;
  mesh.updateMorphTargets();
  return {mesh,geo,revised};
}
export function installVaelithHands(scene) {
  const clips=scene?.animationsByName, model=scene?.model;
  if(!clips?.get||!model?.getObjectByName)return ()=>{};
  const vecTrack=[...clips.values()].flatMap(clip=>clip.tracks).find(t=>t.name.endsWith('.position'));
  if(!vecTrack||!Object.keys(PUNCHES).some(name=>clips.has(name)))return ()=>{};
  const shapes=buildShapes(scene);
  if(!shapes)return ()=>{};
  const installed=[];
  for(const [name,pose] of Object.entries(PUNCHES)) {
    const original=clips.get(name);
    if(!(original?.duration>0))continue;
    const revised=original.clone();
    for(const side of ['l','r']) {
      if(!pose[side])continue;
      const frame=pose[side].map(t=>Math.min(t,original.duration)), [a,b,c,d]=frame;
      const keyTimes=[0,original.duration,a,b,c,d];
      for(const [lo,hi] of [[a,b],[c,d]])for(let i=1;i<4;i++)keyTimes.push(lo+(hi-lo)*i/4);
      const times=[...new Set(keyTimes)].sort((a,b)=>a-b);
      const values=times.map(t=>amountAt(t,frame,pose.guard===side?.74:1));
      revised.tracks.push(new vecTrack.constructor(shapes.mesh.name+'.morphTargetInfluences['+fistName(side)+']',times,values));
    }
    clips.set(name,revised);
    installed.push([name,original,revised]);
  }
  return ()=>{
    for(const [name,original,revised] of installed)if(clips.get(name)===revised){
      scene.mixer?.uncacheClip?.(revised);
      clips.set(name,original);
    }
    if(shapes.mesh.geometry===shapes.revised){
      shapes.mesh.geometry=shapes.geo;
      delete shapes.mesh.morphTargetDictionary;
      delete shapes.mesh.morphTargetInfluences;
    }
    shapes.revised.dispose();
  };
}
