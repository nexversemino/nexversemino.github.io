import test from 'node:test';
import assert from 'node:assert/strict';
import {livePicture, paintPicture} from '../assets/laya-picture-feed.js';

const epoch = 1797000000000000000n;
const frame = (ms, jpeg='/9j/AAAA') => ({id:String(epoch + BigInt(ms)*1000000n),jpeg});
const payload = (...frames) => ({game_picture_frames:frames});
const flush = async () => { for (let i=0;i<8;i++) await Promise.resolve(); };
function rig(override = {}) {
  let now=1000, sequence=0;
  const timers=new Map(), rendered=[], availability=[];
  const player=livePicture({
    paint:image=>rendered.push({image,at:now}), availability:s=>availability.push(s),
    decode:jpeg=>Promise.resolve(jpeg), clock:()=>now,
    schedule:(fn,delay)=>{ const id=++sequence; timers.set(id,[now+delay,fn]); return id; },
    cancel:id=>timers.delete(id), ...override
  });
  async function advance(to) {
    await flush();
    for (;;) {
      const row=[...timers].filter(([, [at]])=>at<=to).sort((a,b)=>a[1][0]-b[1][0])[0];
      if (!row) break;
      const [id,[at,fn]]=row;
      timers.delete(id); now=at; fn(); await flush();
    }
    now=to; await flush();
  }
  return {player, rendered, availability, advance};
}

test('out-of-order asynchronous decoding presents chronological frames, no blank between polls', async()=>{
  const rigged=rig({decode:jpeg=>jpeg.endsWith('BBBB') ? new Promise(resolve=>{ delayed=resolve; }) : Promise.resolve(jpeg)});
  let delayed;
  const {player,rendered,availability,advance}=rigged;
  const a=frame(0,'/9j/BBBB'), b=frame(165,'/9j/CCCC'), c=frame(330,'/9j/DDDD');
  player.update(payload(c,a,b));
  await advance(1000);
  assert.deepEqual(rendered,[]);
  delayed(a.jpeg);
  await advance(1300);
  assert.deepEqual(rendered.map(f=>f.image),[a.jpeg,b.jpeg,c.jpeg]);
  assert.ok(rendered[1].at-rendered[0].at>=100);
  assert.ok(rendered[2].at-rendered[1].at>=100);
  assert.deepEqual(availability,[true]);
  player.update(payload(a,b,c,c));
  await advance(4000);
  assert.equal(player.shown(),true);
  assert.equal(player.fresh(),false);
  assert.equal(rendered.length,3);
  assert.deepEqual(availability,[true]);
  player.clear();
  assert.deepEqual(availability,[true,false]);
});

test('corrupt frame cannot clear held pixels or replace two valid frames',async()=>{
  const {player,rendered,availability,advance}=rig({decode:jpeg=>jpeg.endsWith('FAIL') ? Promise.reject(Error()) : Promise.resolve(jpeg)});
  player.update(payload(frame(0),frame(165,'/9j/FAIL'),frame(330,'/9j/CCCC')));
  await advance(1400);
  assert.deepEqual(rendered.map(f=>f.image),['/9j/AAAA','/9j/CCCC']);
  assert.deepEqual(availability,[true]);
  assert.equal(player.fresh(),true);
});

test('reduced motion presents only newest received frame and clear cancels decode-in-flight',async()=>{
  let resolve;
  const {player,rendered,availability,advance}=rig({reducedMotion:true,decode:()=>new Promise(r=>{resolve=r;})});
  player.update(payload(frame(0),frame(105),frame(240)));
  await flush(); player.clear(); resolve('old');
  await advance(1001); assert.equal(rendered.length,0);
  player.update({game_picture_frames:[],game_picture:frame(300)});
  await flush(); resolve('new');
  await advance(1002);
  assert.deepEqual(rendered.map(f=>f.image),['new']);
  assert.deepEqual(availability,[true]);
});

test('paintPicture keeps intrinsic canvas size and letterboxes uncommon frame sizes',()=>{
  const calls=[];
  const ctx={drawImage:(...v)=>calls.push(v),fillRect:(...v)=>calls.push(v)};
  const canvas={width:640,height:360,getContext:()=>ctx};
  const image={naturalWidth:480,naturalHeight:360};
  assert.equal(paintPicture(canvas,image),true);
  assert.deepEqual(calls,[[0,0,640,360],[image,80,0,480,360]]);
  assert.equal(paintPicture(canvas,{}),false);
  assert.equal(calls.length,2);
});
