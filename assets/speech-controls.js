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
const GREETING_AUDIO='/assets/valkyra/pozdrav-vaelith-cs-kasandra-mlada.mp3';


const PRESETS=[
 {id:'pozdrav',label:'Pozdrav · syntetický hlas',text:GREETING,audio:GREETING_AUDIO},
 {id:'zvedava',label:'Zvědavá',text:'Počkej. Vidíš to světlo mezi stromy?',audio:'/assets/valkyra/replika-zvedava-cs-kasandra-mlada.mp3'},
 {id:'pobavena',label:'Pobavená',text:'A ne, ta husa rozhodně nebyla součástí plánu.',audio:'/assets/valkyra/replika-pobavena-cs-kasandra-mlada.mp3'},
 {id:'rozhodna',label:'Rozhodná',text:'Zůstaň chvíli tady. Půjdu první.',audio:'/assets/valkyra/replika-rozhodna-cs-kasandra-mlada.mp3'},
 {id:'radostna',label:'Radostná',text:'Mám to! Vážně, podívej se.',audio:'/assets/valkyra/replika-radostna-cs-kasandra-mlada.mp3'}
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
 panel.innerHTML='<label>Replika <select aria-label="Replika Vaelith">'+presetOptions+'</select></label><label data-voice-picker hidden>Český hlas pro vlastní text <select aria-label="Český hlas pro vlastní text"></select></label><label>Text k vyslovení <input type="text" maxlength="280" aria-label="Text k vyslovení" value="'+GREETING+'"></label><button type="button">Promluvit</button><span role="status" aria-live="polite"></span><small class="nex-speech-credit">Syntetický český hlas: <a href="https://huggingface.co/ondrazarici/Cassandra-Kasandra-piper-cz">Kasandra · Ondřej Šimek</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), s upravenou výškou a tempem.</small>';
 wrap.appendChild(panel);
 const presetInput=panel.querySelector('select'),text=panel.querySelector('input'),button=panel.querySelector('button'),status=panel.querySelector('[role="status"]');
 const voiceWrap=panel.querySelector('[data-voice-picker]'),voiceInput=voiceWrap?.querySelector('select');
 const synth=window.speechSynthesis;
 const supported=synth&&typeof window.SpeechSynthesisUtterance==='function';
 let active=false,disposed=false,utterance,audio,word='',started=0,previousTalk=false,token=0;
 let voiceChoices=[];
 const czechVoices=()=>supported?synth.getVoices().filter(v=>/^cs(?:[-_]|$)/i.test(v.lang||'')):[];
 const chooseVoice=()=>{
  const selected=voiceChoices[Number(voiceInput?.value)];
  return voiceInput?.value&&selected?selected:pickFemaleCzechVoice(voiceChoices)||voiceChoices.find(v=>v.localService===true)||null;
 };
 const refreshVoices=()=>{
  const prev=voiceInput?.value?voiceChoices[Number(voiceInput.value)]:null;
  voiceChoices=czechVoices();
  if(!voiceInput)return;
  voiceInput.replaceChildren();
  const add=(id,label)=>{const o=document.createElement('option');o.value=id;o.textContent=label;voiceInput.appendChild(o);};
  add('', 'Automaticky: nejlepší místní hlas');
  voiceChoices.forEach((v,i)=>add(String(i),(v.name||'Čeština')+(v.localService===true?' · místní':' · online')));
  const found=prev?voiceChoices.findIndex(v=>v.voiceURI===prev.voiceURI&&v.name===prev.name&&v.localService===prev.localService):-1;
  voiceInput.value=found<0?'':String(found);
 };
 const selectedPreset=()=>{
  const preset=presetById.get(presetInput.value);
  return preset?.text===text.value.trim()?preset:null;
 };
 const presetCredit=()=>'Replika · syntetický český hlas';
 const syncVoiceHint=()=>{
  if(active||disposed)return;
  const preset=selectedPreset();
  const voice=chooseVoice();
  if(voiceWrap)voiceWrap.hidden=!!preset||voiceChoices.length===0;
  status.textContent=preset?presetCredit(preset):voice?(voice.localService===true?'Vlastní text čte místní český hlas.':'Online hlas: text zpracuje poskytovatel hlasu ve tvém zařízení.'):
   voiceChoices.length?'Vyber online český hlas. Text pak zpracuje jeho poskytovatel.':
   'Zařízení nenabízí český hlas. Přidej si češtinu v nastavení mluveného projevu, nebo zkus hotové repliky.';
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
 const onVoices=()=>{refreshVoices();syncVoiceHint();};
 voiceInput?.addEventListener('change',syncVoiceHint);
 synth?.addEventListener?.('voiceschanged',onVoices);
 onVoices();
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
   syncVoiceHint();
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
  utterance.lang='cs-CZ';utterance.rate=1.00;utterance.pitch=1.23;utterance.voice=voice;
  status.textContent=voice.localService===true?'Český hlas zařízení':'Online český hlas';
  utterance.onstart=()=>{if(valid())started=performance.now()/1000};
  utterance.onboundary=e=>{if(!valid()||e.name!=='word')return;word=value.slice(e.charIndex).split(/\s/)[0];started=performance.now()/1000};
  utterance.onend=()=>{if(valid())finish()};
  utterance.onerror=()=>{if(valid())finish('Hlas se nepodařilo přehrát. Zkus jiný český hlas nebo hotovou repliku.')};
  try{synth.speak(utterance)}catch{finish('Hlas se nepodařilo přehrát.')}
 });
 return {sample:()=>active?textSpeechFrame(word,audio?audio.currentTime:performance.now()/1000-started):null,dispose(){
  disposed=true;stop();text.removeEventListener('input',editText);presetInput.removeEventListener('change',choosePreset);
  voiceInput?.removeEventListener('change',syncVoiceHint);synth?.removeEventListener?.('voiceschanged',onVoices);panel.remove();
 }};
}
