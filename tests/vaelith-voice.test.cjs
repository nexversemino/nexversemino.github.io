
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=documentLike();
function documentLike(){
 const el=()=>({value:'Ahoj. Jmenuju se Vaelith.',textContent:'',events:{},
   addEventListener(k,f){this.events[k]=f},removeEventListener(k){delete this.events[k]},dispatchEvent(){},remove(){}
 });
 const input=el(),status=el(),button=el(),panel=el(),select=el();select.value='pozdrav';panel.querySelector=k=>k==='input'?input:k==='button'?button:k==='select'?select:status;
 const synth=el();synth.voices=[];synth.getVoices=()=>synth.voices;synth.speak=x=>{c.utterance=x};synth.cancel=()=>c.cancelled=true;
 function Audio(src){c.audio=this;this.src=src;this.play=()=>Promise.resolve();this.pause=()=>{this.paused=true};this.currentTime=.1}
 return {input,status,button,panel,select,synth,Audio};
}
const wrap={dataset:{},appendChild(){}},talk={checked:false,disabled:false,dispatchEvent(){}};
const scope={speechPhonemeGroups:{A:['A']},performance:{now:()=>1},document:{createElement:()=>c.panel},Audio:c.Audio,Event,
 window:{speechSynthesis:c.synth,SpeechSynthesisUtterance:class{constructor(t){this.text=t}}}};
vm.createContext(scope);
vm.runInContext(fs.readFileSync('assets/speech-controls.js','utf8').replace(/^import .*$/gm,'').replace(/^export /gm,''),scope);
const player=scope.attachSpeech(wrap,talk);
const female={name:'Microsoft Vlasta',lang:'cs-CZ',localService:true};
const male={name:'Microsoft Jakub',lang:'cs-CZ',localService:true};
const remote={name:'Microsoft Vlasta Online (Natural)',lang:'cs-CZ',localService:false};
assert.equal(scope.pickFemaleCzechVoice([male,remote]),null,'no male or cloud fallback for typed text');
assert.equal(scope.pickFemaleCzechVoice([male,remote,female]),female);
c.synth.voices=[male,remote,female];
c.button.events.click();
assert.equal(c.utterance,undefined,'author greeting takes priority even when a local voice is available');
assert.match(c.audio.src,/\/assets\/valkyra\/pozdrav-vaelith-autorka-cs\.mp3/);
assert.equal(wrap.dataset.speechState,'speaking');assert.equal(talk.checked,true);assert.ok(player.sample());
c.audio.onended();assert.equal(talk.checked,false);assert.equal(wrap.dataset.speechState,'idle');assert.equal(c.audio.paused,true);
c.synth.voices=[];
for(const [id,mood,text] of [['zvedava','Zvědavá','Počkej.'],['pobavena','Pobavená','A ne,'],['rozhodna','Rozhodná','Zůstaň'],['radostna','Radostná','Mám to!']]){
 c.select.value=id;c.select.events.change();
 assert.ok(c.panel.innerHTML.includes(mood));assert.ok(c.input.value.startsWith(text));
 c.button.events.click();assert.equal(c.audio.src,'/assets/valkyra/replika-'+id+'-cs.mp3');
 assert.match(c.status.textContent,/syntetický český hlas/);assert.equal(c.utterance,undefined);
 assert.ok(fs.statSync('.'+c.audio.src).size>5000);c.audio.onended();
}
c.select.value='pobavena';c.select.events.change();c.button.events.click();
const oldAudio=c.audio;c.select.value='pozdrav';c.select.events.change();assert.equal(oldAudio.paused,true);
assert.match(c.status.textContent,/hlasem autorky/);
c.input.value='Ahoj, Mino!';c.input.events.input();assert.equal(c.select.value,'custom');c.button.events.click();
assert.equal(c.utterance,undefined);assert.match(c.status.textContent,/dostupný ženský český hlas/);
c.synth.voices=[male,remote,female];c.synth.events.voiceschanged();
c.button.events.click();assert.equal(c.utterance.text,'Ahoj, Mino!');assert.equal(c.utterance.voice,female);assert.equal(c.utterance.lang,'cs-CZ');assert.equal(c.utterance.pitch,1.15);
c.button.events.click();assert.equal(c.cancelled,true);assert.equal(wrap.dataset.speechState,'idle');
player.dispose();assert.equal(c.synth.events.voiceschanged,undefined);
assert(fs.statSync('assets/valkyra/pozdrav-vaelith-autorka-cs.mp3').size>4000);
console.log('PASS: Czech female voice preference, portable greeting, speech state, no male/cloud fallback, and cleanup');

