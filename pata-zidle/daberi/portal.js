'use strict';
(() => {
const $=id=>document.getElementById(id), locked=$('locked'), unlocked=$('unlocked'), pass=$('password'), status=$('status'), unlock=$('unlock');
let payload=null, idle=null, generation=0, urls=[];const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function message(text,error=false){status.textContent=text;status.classList.toggle('error',error)}
function clearPayload(){for(const v of $('downloads').querySelectorAll('video')){v.pause();v.removeAttribute('src');v.load()}payload=null;for(const id of ['updates','casting','downloads','pages'])$(id).replaceChildren();$('version').textContent='';$('story').open=false;for(const url of urls)URL.revokeObjectURL(url);urls=[];clearTimeout(idle)}
function lock(focus=true){generation++;clearPayload();pass.type='password';pass.value='';$('show-password').textContent='Zobrazit';$('show-password').setAttribute('aria-pressed','false');unlocked.hidden=true;locked.hidden=false;unlock.disabled=false;message('');if(focus)pass.focus()}
function refreshIdle(){if(!payload)return;clearTimeout(idle);idle=setTimeout(()=>lock(false),30*60*1000)}
for(const type of ['pointerdown','keydown','touchstart'])document.addEventListener(type,refreshIdle,{passive:true});
function addDownload(f){if(f.mime==='video/mp4'){const card=el('article','update');card.style.width='100%';card.append(el('h4','',f.label));const video=el('video','preview-video');video.controls=true;video.playsInline=true;video.preload='metadata';video.style.display='block';video.style.width='100%';video.style.maxWidth='540px';video.style.height='auto';video.style.borderRadius='8px';const url=URL.createObjectURL(new Blob([bytes(f.content)],{type:'video/mp4'}));urls.push(url);video.src=url;card.append(video);$('downloads').append(card);return;}const b=el('button','',f.label+'  ↓');b.type='button';b.addEventListener('click',()=>{if(!payload)return;const url=URL.createObjectURL(new Blob([bytes(f.content)],{type:f.mime}));urls.push(url);const a=el('a');a.href=url;a.download=f.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>{URL.revokeObjectURL(url);urls=urls.filter(x=>x!==url)},60000)});$('downloads').append(b)}
async function loadExtraUpdates(material,data,id){
 try{
   const response=await fetch('./updates-extra.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('network');
   const v=await response.json();
   if(v.v!==1||v.kdf!=='PBKDF2-SHA256'||v.cipher!=='AES-256-GCM'||!Number.isInteger(v.iterations)||v.iterations<600000||v.iterations>2000000)throw Error('format');
   const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(v.salt),iterations:v.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
   const extraPlain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv),additionalData:new TextEncoder().encode('MORFIAI-PATA-ZIDLE-DABERI-UPDATES-v1'),tagLength:128},k,bytes(v.data));
   try{
    if(id!==generation)return false;
    const extra=JSON.parse(new TextDecoder().decode(extraPlain));
    if(extra.version!==1||typeof extra.updated!=='string'||!Array.isArray(extra.updates)||extra.updates.some(u=>typeof u.title!=='string'||typeof u.date!=='string'||typeof u.text!=='string'))throw Error('format');
    const seen=new Set(data.updates.map(u=>u.title));
    data.updates=extra.updates.filter(u=>!seen.has(u.title)).concat(data.updates);
    data.updated=extra.updated;
    return true;
   }finally{new Uint8Array(extraPlain).fill(0)}
 }catch(e){return false}
}
function populate(data){if(data.version!==1||!Array.isArray(data.updates)||!Array.isArray(data.casting)||!Array.isArray(data.pages)||!Array.isArray(data.files))throw Error('invalid content');payload=data;$('version').textContent='Poslední aktualizace: '+data.updated;for(const u of data.updates){const n=el('article','update');n.append(el('span','date',u.date),el('h4','',u.title),el('p','',u.text));$('updates').append(n)}for(const r of data.casting){const n=el('div','cast-row');n.append(el('span','',r.role),el('span','cast-state',r.status));$('casting').append(n)}for(const f of data.files)addDownload(f);data.pages.forEach((p,i)=>{const n=el('article','doc-page');n.append(el('h4','','Strana '+(i+1)),el('p','',p));$('pages').append(n)});locked.hidden=true;unlocked.hidden=false;refreshIdle();$('lock').focus()}
$('show-password').addEventListener('click',()=>{const show=pass.type==='password';pass.type=show?'text':'password';$('show-password').textContent=show?'Skrýt':'Zobrazit';$('show-password').setAttribute('aria-pressed',String(show))});$('lock').addEventListener('click',()=>lock());
$('unlock-form').addEventListener('submit',async e=>{e.preventDefault();if(!pass.value)return;let secret=pass.value;pass.value='';unlock.disabled=true;const id=++generation;message('Ověřuji heslo…');try{if(!window.isSecureContext||!crypto.subtle)throw new Error('insecure');const response=await fetch('./vault.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw new Error('network');const v=await response.json();if(v.v!==1||v.kdf!=='PBKDF2-SHA256'||v.cipher!=='AES-256-GCM'||!Number.isInteger(v.iterations)||v.iterations<600000||v.iterations>2000000)throw new Error('format');const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveKey']);secret='';const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(v.salt),iterations:v.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv),additionalData:new TextEncoder().encode('MORFIAI-PATA-ZIDLE-DABERI-v1'),tagLength:128},key,bytes(v.data));if(id!==generation)return;const data=JSON.parse(new TextDecoder().decode(plain));new Uint8Array(plain).fill(0);const updatesReady=await loadExtraUpdates(material,data,id);if(id!==generation)return;populate(data);if(!updatesReady)$('version').textContent+=' · Nové aktualizace se nepodařilo načíst.';message('')}catch(err){if(id!==generation)return;clearPayload();message(err.message==='insecure'?'Otevřete tuto stránku přes HTTPS v aktuálním prohlížeči.':err.message==='network'?'Materiály se nepodařilo načíst. Zkuste to znovu.':'Heslo nesouhlasí nebo se materiál nepodařilo odemknout.',true);pass.focus()}finally{secret='';if(id===generation)unlock.disabled=false}});
window.addEventListener('pagehide',()=>lock(false));window.addEventListener('pageshow',e=>{if(e.persisted)lock(false)});
})();
