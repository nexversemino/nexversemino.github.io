const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=45;
const scope={performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame(){}};
vm.createContext(scope);
vm.runInContext(fs.readFileSync('assets/facial-controls.js','utf8').replace(/^export /gm,''),scope);
vm.runInContext(fs.readFileSync('assets/speech-controls.js','utf8').replace(/^import .*;\s*/gm,'').replace(/^export /gm,''),scope);
function input(checked=true){return {checked,events:{},addEventListener(k,f){this.events[k]=f},removeEventListener(k){delete this.events[k]}}}
const names=['eyeBlinkLeft','eyeBlinkRight','mouthSmileLeft','mouthSmileRight','mouthFrownLeft','mouthFrownRight','mouthPressLeft','mouthPressRight','jawOpen','browDownLeft','browDownRight','browInnerUp'];
const mesh={morphTargetDictionary:Object.fromEntries(names.map((n,i)=>[n,i])),morphTargetInfluences:names.map(()=>0)};
const blink=input(),talk=input(),emotion={value:'joy',options:['none','joy','sad','angry','surprise','cry'].map(value=>({value})),addEventListener(){},removeEventListener(){}},wrap={dataset:{}};
let speech={weights:{E:.88},jaw:.42,group:'E'};
const dispose=scope.bindFace({model:{traverse:f=>f(mesh)},queueRender(){}},'valkyra',blink,talk,wrap,emotion,[],()=>speech);
for(const name of ['joy','sad','angry','surprise'])assert.equal(emotion.options.find(o=>o.value===name).disabled,false,name+' authored shapes must be enabled');
assert.equal(emotion.options.find(o=>o.value==='cry').disabled,true,'do not invent unsupported tears');
mesh.onBeforeRender();
assert.ok(mesh.morphTargetInfluences[0]>.7);assert.equal(mesh.morphTargetInfluences[8],.42);
assert.ok(mesh.morphTargetInfluences[2]>.4);assert.equal(mesh.morphTargetInfluences[2],mesh.morphTargetInfluences[3]);
speech={weights:{MBP:.88},jaw:.01,group:'MBP'};mesh.onBeforeRender();assert.ok(mesh.morphTargetInfluences[6]>.7);assert.equal(mesh.morphTargetInfluences[6],mesh.morphTargetInfluences[7]);
talk.checked=false;talk.events.change();assert.equal(mesh.morphTargetInfluences[6],0);assert.equal(mesh.morphTargetInfluences[8],0);
dispose();assert.ok(mesh.morphTargetInfluences.every(v=>v===0));
const groups=new Set();for(let t=0;t<3;t+=.005){const frame=scope.textSpeechFrame('Máme vílu. O úsměv prosím!',t);groups.add(frame.group);assert.ok(frame.jaw>=0&&frame.jaw<.9);assert.ok(Object.values(frame.weights).reduce((a,b)=>a+b,0)<.881)}
for(const group of ['MBP','A','E','FV','I','L','O','U','REST'])assert.ok(groups.has(group),group);
assert.equal(scope.textSpeechFrame('Ahoj',20).jaw,0,'mouth closes after phrase');
assert.equal(scope.textSpeechFrame('',0).jaw,0,'empty phrase stays neutral');
console.log('PASS: Valkyrie bilateral expressions, blink, authored jaw/lips, closure, cleanup and Czech text articulation.');
