import {attachDownloads} from './animation-downloads.js?v=4';
import {bindFace} from './facial-controls.js?v=9';
import {attachValkyraFx,VAELITH_FX_CLIP_ORDER} from './valkyra-fx.js?v=6';
import {characters as catalog,labels as baseLabels} from './character-data.js?v=16';
import {attachCharacterCamera} from './character-camera.js?v=3';
import {installVaelithHands} from './vaelith-hands.js?v=1';
import {vaelithClipList,vaelithExtraLabels,vaelithExpressionFrame,vaelithShapeKey} from './vaelith-performance.js?v=1';
const VAELITH_HIGHLIGHT='Mon_BlackDragon31_Btl_Skl05_2';
const galleryClips=names=>vaelithClipList(names,[VAELITH_HIGHLIGHT,...VAELITH_FX_CLIP_ORDER]);
const characters=catalog.map(c=>c.id==='valkyra'?{...c,src:c.src.split("?")[0]+"?v=hip-fix-1",clips:galleryClips(c.clips),previewOnly:true}:c);
const labels={...baseLabels,...vaelithExtraLabels,T10_07_SKL_BD_2:'Levitace s runami',[VAELITH_HIGHLIGHT]:'Dovednost 5',Mon_BlackDragon31_Btl_Skl04_2:'Runový let a dopad'};
let viewerRuntime;
function runtime(){
 if(!viewerRuntime)viewerRuntime=import('/assets/vendor/model-viewer-3.5.0.min.js?face=1').catch(error=>{viewerRuntime=null;throw error});
 return viewerRuntime;
}
function buildDragonViewer(){
 const section=document.getElementById('funkce'),grid=document.querySelector('#funkce div[data-orb="cards"]');
 if(!section||!grid||document.getElementById('nex-glb-viewer'))return;
 const wrap=document.createElement('div');wrap.id='nex-glb-viewer';wrap.tabIndex=0;wrap.setAttribute('aria-label','Ukázka postav a animací');
 wrap.innerHTML='<div class="nex-character-picker"><label>Postava <select aria-label="Postava v náhledu"></select></label></div><p data-vaelith-credit class="text-sm text-muted-foreground" style="text-align:center;margin:0 12px 10px" hidden>Vaelith vznikla podle vzhledu autorky MORFIAI.</p><div class="nex-model-slot"></div><span class="nex-glb-hint">← → animace · model otočíš tažením</span><div class="nex-glb-loading font-mono text-xs text-neon-cyan"><span role="status" aria-live="polite">Načítám postavu…</span> <button type="button" hidden>Zkusit znovu</button></div><div class="nex-face-controls"><label><input type="checkbox" aria-label="Mrkání"> <span data-blink-label>Mrkání</span></label><label data-silent-lips hidden style="display:none"><input type="checkbox" aria-label="Pohyb rtů bez zvuku" title="Jen animace rtů, nepřehrává zvuk."> Mluva bez zvuku</label><label>Emoce <select aria-label="Emoce"><option value="auto" hidden>Dle animace</option><option value="none">Bez výrazu</option><option value="joy">Radost</option><option value="sad">Smutek</option><option value="angry">Hněv</option><option value="cry">Pláč</option><option value="surprise">Překvapení</option></select></label></div><div class="nex-animation-controls"><button type="button" aria-label="Předchozí animace">←</button><label>Animace <select aria-label="Animace postavy"></select></label><button type="button" aria-label="Další animace">→</button><button type="button" aria-label="Pozastavit animaci">Ⅱ</button><span class="nex-animation-count" aria-live="polite"></span></div>';
 section.insertBefore(wrap,grid);
 const picker=wrap.querySelector('[aria-label="Postava v náhledu"]'),select=wrap.querySelector('[aria-label="Animace postavy"]'),controls=wrap.querySelector('.nex-animation-controls'),buttons=controls.querySelectorAll('button'),counter=wrap.querySelector('.nex-animation-count'),slot=wrap.querySelector('.nex-model-slot'),status=wrap.querySelector('[role="status"]'),retry=wrap.querySelector('.nex-glb-loading button');
 const blinkInput=wrap.querySelector('[aria-label="Mrkání"]'),talkInput=wrap.querySelector('[aria-label="Pohyb rtů bez zvuku"]'),silentLips=wrap.querySelector('[data-silent-lips]'),vaelithCredit=wrap.querySelector('[data-vaelith-credit]'),emotionInput=wrap.querySelector('[aria-label="Emoce"]');let disposeFace=()=>{};let disposeFx=()=>{};let disposeCamera=()=>{};let disposeHands=()=>{};
 let model,character=characters[0],clips=[],index=0,generation=0,baseTarget;
 const downloads=attachDownloads(wrap,characters,()=>character,()=>clips[index],name=>{const i=clips.indexOf(name);if(i>=0)choose(i)});downloads.setLabels(labels);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o}
 picker.replaceChildren(...characters.map(c=>option(c.id,c.label)));
 function pauseLabel(paused){buttons[2].textContent=paused?'▶':'Ⅱ';buttons[2].setAttribute('aria-label',paused?'Přehrát animaci':'Pozastavit animaci')}
 function enabled(value){select.disabled=!value;buttons.forEach(b=>b.disabled=!value)}
 function choose(next,play=true){if(!clips.length)return;index=(next+clips.length)%clips.length;model.animationName=clips[index];if(baseTarget&&/^mino-\d+$/.test(character.id)){const lift=({fly:.65,takeoff:.325,land:.325,dive:.125,wing_dodge:.125})[clips[index]]||0;model.setAttribute('camera-target',`${baseTarget.x}m ${baseTarget.y+lift}m ${baseTarget.z}m`)}select.value=String(index);counter.textContent=`${index+1} / ${clips.length}`;wrap.dataset.animationName=clips[index];if(play)model.play();else model.pause();pauseLabel(!play);downloads.update()}
 async function loadCharacter(c){
  disposeCamera();if(model)model.pause();disposeHands();disposeHands=()=>{};disposeFace();disposeFx();blinkInput.disabled=true;talkInput.checked=false;talkInput.disabled=true;silentLips.hidden=c.id!=='valkyra';vaelithCredit.hidden=c.id!=='valkyra';silentLips.style.display=c.id==='valkyra'?'':'none';wrap.querySelector('[data-blink-label]').textContent=c.id==='robot-b'?'Mrkání šesti očí':'Mrkání';character=c;const current=++generation;clips=[];enabled(false);counter.textContent='';select.replaceChildren();wrap.dataset.loadState='loading';wrap.dataset.character=c.id;wrap.dataset.animationState='loading';delete wrap.dataset.animationName;downloads.update();wrap.classList.remove('nex-glb-loaded');status.textContent=`Načítám: ${c.label}…`;retry.hidden=true;
  slot.replaceChildren();
  try{
   const viewerAPI=await runtime();if(current!==generation)return;
   model=document.createElement('model-viewer');const active=model;
   model.className='nex-glb-model';model.setAttribute('alt',c.label+' – ukázka animací');model.setAttribute('camera-controls','');model.setAttribute('camera-orbit',c.id==='valkyra'?'0deg 80deg 125%':c.orbit||((c.id==='holographic'||c.id==='amethyst'||c.id==='rose'||c.id==='robot-b')?'180deg 75deg auto':'0deg 75deg auto'));model.setAttribute('loading','eager');model.setAttribute('reveal','auto');model.setAttribute('interaction-prompt','none');model.setAttribute('touch-action','pan-y');model.setAttribute('shadow-intensity','0.5');model.setAttribute('exposure','1.15');
   model.addEventListener('load',()=>{if(current!==generation)return;baseTarget=active.getCameraTarget?.();const isVaelith=c.id==='valkyra',preferred=isVaelith?VAELITH_HIGHLIGHT:null;clips=isVaelith?galleryClips(active.availableAnimations):[...active.availableAnimations];select.replaceChildren(...clips.map((name,i)=>option(String(i),labels[name]||'Animace '+(i+1))));enabled(clips.length>0);wrap.dataset.loadState='loaded';wrap.classList.add('nex-glb-loaded');status.textContent=c.label+' je načtený.';retry.hidden=true;const facialScene=viewerAPI.getFacialScene(active);if(isVaelith){try{disposeHands=installVaelithHands(facialScene)}catch(error){console.warn('Vaelith hand correction unavailable:',error)}}blinkInput.checked=c.id==='valkyra'&&!reduced;talkInput.checked=false;if(isVaelith)emotionInput.value='auto';let expressionTime=-1,expressionClip,expressionWeights={};const animationFace=isVaelith?{shapeKey:vaelithShapeKey,sample:()=>{const t=active.currentTime,name=clips[index];if(t!==expressionTime||name!==expressionClip){expressionTime=t;expressionClip=name;expressionWeights=vaelithExpressionFrame(name,t,active.duration)}return expressionWeights}}:null;disposeFace=bindFace(facialScene,c.id,blinkInput,talkInput,wrap,emotionInput,c.angerEyes,undefined,animationFace);if(c.id==='valkyra')disposeCamera=attachCharacterCamera({wrap,model:active,scene:facialScene});if(c.fx==='valkyra')disposeFx=attachValkyraFx({wrap,api:viewerAPI,model:active});choose(Math.max(0,preferred?clips.indexOf(preferred):clips.findIndex(n=>/^(idle|idle_loop|Original_idle_loop)$/i.test(n))),!reduced)});
   model.addEventListener('error',()=>{if(current===generation)error()});
   model.addEventListener('play',()=>{if(current===generation)wrap.dataset.animationState='playing'});model.addEventListener('pause',()=>{if(current===generation)wrap.dataset.animationState='paused'});
   model.addEventListener('loop',()=>{if(current===generation)wrap.dataset.animationLoops=String(Number(wrap.dataset.animationLoops||0)+1)});
   model.setAttribute('src',c.src);slot.appendChild(model);wrap.classList.add('nex-glb-live');
  }catch(failure){if(current===generation)error()}
 }
 function error(){wrap.dataset.loadState='error';status.textContent='Postavu se nepodařilo načíst. Zkus ji načíst znovu.';retry.hidden=false;enabled(false)}
 picker.addEventListener('change',()=>loadCharacter(characters.find(c=>c.id===picker.value)||characters[0]));
 buttons[0].addEventListener('click',()=>choose(index-1));buttons[1].addEventListener('click',()=>choose(index+1));select.addEventListener('change',()=>choose(Number(select.value)));
 buttons[2].addEventListener('click',()=>{if(!model||!clips.length)return;if(model.paused){model.play();pauseLabel(false)}else{model.pause();pauseLabel(true)}});
 wrap.addEventListener('keydown',event=>{if(event.target.closest('select,input,textarea'))return;if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();choose(index+(event.key==='ArrowRight'?1:-1))}},true);
 retry.addEventListener('click',()=>loadCharacter(character));
 loadCharacter(character);
}
const observer=new MutationObserver(buildDragonViewer);
function start(){observer.observe(document.body,{childList:true,subtree:true});buildDragonViewer()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
