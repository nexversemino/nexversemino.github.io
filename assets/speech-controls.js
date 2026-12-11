import {speechPhonemeGroups} from './facial-controls.js?v=7';

const jaw={A:.8,E:.48,I:.26,O:.65,U:.32,MBP:.015,FV:.1,L:.4,TDN:.23,SZ:.15,SH:.22,KG:.34,R:.25,REST:0};

// Word boundaries come from the browser's voice; within a word the mouth families
// are estimated from Czech spelling. This is approximate articulation, not audio analysis.
export function textSpeechFrame(text,elapsed){
 const units=[];
 for(const ch of text.toLocaleUpperCase('cs').match(/CH|./gu)||[]){
  const groups=speechPhonemeGroups[ch]||['REST'];
  for(const group of groups)units.push({group,duration:group==='REST'?.10:/[ÁÉÍÓÚŮÝ]/.test(ch)?.15:.075});
 }
 let time=Math.max(0,elapsed),previous='REST';
 for(const unit of units){
  if(time<unit.duration){const x=Math.min(1,time/.045),blend=x*x*(3-2*x),weights={};if(previous!=='REST')weights[previous]=(1-blend)*.88;if(unit.group!=='REST')weights[unit.group]=(weights[unit.group]||0)+blend*.88;return {group:unit.group,weights,jaw:(jaw[previous]*(1-blend)+jaw[unit.group]*blend)*.88}}
  time-=unit.duration;previous=unit.group;
 }
 return {group:'REST',weights:{},jaw:0};
}

const GREETING='Ahoj. Jmenuju se Vaelith.';
const GREETING_AUDIO='/assets/valkyra/pozdrav-vaelith-autorka-cs.mp3?v=1';


const PRESETS=[
 {id:'pozdrav',label:'Pozdrav · hlas autorky',text:GREETING,audio:GREETING_AUDIO,author:true},
 {id:'zvedava',label:'Zvědavá',text:'Počkej. Vidíš to světlo mezi stromy?',audio:'/assets/valkyra/replika-zvedava-cs.mp3'},
 {id:'pobavena',label:'Pobavená',text:'A ne, ta husa rozhodně nebyla součástí plánu.',audio:'/assets/valkyra/replika-pobavena-cs.mp3'},
 {id:'rozhodna',label:'Rozhodná',text:'Zůstaň chvíli tady. Půjdu první.',audio:'/assets/valkyra/replika-rozhodna-cs.mp3'},
 {id:'radostna',label:'Radostná',text:'Mám to! Vážně, podívej se.',audio:'/assets/valkyra/replika-radostna-cs.mp3'}
];
const presetById=new Map(PRESETS.map(p=>[p.id,p]));
const presetOptions=
 '<option value="pozdrav">'+PRESETS[0].label+'</option>'+
 '<optgroup label="Syntetický český hlas">'+PRESETS.slice(1).map(p=>'<option value="'+p.id+'">'+p.label+'</option>').join('')+'</optgroup>'+
 '<option value="custom">Vlastní text</option>';

export function pickFemaleCzechVoice(voices){
 const czech=voices.filter(v=>/^cs(?:[-_]|$)/i.test(v.lang||'')&&v.localService===true);
 // Web Speech has no standardized gender field. Use only a known Czech voice
 // identity or explicit metadata, never infer it from pitch or a default voice.
 return czech.find(v=>/\bVlasta(?:Neural)?\b/i.test(v.name||''))||
        czech.find(v=>/\bZuzana\b/i.test(v.name||''))||
        czech.find(v=>v.gender?.toLowerCase()==='female')||null;
}

