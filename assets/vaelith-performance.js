// Web-only Vaelith presentation. No general-library clips by default.
const creature = new Set(['__backflip','__backward','__climb','__crouch','__dagger_combo','__dagger_heavy','__dagger_light','__dagger_spin','__dance','__dance_robot','__death','__death_shake','__double','__face_curious','__face_joy','__face_neutral','__face_sad','__face_surprise','__face_wink','__idle','__jump','__punch','__roll','__roll_back','__run','__shoot','__sit','__sneak','__sword']);
const HIGHLIGHT='T10_07_SKL_BD_2';
export const vaelithExtraLabels = {
  __ual1_Punch_Jab:'Rychlý přímý úder', __ual1_Punch_Cross:'Úder zadní rukou'
};
export function vaelithClipList(available, effectOrder=[]) {
  const valid=new Set(available);
  return [...new Set([...(effectOrder.length?effectOrder:[HIGHLIGHT]),...available])]
   .filter(n=>valid.has(n)&&!creature.has(n));
}
const tones={
  neutral:{browOuterUp:.07,eyeSquint:.03},
  focus:{browDown:.27,eyeSquint:.24,mouthPress:.27},
  strike:{browDown:.69,eyeSquint:.47,mouthPress:.54},
  magic:{browOuterUp:.26,browInnerUp:.28,eyeSquint:.06,jawOpen:.12},
  land:{browDown:.47,eyeSquint:.35,mouthPress:.49},
  hurt:{browInnerUp:.44,eyeSquint:.42,mouthFrown:.45,jawOpen:.19},
  down:{browInnerUp:.18,eyeSquint:.2,mouthFrown:.26,jawOpen:.06},
  dazed:{browInnerUp:.35,browOuterUp:.24,mouthFrown:.22,jawOpen:.16},
  proud:{browOuterUp:.15,mouthSmile:.25}
};
export const vaelithExpressionTracks={
  quiet:[[0,'neutral'],[.42,'focus',.38],[.78,'neutral'],[1,'neutral']],
  greet:[[0,'neutral'],[.2,'focus',.4],[.59,'proud'],[1,'neutral']],
  punch:[[0,'neutral'],[.18,'focus'],[.41,'strike'],[.59,'strike',.71],[.82,'focus',.53],[1,'neutral']],
  combo:[[0,'focus',.48],[.22,'strike'],[.43,'focus'],[.63,'strike'],[.79,'strike',.68],[1,'neutral']],
  cast:[[0,'neutral'],[.25,'focus',.6],[.51,'magic'],[.68,'magic',.75],[.79,'focus',.54],[1,'neutral']],
  hover:[[0,'neutral'],[.18,'focus',.59],[.34,'magic',.75],[.56,'magic'],[.81,'magic',.67],[1,'focus',.36]],
  earlyLand:[[0,'focus',.3],[.23,'focus',.62],[.5,'magic'],[.66,'focus',.7],[.74,'land'],[.87,'focus',.57],[1,'neutral']],
  hoverLand:[[0,'focus',.3],[.23,'magic',.75],[.54,'magic'],[.72,'focus',.64],[.83,'land'],[.91,'focus',.55],[1,'neutral']],
  impact:[[0,'focus',.3],[.28,'focus'],[.52,'land'],[.65,'land',.87],[.9,'focus',.4],[1,'neutral']],
  pain:[[0,'neutral'],[.13,'hurt'],[.35,'hurt',.9],[.73,'hurt',.45],[1,'neutral']],
  down:[[0,'neutral'],[.18,'hurt'],[.41,'hurt',.8],[.72,'down'],[1,'down']],
  dazed:[[0,'neutral'],[.22,'dazed',.76],[.53,'dazed'],[1,'neutral']],
  move:[[0,'focus',.53],[.44,'focus',.66],[.82,'focus',.56],[1,'focus',.53]]
};
const keys=Object.keys(tones).reduce((out,k)=>[...new Set([...out,...Object.keys(tones[k])])],[]);
export function vaelithExpressionProfile(name=''){
 if (/Dmg_(?:Die|Dwn)/i.test(name)) return 'down';
 if (/Dmg_Hit/i.test(name)) return 'pain';
 if (/Dmg_Stu/i.test(name)) return 'dazed';
 if (name===HIGHLIGHT) return 'hover';
 if (/Skl04/i.test(name)) return 'hoverLand';
 if (/Skl0[58]/i.test(name)) return 'earlyLand';
 if (/Skl0[678]/i.test(name) || /__(?:jump|roll)$/.test(name)) return 'impact';
 if (/Skl0[123]|^T10_07_(?:11|12)|^t10_09_bd_cine03/i.test(name)) return 'cast';
 if (/Atk04/.test(name)) return 'combo';
 if (/Btl_Atk|punch/i.test(name)) return 'punch';
 if (/Btl_Int|cine02/i.test(name)) return 'greet';
 if (/Btl_Run|__(?:run|walk|sneak|crouch)$/i.test(name)) return 'move';
 return 'quiet';
}
export function vaelithExpressionFrame(name,time,duration) {
  if (!name || !(duration>0) || !Number.isFinite(time)) return {};
  const frames=vaelithExpressionTracks[vaelithExpressionProfile(name)];
  const p=Math.max(0,Math.min(1,time/duration));
  let i=1;while(i<frames.length-1&&frames[i][0]<p)i++;
  const [a,k0,s0=1]=frames[i-1],[b,k1,s1=1]=frames[i];
  const x=(p-a)/(b-a),f=x*x*(3-2*x);
  return Object.fromEntries(keys.map(k=>[k,(tones[k0][k]||0)*s0*(1-f)+(tones[k1][k]||0)*s1*f]));
}
const autoShape=/^(browDown|browOuterUp|browInnerUp|eyeSquint|mouthSmile|mouthFrown|mouthPress|jawOpen)(?:Left|Right)?$/i;
export function vaelithShapeKey(name){
  const m=String(name).match(autoShape);
  return m&&keys.find(k=>k.toLowerCase()===m[1].toLowerCase());
}

