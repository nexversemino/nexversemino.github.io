import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../assets/laya-offline-flyover.js',import.meta.url));
const {offlineFlyover}=await import('data:text/javascript;base64,'+source.toString('base64'));
function make(){
 const node=new EventTarget();
 node.paused=true;node.hidden=true;node.dataset={src:'/svet/media/zimni-prelet.mp4'};node.playCount=0;node.pauseCount=0;
 node.getAttribute=name=>node[name]??null;
 node.play=()=>{node.paused=false;node.playCount++;node.dispatchEvent(new Event('play'));return Promise.resolve()};
 node.pause=()=>{node.paused=true;node.pauseCount++;node.dispatchEvent(new Event('pause'))};
 return node;
}
for(const reduced of [false,true]){
 globalThis.matchMedia=()=>({matches:reduced});
 const video=make(),button=make();
 const player=offlineFlyover(video,{autoplay:true,button});
 player.show(false);
 assert.equal(video.src,undefined,'never fetch video during live state');
 player.show(true);
 assert.equal(video.src,video.dataset.src);
 assert.equal(video.hidden,false);
 assert.equal(video.playCount,reduced?0:1);
 assert.equal(button.hidden,false);
 if(reduced)button.dispatchEvent(new Event('click'));
 assert.equal(button.textContent,'Pozastavit záznam');
 button.dispatchEvent(new Event('click'));
 assert(video.paused);
 player.show(false);
 assert(video.hidden&&button.hidden);
 player.show(true);
 assert(video.paused,'do not auto-restart manually paused preview');
}
const video=make();let fallback=false;
const player=offlineFlyover(video,{onError:()=>{fallback=true}});
player.show(true);
assert.equal(video.playCount,0,'native controls are user-started');
await video.play();
player.show(false);
assert(video.paused&&video.hidden,'return to live stops playback');
player.show(true);video.dispatchEvent(new Event('error'));
assert(fallback&&video.hidden,'use poster if the offline asset fails');
for(const file of ['../laya/index.html','../svet/index.html']){
 const html=await readFile(new URL(file,import.meta.url),'utf8');
 if(file.includes('/svet/')&&html.includes('id="training-title"')){
  assert.match(html,/<video\b[^>]*\s+src="[^"]*zimni-prelet\.mp4"[^>]*preload="none"[^>]*controls/);
  assert.match(html,/Momentálně trénujeme modely, proto je Laya živě nedostupná/);
  assert.doesNotMatch(html,/<script\b(?![^>]*neon-pointer\.js)|live[.]morfiai[.]eu/);
 }else{
  assert.match(html,/<video\b[^>]*data-src="[^"]*zimni-prelet\.mp4"[^>]*hidden>/);
  assert.doesNotMatch(html,/<video\b[^>]*\s+src="[^"]*zimni-prelet\.mp4"/);
  if(html.includes('data-live-status=""')){
   assert.match(html,/Momentálně trénujeme modely, proto je Laya živě nedostupná/);
   assert.match(html,/laya-live[.]js[?]v=training-pause-1/);
  }
 }
}
console.log('PASS: offline-only loading, pause, controls, reduced motion, fallback');