export function attachSpeech(wrap,talkInput){
 const panel=document.createElement('div');panel.className='nex-speech-controls';
 panel.innerHTML='<label>Replika <select aria-label="Replika Vaelith">'+presetOptions+'</select></label><label>Text k vyslovení <input type="text" maxlength="280" aria-label="Text k vyslovení" value="'+GREETING+'"></label><button type="button">Promluvit</button><span role="status" aria-live="polite"></span>';
 wrap.appendChild(panel);
 const presetInput=panel.querySelector('select'),text=panel.querySelector('input'),button=panel.querySelector('button'),status=panel.querySelector('[role="status"]');
 const synth=window.speechSynthesis;
 const supported=synth&&typeof window.SpeechSynthesisUtterance==='function';
 let active=false,disposed=false,utterance,audio,word='',started=0,previousTalk=false,token=0;
 const chooseVoice=()=>supported?pickFemaleCzechVoice(synth.getVoices()):null;
 const selectedPreset=()=>{
  const preset=presetById.get(presetInput.value);
  return preset?.text===text.value.trim()?preset:null;
 };
 const presetCredit=p=>p.author?'Pozdrav hlasem autorky':'Replika · syntetický český hlas';
 const syncVoiceHint=()=>{
  if(active||disposed)return;
  const preset=selectedPreset();
  status.textContent=preset?presetCredit(preset):chooseVoice()?'Vlastní text čte ženský český hlas zařízení.':
   'Pro vlastní text je potřeba ženský český hlas v zařízení. Hotové repliky fungují dál.';
 };
 const choosePreset=()=>{
  if(active)stop();
  text.value=presetById.get(presetInput.value)?.text||'';
  syncVoiceHint();
 };
 const editText=()=>{
  if(!selectedPreset())presetInput.value='custom';
  syncVoiceHint();
 };
 presetInput.addEventListener('change',choosePreset);
 text.addEventListener('input',editText);
 synth?.addEventListener?.('voiceschanged',syncVoiceHint);
 syncVoiceHint();
 function begin(value){
  const current=++token;
  previousTalk=talkInput.checked;talkInput.checked=true;talkInput.dispatchEvent(new Event('change'));
  active=true;word=value;started=performance.now()/1000;button.textContent='Zastavit';wrap.dataset.speechState='speaking';
  return current;
 }
 function finish(message=''){
  active=false;utterance=null;
  if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio=null}
  button.textContent='Promluvit';
  talkInput.checked=previousTalk;talkInput.dispatchEvent(new Event('change'));wrap.dataset.speechState='idle';
  if(message)status.textContent=message;
  else syncVoiceHint();
 }
 function stop(){
  token++;
  if(!active)return;
  if(utterance){utterance.onend=null;utterance.onerror=null;synth?.cancel()}
  finish();
 }
 button.addEventListener('click',()=>{
  if(active){stop();return}
  const value=text.value.trim();
  if(talkInput.disabled||!value)return;
  const voice=chooseVoice();
  const preset=selectedPreset();
  if(!voice&&!preset){
   status.textContent='Vlastní text tu nemá dostupný ženský český hlas. Hotové repliky fungují dál.';
   return;
  }
  const current=begin(value),valid=()=>current===token&&!disposed;
  if(preset){
   audio=new Audio(preset.audio);
   audio.onended=()=>{if(valid())finish()};
   audio.onerror=()=>{if(valid())finish('Repliku se nepodařilo načíst. Zkus to znovu.')};
   status.textContent=presetCredit(preset);
   audio.play().catch(()=>{if(valid())finish('Prohlížeč nepovolil přehrát repliku. Zkus kliknout znovu.')});
   return;
  }
  utterance=new window.SpeechSynthesisUtterance(value);
  utterance.lang='cs-CZ';utterance.rate=.92;utterance.pitch=1.15;utterance.voice=voice;
  status.textContent='Dočasný ženský český hlas · přibližná artikulace';
  utterance.onstart=()=>{if(valid())started=performance.now()/1000};
  utterance.onboundary=e=>{if(!valid()||e.name!=='word')return;word=value.slice(e.charIndex).split(/\s/)[0];started=performance.now()/1000};
  utterance.onend=()=>{if(valid())finish()};
  utterance.onerror=()=>{if(valid())finish('Hlas se nepodařilo přehrát. Zkus ženský český hlas v nastavení zařízení.')};
  try{synth.speak(utterance)}catch{finish('Hlas se nepodařilo přehrát.')}
 });
 return {sample:()=>active?textSpeechFrame(word,audio?audio.currentTime:performance.now()/1000-started):null,dispose(){
  disposed=true;stop();text.removeEventListener('input',editText);presetInput.removeEventListener('change',choosePreset);
  synth?.removeEventListener?.('voiceschanged',syncVoiceHint);panel.remove();
 }};
}
