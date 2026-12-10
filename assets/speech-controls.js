import {speechPhonemeGroups} from './facial-controls.js?v=6';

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

export function attachSpeech(wrap,talkInput){
 const panel=document.createElement('div');panel.className='nex-speech-controls';
 panel.innerHTML='<label>Text k vyslovení <input type="text" maxlength="280" aria-label="Text k vyslovení" value="Ahoj, jsem Vaelith. Vítej ve světě MORFIAI."></label><button type="button">Promluvit</button><span role="status" aria-live="polite"></span>';
 wrap.appendChild(panel);
 const text=panel.querySelector('input'),button=panel.querySelector('button'),status=panel.querySelector('[role="status"]');
 const supported='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
 let active=false,disposed=false,utterance,word='',started=0,previousTalk=false,token=0;
 if(!supported){button.disabled=true;status.textContent='Hlas není v tomto prohlížeči dostupný. Pohyb úst můžeš zapnout ovladačem Mluva.'}
 function finish(message=''){
  active=false;button.textContent='Promluvit';status.textContent=message;
  talkInput.checked=previousTalk;talkInput.dispatchEvent(new Event('change'));wrap.dataset.speechState='idle';
 }
 function stop(){token++;if(active){window.speechSynthesis.cancel();finish()}}
 button.addEventListener('click',()=>{
  if(active){stop();return}
  if(talkInput.disabled||!text.value.trim())return;
  previousTalk=talkInput.checked;talkInput.checked=true;talkInput.dispatchEvent(new Event('change'));
  utterance=new SpeechSynthesisUtterance(text.value.trim());utterance.lang='cs-CZ';utterance.rate=.92;
  const voice=window.speechSynthesis.getVoices().find(v=>/^cs(-|_)/i.test(v.lang));if(voice)utterance.voice=voice;
  const current=++token;active=true;word=utterance.text;started=performance.now()/1000;
  button.textContent='Zastavit';status.textContent=(voice?'Český hlas':'Hlas prohlížeče')+' · přibližná artikulace podle textu';wrap.dataset.speechState='speaking';
  utterance.onstart=()=>{if(current===token)started=performance.now()/1000};
  utterance.onboundary=e=>{if(current!==token||e.name!=='word')return;word=utterance.text.slice(e.charIndex).split(/\s/)[0];started=performance.now()/1000};
  utterance.onend=()=>{if(current===token&&!disposed)finish()};
  utterance.onerror=e=>{if(current===token&&!disposed)finish(e.error==='not-allowed'?'Prohlížeč nepovolil přehrát hlas. Zkus tlačítko znovu.':'Hlas se nepodařilo přehrát. Zkus jiný prohlížeč nebo nainstalovaný český hlas.')};
  window.speechSynthesis.speak(utterance);
 });
 return {sample:()=>active?textSpeechFrame(word,performance.now()/1000-started):null,dispose(){disposed=true;stop();panel.remove()}};
}
