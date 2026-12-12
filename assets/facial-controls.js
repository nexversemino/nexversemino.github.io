// Silent Czech articulation demonstration. These are visual mouth families,
// not one unique visible shape per consonant and not audio-synchronised lip sync.
// Czech spelling -> visible articulation families. Several consonants are
// visually indistinguishable without sound (e.g. P/B/M or T/D/N).
export const speechPhonemeGroups={
 A:['A'],Á:['A'],E:['E'],É:['E'],Ě:['I','E'],I:['I'],Í:['I'],Y:['I'],Ý:['I'],O:['O'],Ó:['O'],U:['U'],Ú:['U'],Ů:['U'],
 M:['MBP'],B:['MBP'],P:['MBP'],F:['FV'],V:['FV'],L:['L'],
 T:['TDN'],D:['TDN'],N:['TDN'],Ť:['TDN'],Ď:['TDN'],Ň:['TDN'],
 S:['SZ'],Z:['SZ'],C:['TDN','SZ'],Š:['SH'],Ž:['SH'],Č:['TDN','SH'],
 R:['R'],Ř:['R','SH'],K:['KG'],G:['KG'],CH:['KG'],H:['KG'],J:['I'],
 Q:['KG'],W:['FV'],X:['KG','SZ']
};
const speechSteps=[
 ['MBP',.12],['A',.2],['MBP',.1],['A',.17],['REST',.1],
 ['FV',.13],['I',.17],['TDN',.11],['E',.18],['L',.12],['A',.19],
 ['SZ',.14],['I',.16],['SH',.14],['E',.18],['KG',.12],['O',.19],
 ['R',.14],['U',.21],['TDN',.1],['A',.18],['REST',.32]
];
const speechDuration=speechSteps.reduce((n,s)=>n+s[1],0);
const jawOpening={MBP:.025,FV:.12,L:.44,TDN:.26,SZ:.17,SH:.24,KG:.38,R:.28,A:.86,E:.52,I:.3,O:.7,U:.36,REST:0};
export function speechFrame(seconds){
 let phase=((seconds%speechDuration)+speechDuration)%speechDuration,index=0;
 while(phase>=speechSteps[index][1]&&index<speechSteps.length-1){phase-=speechSteps[index][1];index++}
 const current=speechSteps[index][0],previous=speechSteps[(index+speechSteps.length-1)%speechSteps.length][0];
 const x=Math.min(1,phase/.055),blend=x*x*(3-2*x),weights={};
 if(previous!=='REST')weights[previous]=(1-blend)*.88;
 if(current!=='REST')weights[current]=(weights[current]||0)+blend*.88;
 return {group:current,weights,jaw:(jawOpening[previous]*(1-blend)+jawOpening[current]*blend)*.88,duration:speechDuration};
}
// Additive facial controls, applied after the body mixer without replacing its clip.
export function bindFace(scene,character,blinkInput,talkInput,wrap,emotionInput,angerEyeNames=[],speechSample=()=>null,animationFace=null){
 const emotionPatterns={joy:/^(mouthSmile(Left|Right)?|happy|joy)$/i,sad:/^(mouthFrown(Left|Right)?|sad)$/i,angry:/^(browDownLeft|browDownRight|angry)$/i,cry:/^(cry|tear)$/i,surprise:/^(surprise|mouthFunnel|jawOpen|browInnerUp|browOuterUpLeft|browOuterUpRight)$/i};
 const bindings=[],eyeBindings=[];let disposed=false,frame,eyeAngry;
 const wantedEyes=new Set(angerEyeNames);
 scene.model.traverse(mesh=>{if(!wantedEyes.has(mesh.name)||!mesh.material)return;const original=mesh.material,materials=Array.isArray(original)?original:[original];const clones=materials.map(m=>m.clone());mesh.material=Array.isArray(original)?clones:clones[0];eyeBindings.push({mesh,original,materials,clones})});

 // Monstrum's six irises share a textured body mesh. Mask only vertices belonging
 // to its authored blink targets; replacing the entire material would tint armor.
 if(character==='robot-b')scene.model.traverse(mesh=>{
  const dict=mesh.morphTargetDictionary,geo=mesh.geometry;if(!dict||!geo?.attributes?.position)return;
  const targets=Object.keys(dict).filter(n=>/^Eye\d+Blink$/.test(n)).map(n=>geo.morphAttributes.position[dict[n]]);if(!targets.length)return;
  const originalGeometry=geo,copy=geo.clone(),mask=geo.attributes.position.clone();mask.array.fill(0);
  for(let i=0;i<mask.count;i++)if(targets.some(a=>Math.abs(a.getX(i))+Math.abs(a.getY(i))+Math.abs(a.getZ(i))>.00001))mask.setX(i,1);
  copy.setAttribute('angerEyeMask',mask);mesh.geometry=copy;const original=mesh.material,materials=Array.isArray(original)?original:[original],amount={value:0};
  const clones=materials.map(source=>{const material=source.clone(),before=source.onBeforeCompile;material.onBeforeCompile=function(shader,...args){before?.call(this,shader,...args);shader.uniforms.angerEyeAmount=amount;shader.vertexShader='attribute vec3 angerEyeMask; varying float vAngerEyeMask;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAngerEyeMask=angerEyeMask.x;');shader.fragmentShader='varying float vAngerEyeMask; uniform float angerEyeAmount;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0,0.02,0.04),clamp(vAngerEyeMask*angerEyeAmount,0.0,1.0));')};material.customProgramCacheKey=()=> 'morfiai-six-eye-anger-v1';return material});
  mesh.material=Array.isArray(original)?clones:clones[0];eyeBindings.push({mesh,original,materials,clones,masked:true,amount,originalGeometry,copy});
 });
 function colorEyes(){const angry=emotionInput?.value==='angry';if(angry===eyeAngry)return;eyeAngry=angry;for(const b of eyeBindings){if(b.masked){b.amount.value=angry?1:0;continue}for(let i=0;i<b.clones.length;i++){const m=b.clones[i],source=b.materials[i];if(angry){m.color?.set('#ff1828');m.emissive?.set('#ff101c');m.emissiveIntensity=.9;m.vertexColors=false}else{m.color?.copy(source.color);m.emissive?.copy(source.emissive);m.emissiveIntensity=source.emissiveIntensity;m.vertexColors=source.vertexColors}m.needsUpdate=true}}wrap.dataset.faceAngryEyes=String(angry?eyeBindings.filter(b=>!b.masked).length:0)}
 scene.model.traverse(mesh=>{
  const d=mesh.morphTargetDictionary,w=mesh.morphTargetInfluences;if(!d||!w)return;
  const blink=Object.keys(d).filter(n=>character==='robot-b'?/^Eye\d+Blink$/.test(n):/^(blink|web_blink|eyeBlinkLeft|eyeBlinkRight)$/i.test(n));
  const talk=Object.keys(d).filter(n=>/^(talk|web_talk|jawOpen)$/i.test(n)||(character==='laya'&&/mouth/i.test(mesh.name)&&n==='surprise'));
  const visemes=Object.fromEntries(Object.keys(d).filter(n=>/^viseme_(A|E|I|O|U|MBP|FV|L|TDN|SZ|SH|KG|R)$/i.test(n)).map(n=>[n.slice(7).toUpperCase(),d[n]]));
  const emotions=Object.fromEntries(Object.entries(emotionPatterns).map(([kind,pattern])=>[kind,Object.keys(d).filter(n=>pattern.test(n)).map(n=>d[n])]));
  if(!blink.length&&!talk.length&&!Object.keys(visemes).length&&!Object.values(emotions).some(a=>a.length))return;
  const indices=[...new Set([...blink.map(n=>d[n]),...talk.map(n=>d[n]),...Object.values(visemes),...Object.values(emotions).flat()])];const base=new Map(indices.map(i=>[i,w[i]]));const before=mesh.onBeforeRender;
  const lips=character==='valkyra'?{smile:Object.keys(d).filter(n=>/^mouthSmile(Left|Right)?$/i.test(n)).map(n=>d[n]),press:Object.keys(d).filter(n=>/^mouthPress(Left|Right)?$/i.test(n)).map(n=>d[n])}:{smile:[],press:[]};
  for(const i of Object.values(lips).flat())if(!base.has(i))base.set(i,w[i]);
  const auto=Object.entries(d).map(([name,i])=>[animationFace?.shapeKey(name),i]).filter(([key])=>key);
  for(const [,i] of auto)if(!base.has(i))base.set(i,w[i]);
  const b={mesh,auto,blink:blink.map(n=>d[n]),talk:talk.map(n=>d[n]),visemes,emotions,lips,base,before};bindings.push(b);
  mesh.onBeforeRender=function(...args){before?.apply(this,args);apply(b,performance.now()/1000)};
 });
 const blinkCount=bindings.reduce((n,b)=>n+b.blink.length,0),talkCount=bindings.reduce((n,b)=>n+b.talk.length+Object.keys(b.visemes).length,0);
 blinkInput.disabled=!blinkCount;talkInput.disabled=!talkCount;wrap.dataset.faceBlinkTargets=String(blinkCount);wrap.dataset.faceTalkTargets=String(talkCount);wrap.dataset.faceVisemeTargets=String(bindings.reduce((n,b)=>n+Object.keys(b.visemes).length,0));
 if(emotionInput){
  const supports=value=>value==='none'||(value==='auto'?!!animationFace&&bindings.some(b=>b.auto.length):bindings.some(b=>b.emotions[value]?.length)||(value==='angry'&&eyeBindings.length));
  for(const option of emotionInput.options){option.disabled=!supports(option.value);if(option.value==='auto')option.hidden=option.disabled}
  if(!supports(emotionInput.value))emotionInput.value='none';
  emotionInput.disabled=![...emotionInput.options].some(o=>o.value!=='none'&&!o.disabled)
 }
 function amounts(t){
  const phase=t%4.3;
  // Vaelith closes briskly, holds full contact long enough for a low-FPS frame,
  // then opens more slowly. Other character blink curves are unchanged.
  const ease=x=>x*x*(3-2*x);
  const blink=character==='valkyra'?(phase<.065?ease(phase/.065):phase<.120?1:phase<.238?1-ease((phase-.120)/.118):0):phase<.22?Math.sin(Math.PI*phase/.22)**.65:0;
  return {blink,speech:speechSample()||speechFrame(t)}
 }
 function apply(b,t){
  const a=amounts(t),hasVisemes=Object.keys(b.visemes).length>0;
  if(emotionInput?.value==='auto'&&animationFace){
   const weights=animationFace.sample();
   for(const [key,i] of b.auto){
    const relax=key==='eyeSquint'&&blinkInput.checked?1-a.blink:talkInput.checked&&/^(jaw|mouth)/.test(key)?.22:1;
    b.mesh.morphTargetInfluences[i]=Math.max(0,Math.min(1,(weights[key]||0)*relax));
   }
  }else if(emotionInput?.value!=='none')for(const i of b.emotions[emotionInput?.value]||[])b.mesh.morphTargetInfluences[i]=.8*(talkInput.checked&&hasVisemes? .25:1);
  if(blinkInput.checked)for(const i of b.blink)b.mesh.morphTargetInfluences[i]=a.blink;
  if(talkInput.checked){
   if(hasVisemes){for(const [group,i] of Object.entries(b.visemes))b.mesh.morphTargetInfluences[i]=a.speech.weights[group]||0;for(const i of b.talk)b.mesh.morphTargetInfluences[i]=b.base.get(i)}
   else {
    for(const i of b.talk)b.mesh.morphTargetInfluences[i]=a.speech.jaw;
    // The Valkyrie's authored lip shapes add articulation to its existing jaw rig.
    // They remain additive to the body mixer and never deform the whole head.
    const weights=a.speech.weights;
    for(const i of b.lips.smile)b.mesh.morphTargetInfluences[i]=Math.max(emotionInput?.value==='joy'?.2:0,(weights.E||0)*.55+(weights.I||0)*.7);
    for(const i of b.lips.press)b.mesh.morphTargetInfluences[i]=(weights.MBP||0)*.85+(weights.FV||0)*.4;
   }
  }
 }
 function restore(type){for(const b of bindings)for(const i of b[type])b.mesh.morphTargetInfluences[i]=b.base.get(i);scene.queueRender()}
 const emotionChange=()=>{for(const b of bindings)for(const i of [...Object.values(b.emotions).flat(),...b.auto.map(([,i])=>i)])b.mesh.morphTargetInfluences[i]=b.base.get(i);scene.queueRender()};emotionInput?.addEventListener('change',emotionChange);
 const blinkChange=()=>{if(!blinkInput.checked)restore('blink')},talkChange=()=>{if(!talkInput.checked){restore('talk');for(const b of bindings)for(const i of [...Object.values(b.visemes),...Object.values(b.lips).flat()])b.mesh.morphTargetInfluences[i]=b.base.get(i);emotionChange();wrap.dataset.faceSpeechGroup='off'}};blinkInput.addEventListener('change',blinkChange);talkInput.addEventListener('change',talkChange);
 function tick(){if(disposed)return;colorEyes();wrap.dataset.faceSpeechGroup=talkInput.checked?speechFrame(performance.now()/1000).group:'off';wrap.dataset.faceBlink=blinkInput.checked?'on':'off';wrap.dataset.faceTalk=talkInput.checked?'on':'off';wrap.dataset.faceEmotion=emotionInput?.value||'none';if(blinkInput.checked||talkInput.checked||(emotionInput&&emotionInput.value!=='none')){for(const b of bindings)apply(b,performance.now()/1000);scene.queueRender();wrap.dataset.faceBlink=blinkInput.checked?'on':'off';wrap.dataset.faceTalk=talkInput.checked?'on':'off'}frame=requestAnimationFrame(tick)}tick();
 return ()=>{disposed=true;cancelAnimationFrame(frame);for(const b of eyeBindings){b.mesh.material=b.original;if(b.masked){b.mesh.geometry=b.originalGeometry;b.copy.dispose()}for(const m of b.clones)m.dispose()}emotionInput?.removeEventListener('change',emotionChange);blinkInput.removeEventListener('change',blinkChange);talkInput.removeEventListener('change',talkChange);for(const b of bindings){b.mesh.onBeforeRender=b.before;for(const [i,v] of b.base)b.mesh.morphTargetInfluences[i]=v}};
}
