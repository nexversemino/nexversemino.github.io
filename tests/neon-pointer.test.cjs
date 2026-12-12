const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const css=fs.readFileSync('assets/neon-pointer.css','utf8');
const js=fs.readFileSync('assets/neon-pointer.js','utf8');
const root=new Set(),handlers={},docEvents={};
const fine={matches:true,addEventListener(_,fn){this.update=fn}},forced={matches:false,addEventListener(_,fn){this.update=fn}};
const document={hidden:false,body:{append(el){this.pointer=el}},documentElement:{classList:{add:x=>root.add(x),remove:x=>root.delete(x)}},querySelector:()=>null,createElement:()=>({style:{},setAttribute(key,v){this[key]=v}}),addEventListener:(name,fn)=>docEvents[name]=fn};
vm.runInNewContext(js,{document,matchMedia:q=>q.includes('forced-colors')?forced:fine,addEventListener:(name,fn)=>handlers[name]=fn});
const active=()=>root.has('morfiai-neon-active');
const move=(pointerType='mouse',target)=>handlers.pointermove({pointerType,target,clientX:21,clientY:45});
assert(!active());
assert.equal(document.body.pointer['aria-hidden'],'true');
move();assert(active());assert.equal(document.body.pointer.style.transform,'translate3d(21px,45px,0)');
move('mouse',{closest:css=>css.includes('input')});assert(!active());
move('touch');assert(!active());
move();handlers.pointerout({relatedTarget:null});assert(!active());
move();document.hidden=true;docEvents.visibilitychange();assert(!active());
forced.matches=true;move();assert(!active());
assert.equal((css.match(/background-position:var\(--morfiai-pointer-phase\) 50%/g)||[]).length,2);
assert.match(css,/#morfiai-cursor-ring, #morfiai-cursor-ball, \.article-prism-cursor/);
assert.match(css,/morfiai-game-cursor/);assert.match(css,/morfiai-arena-pointer/);
assert.doesNotMatch(css,/#morfiai-guide-ball/);
for(const page of ['index.html','laya/index.html','blog/index.html','engine/index.html','milo/index.html','command-center/index.html','3d-tisky/index.html','svet/index.html']){
 const html=fs.readFileSync(page,'utf8');
 assert.equal((html.match(/neon-pointer\.js/g)||[]).length,1,page);
}
console.log('PASS: shared spectrum, pointer hotspot, ordinary mouse only, native input/high contrast, hidden old ring, game pointer untouched.');

assert.doesNotMatch(fs.readFileSync('assets/site-client.js','utf8'),/morfiai-cursor-(?:ring|ball)/);
assert.doesNotMatch(fs.readFileSync('assets/article-story.js','utf8'),/article-prism-cursor/);
