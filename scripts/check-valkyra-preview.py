"""Developer browser check for the homepage's real skinned character preview."""
import json, sys, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(sys.argv[1] if len(sys.argv)>1 else 'docs/valkyra-qa')
out.mkdir(parents=True,exist_ok=True)
base_url=sys.argv[2] if len(sys.argv)>2 else 'http://127.0.0.1:4189/'
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',4189),QuietHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(channel='msedge',headless=True,args=['--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1440,'height':1100},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base_url,wait_until='domcontentloaded',timeout=20000)
    page.locator('#nex-glb-viewer[data-load-state="loaded"]').wait_for(timeout=120000)
    assert page.locator('#nex-glb-viewer').get_attribute('data-animation-name')=='Mon_BlackDragon31_Btl_Skl04_2'
    assert page.locator('[aria-label="Animace postavy"] option').first.inner_text()=='Dovednost 4'
    assert page.locator('[aria-label="Mrkání"]').is_checked()
    assert page.locator('[aria-label="Postava v náhledu"]').input_value()=='valkyra'
    assert page.locator('[aria-label="Postava v náhledu"] option:checked').inner_text()=='Vaelith'
    page.locator('#nex-glb-viewer').scroll_into_view_if_needed()
    page.evaluate("""async()=>{
      const m=document.querySelector('model-viewer');
      window.qaApi=await import('/assets/vendor/model-viewer-3.5.0.min.js?face=1');
      window.qaScene=qaApi.getFacialScene(m);
      m.pause();m.animationName='Mon_BlackDragon31_Btl_Skl04_2';m.currentTime=1; m.pause();
    }""")
    page.wait_for_timeout(1200)
    info=page.evaluate("""()=>{
      const m=document.querySelector('model-viewer'), s=qaScene, meshes=[],bones=[];
      s.model.updateMatrixWorld(true);
      s.model.traverse(o=>{
        if(o.isBone&&['Root','Pelvis','head'].includes(o.name))bones.push({name:o.name,world:o.getWorldPosition(o.position.clone()).toArray()});
        if(!o.isMesh)return;
        const pos=o.geometry.attributes.position, v=o.position.clone(), lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
        for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/6000))){o.getVertexPosition(i,v);o.localToWorld(v);const a=v.toArray();a.forEach((x,j)=>{lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x)})}
        meshes.push({name:o.name,count:pos.count,min:lo,max:hi,targets:o.morphTargetDictionary,weights:o.morphTargetInfluences});
      });
      const hierarchy=[];for(let o=s.model;o;o=o.parent)hierarchy.push({name:o.name,type:o.type,pos:o.position.toArray(),scale:o.scale.toArray()});
      return {hierarchy,data:{...document.querySelector('#nex-glb-viewer').dataset},camera:{target:m.getCameraTarget().toString(),orbit:m.getCameraOrbit().toString(),fov:m.getFieldOfView()},meshes,bones};
    }""")
    page.locator('#nex-glb-viewer').screenshot(path=str(out/'preview.png'))
    samples=[]
    for fraction in [0,.15,.3,.45,.6,.75,.9,.99]:
        page.evaluate('f=>{const m=document.querySelector("model-viewer");m.currentTime=m.duration*f;qaScene.queueRender()}',fraction)
        page.wait_for_timeout(450)
        sample=page.evaluate("""()=>{
          const s=qaScene,lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
          s.model.updateMatrixWorld(true);
          s.model.traverse(o=>{if(!o.isSkinnedMesh)return;const pos=o.geometry.attributes.position,v=o.position.clone();
            for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/2500))){o.getVertexPosition(i,v);o.localToWorld(v);v.project(s.camera);lo[0]=Math.min(lo[0],v.x);lo[1]=Math.min(lo[1],v.y);hi[0]=Math.max(hi[0],v.x);hi[1]=Math.max(hi[1],v.y)}
          });return {min:lo,max:hi,time:document.querySelector('model-viewer').currentTime};
        }""")
        samples.append(sample)
    assert all(max(abs(x) for x in s['min']+s['max'])<.98 for s in samples), 'body clipped during showcase clip'
    assert page.get_by_role('button',name='Detail tváře',exact=True).count()==0
    assert page.locator('#nex-glb-viewer').get_attribute('data-camera-view')=='body'
    page.evaluate("""async()=>{
      const m=document.querySelector('model-viewer'), s=qaScene;
      let p=s.model.getObjectByName('head').position.clone();
      s.model.updateWorldMatrix(true,true);
      s.model.getObjectByName('head').getWorldPosition(p);s.model.worldToLocal(p);p.y+=.16;
      // QA-only framing, independent of the public full-body model-viewer.
      m.setAttribute('camera-target',[p.x,p.y,p.z].map(n=>n+'m').join(' '));
      m.cameraOrbit='0deg 80deg 1.15m';m.jumpCameraToGoal();
    }""")
    page.locator('[aria-label="Animace postavy"]').select_option(label='Klidový postoj') if page.locator('[aria-label="Animace postavy"] option',has_text='Klidový postoj').count()==1 else page.evaluate("""()=>{const select=document.querySelector('[aria-label="Animace postavy"]');const option=[...select.options].find(o=>o.textContent==='Klidový postoj');if(option){select.value=option.value;select.dispatchEvent(new Event('change'))}else {const m=document.querySelector('model-viewer');m.animationName='__idle'}}""")
    page.evaluate("""()=>{const m=document.querySelector('model-viewer');m.pause();m.currentTime=0;document.querySelector('[aria-label="Mrkání"]').checked=false;}""")
    page.wait_for_timeout(1000)
    page.locator('.nex-model-slot').screenshot(path=str(out/'face-open.png'))
    page.evaluate("""()=>{qaScene.model.traverse(o=>{const d=o.morphTargetDictionary;if(!d)return;for(const n of ['eyeBlinkLeft','eyeBlinkRight'])if(d[n]!==undefined)o.morphTargetInfluences[d[n]]=1});qaScene.queueRender()}""")
    page.wait_for_timeout(200)
    page.locator('.nex-model-slot').screenshot(path=str(out/'face-blink.png'))
    page.evaluate("""()=>{qaScene.model.traverse(o=>{const d=o.morphTargetDictionary;if(!d)return;for(const n of ['eyeBlinkLeft','eyeBlinkRight'])if(d[n]!==undefined)o.morphTargetInfluences[d[n]]=0});qaScene.queueRender()}""")
    page.locator('[aria-label="Mluva"]').check()
    page.wait_for_timeout(100)
    page.locator('.nex-model-slot').screenshot(path=str(out/'face-talk.png'))
    voices=page.evaluate('speechSynthesis.getVoices().map(v=>({name:v.name,lang:v.lang}))')
    page.evaluate("""()=>{speechSynthesis.speak=u=>{window.qaUtterance=u;u.onstart()};speechSynthesis.cancel=()=>{};speechSynthesis.getVoices=()=>[{name:'Microsoft Vlasta',lang:'cs-CZ',localService:true}];window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};}""")
    page.locator('[aria-label="Text k vyslovení"]').fill('Ahoj. Mám ráda kouzla a nové světy.')
    page.get_by_role('button',name='Promluvit',exact=True).click()
    page.wait_for_timeout(160)
    assert page.locator('#nex-glb-viewer').get_attribute('data-speech-state')=='speaking'
    assert page.evaluate('qaUtterance.text')=='Ahoj. Mám ráda kouzla a nové světy.'
    assert page.evaluate('qaUtterance.lang')=='cs-CZ'
    page.evaluate("qaUtterance.onboundary({name:'word',charIndex:6})")
    page.wait_for_timeout(70)
    page.get_by_role('button',name='Zastavit',exact=True).click()
    assert page.locator('#nex-glb-viewer').get_attribute('data-speech-state')=='idle'
    mobile=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
    mobile.goto(base_url,wait_until='domcontentloaded')
    mobile.locator('#nex-glb-viewer[data-load-state="loaded"]').wait_for(timeout=120000)
    mobile.locator('#nex-glb-viewer').evaluate('(e)=>e.scrollIntoView({block:"start"})')
    mobile.wait_for_timeout(1000)
    mobile.evaluate("""()=>{const m=document.querySelector('model-viewer');m.pause();m.currentTime=0;}""")
    mobile.wait_for_timeout(450)
    mobile.locator('#nex-glb-viewer').screenshot(path=str(out/'mobile.png'))
    assert mobile.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'mobile horizontal overflow'
    assert not errors,errors
    (out/'report.json').write_text(json.dumps({'info':info,'cameraSamples':samples,'speechVoices':voices,'speechLifecycle':'text, Czech language, boundary, stop verified with stubbed voice','errors':errors},indent=2),encoding='utf-8')
    print(json.dumps({'data':info['data'],'cameraSamples':samples,'errors':errors},indent=2))
    browser.close()
