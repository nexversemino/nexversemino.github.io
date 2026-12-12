// An ordinary arrow as a click-through layer. No tracking or captured input.
const fine=matchMedia('(any-hover:hover) and (any-pointer:fine)');
const forced=matchMedia('(forced-colors:active)');
const html=document.documentElement;
if(document.body&&!document.querySelector('.morfiai-neon-pointer')){
 const cursor=document.createElement('span');
 cursor.className='morfiai-neon-pointer';
 cursor.setAttribute('aria-hidden','true');
 document.body.append(cursor);
 const hide=()=>html.classList.remove('morfiai-neon-active');
 const native='input, textarea, select, [contenteditable]:not([contenteditable="false"]), iframe, video[controls], model-viewer[ar-status="session-started"]';
 function point(event){
   if(!fine.matches||forced.matches||event.pointerType!=='mouse'||event.target?.closest?.(native)){
     hide();return;
   }
   cursor.style.transform=`translate3d(${event.clientX}px,${event.clientY}px,0)`;
   html.classList.add('morfiai-neon-active');
 }
 addEventListener('pointermove',point,{passive:true,capture:true});
 addEventListener('pointerover',point,{passive:true,capture:true});
 addEventListener('pointerout',e=>{if(!e.relatedTarget)hide()},{passive:true});
 addEventListener('blur',hide);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});
 fine.addEventListener('change',hide);forced.addEventListener('change',hide);
}

