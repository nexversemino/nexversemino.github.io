const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const f=fs.openSync('assets/valkyra/crimson-valkyra.glb','r');
const h=Buffer.alloc(20);fs.readSync(f,h);
const m=Buffer.alloc(h.readUInt32LE(12));fs.readSync(f,m);fs.closeSync(f);
const gltf=JSON.parse(m.toString('utf8'));
const context=vm.createContext({});
vm.runInContext(fs.readFileSync('assets/vaelith-hands.js','utf8').replace(/^export /gm,''),context);
const keys=vm.runInContext('Object.keys(PUNCHES)',context);
assert.equal(keys.length,4);
for(const [name,side] of [['__ual1_Punch_Jab','l'],['__ual1_Punch_Cross','r'],['game__ual1_Punch_Jab','l'],['game__ual1_Punch_Cross','r']]){
 const a=gltf.animations.find(a=>a.name===name);
 assert(a);
 const duration=Math.max(...a.samplers.map(s=>gltf.accessors[s.input].max[0]));
 const [start,closed,release,end]=vm.runInContext('PUNCHES['+JSON.stringify(name)+'].'+side,context);
 assert(0<=start&&start<closed&&closed<release&&release<end&&end<=duration+1e-5);
 context.interval=[start,closed,release,end];
 assert.equal(vm.runInContext('amountAt(interval[0],interval,1)',context),0);
 assert.equal(vm.runInContext('amountAt((interval[1]+interval[2])/2,interval,1)',context),1);
 assert.equal(vm.runInContext('amountAt(interval[3],interval,1)',context),0);
}
assert(keys.every(n=>!/Skl|T10|creature|__punch$/.test(n)));
console.log('PASS: selected genuine punches reach a closed fist and reopen; spell and rejected creature clips excluded.');
