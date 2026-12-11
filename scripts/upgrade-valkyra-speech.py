"""Extend the existing Valkyrie face rig; preserve original body and animation data.
Usage: python scripts/upgrade-valkyra-speech.py INPUT.glb OUTPUT.glb
The first 16 authored face targets stay intact. Added shapes combine those local
lip/jaw deltas with a small mouth-only rounding mask, never whole-head scaling.
"""
import copy,json,struct,sys
from pathlib import Path
import numpy as np

def upgrade(source,destination):
    raw=Path(source).read_bytes();size,kind=struct.unpack_from('<I4s',raw,12)
    assert kind==b'JSON'
    d=json.loads(raw[20:20+size]);offset=20+size
    length,kind=struct.unpack_from('<I4s',raw,offset);assert kind==b'BIN\0'
    binary=bytearray(raw[offset+8:offset+8+length]);animations=copy.deepcopy(d['animations'])
    face=d['meshes'][1];names=face['extras']['targetNames'];assert 'jawOpen' in names and not any(n.startswith('viseme_') for n in names)
    original_count=len(names)
    def array(index):
        a=d['accessors'][index];v=d['bufferViews'][a['bufferView']]
        dtype={5122:'<i2',5123:'<u2',5126:'<f4'}[a['componentType']];dim={'VEC3':3,'SCALAR':1}[a['type']]
        item=np.dtype(dtype).itemsize;stride=v.get('byteStride',dim*item)
        data=np.ndarray((a['count'],dim),dtype=dtype,buffer=binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(stride,item)).astype(np.float32)
        if a.get('normalized'):data=np.maximum(data/32767,-1) if a['componentType']==5122 else data/65535
        return data
    def append(values,kind='VEC3'):
        a=np.asarray(values,dtype='<f4');a=a.reshape((-1,{'VEC3':3,'VEC4':4,'SCALAR':1}[kind]));binary.extend(bytes(-len(binary)%4));off=len(binary);blob=a.tobytes();binary.extend(blob)
        vi=len(d['bufferViews']);d['bufferViews'].append(dict(buffer=0,byteOffset=off,byteLength=len(blob)))
        ai=len(d['accessors']);d['accessors'].append(dict(bufferView=vi,componentType=5126,count=len(a),type=kind,min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist()))
        return ai
    p=face['primitives'][0];pos=array(p['attributes']['POSITION'])
    targets={name:array(p['targets'][i]['POSITION']) for i,name in enumerate(names)}
    jaw=targets['jawOpen'];smile=targets['mouthSmileLeft']+targets['mouthSmileRight'];press=targets['mouthPressLeft']+targets['mouthPressRight']
    # Existing lip shapes identify the mouth, including the corners; the eyes,
    # hair, brows and upper cheeks receive exactly zero rounding displacement.
    strength=np.maximum(np.linalg.norm(smile,axis=1),np.linalg.norm(press,axis=1))
    mask=np.clip(strength/.0015,0,1);cx=float(np.sum(pos[:,0]*mask)/max(mask.sum(),1))
    rounding=np.zeros_like(pos);rounding[:,0]=-(pos[:,0]-cx)*mask;rounding[:,2]=.003*mask
    specs={'A':(1.05,0,0,0),'E':(.55,.45,0,0),'I':(.30,.60,0,0),'O':(.78,0,0,.24),'U':(.42,0,0,.35),'MBP':(0,0,.95,0),'FV':(.12,0,.50,0),'L':(.52,.10,0,0),'TDN':(.28,0,.15,0),'SZ':(.18,.22,0,0),'SH':(.30,0,0,.18),'KG':(.58,0,0,0),'R':(.33,0,0,.08)}
    additions=[]
    for group,(a,b,c,r) in specs.items():
        delta=jaw*a+smile*b+press*c+rounding*r
        assert np.isfinite(delta).all() and np.abs(delta).max()<.035
        p['targets'].append({'POSITION':append(delta)});additions.append('viseme_'+group)
    face['extras']['targetNames']+=additions;face['weights']=[0]*len(face['extras']['targetNames'])
    # Keep both face meshes compatible with shared weight animation samplers.
    lids=d['meshes'][2];zero=append(np.zeros((d['accessors'][lids['primitives'][0]['attributes']['POSITION']]['count'],3)))
    lids['primitives'][0]['targets'] += [{'POSITION':zero} for _ in additions]
    lids['extras']['targetNames']+=additions;lids['weights']=[0]*(original_count+len(additions))
    for n in d['nodes']:
        if n.get('mesh') in (1,2):n['weights']=[0]*(original_count+len(additions))
    converted={}
    for anim in d['animations']:
        for channel in anim['channels']:
            if channel['target']['path']!='weights' or d['nodes'][channel['target']['node']].get('mesh') not in (1,2):continue
            sampler=anim['samplers'][channel['sampler']];old=sampler['output']
            if old in converted.values():continue
            if old not in converted:
                original=array(old).reshape((-1,original_count));expanded=np.pad(original,((0,0),(0,len(additions))))
                converted[old]=append(expanded.reshape(-1,1),'SCALAR')
            sampler['output']=converted[old]
    # Feather the caps into the surrounding skin and move the closed surface in
    # front of the textured eyeball, which otherwise pokes through in dark shards.
    lp=lids['primitives'][0];base=array(lp['attributes']['POSITION']);left=array(lp['targets'][0]['POSITION']);right=array(lp['targets'][2]['POSITION']);closed=left+right
    vertical=np.abs(closed[:,1]);maximum=np.zeros(len(base))
    columns={}
    for i,point in enumerate(base):columns.setdefault((round(float(point[0]),6),round(float(point[1]),6)),[]).append(i)
    for indices in columns.values():maximum[indices]=max(vertical[indices].max(),.00001)
    row=np.clip(vertical/maximum,0,1);alpha=np.clip(row*4,0,1)
    color=np.tile([.90,.78,.70,1.],(len(base),1));color[:,3]=alpha
    crease=np.clip((row-.85)/.15,0,1)*.86
    color[:,:3]=color[:,:3]*(1-crease[:,None])+np.array([.12,.045,.03])*crease[:,None]
    lp['attributes']['COLOR_0']=append(color,'VEC4')
    for name in ['eyeBlinkLeft','eyeBlinkRight']:
        index=lids['extras']['targetNames'].index(name);delta=array(lp['targets'][index]['POSITION']);mask=np.linalg.norm(delta,axis=1)>0;delta[mask,2]+=.004*alpha[mask];lp['targets'][index]={'POSITION':append(delta)}
    d['materials'][1]['pbrMetallicRoughness']['baseColorFactor']=[.33,.195,.145,1]
    d['materials'][1]['alphaMode']='BLEND'
    d['materials'][1]['extras']={'purpose':'Skin-toned upper and lower eyelids for full blink closure'}
    d['asset'].setdefault('extras',{})['characterName']='Vaelith'
    for item in d['nodes']+d['meshes']:
        if 'name' in item:item['name']=item['name'].replace('Crimson_Valkyrie','Vaelith').replace('Valkyrie','Vaelith')
    for before,after in zip(animations,d['animations']):
        assert before['name']==after['name'] and before['channels']==after['channels']
        weight_samplers={c['sampler'] for c in before['channels'] if c['target']['path']=='weights'}
        for i,sampler in enumerate(before['samplers']):
            if i not in weight_samplers:assert sampler==after['samplers'][i]
    d['buffers'][0]['byteLength']=len(binary)
    data=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode();data+=b' '*(-len(data)%4);binary.extend(bytes(-len(binary)%4))
    result=struct.pack('<4sII',b'glTF',2,28+len(data)+len(binary))+struct.pack('<I4s',len(data),b'JSON')+data+struct.pack('<I4s',len(binary),b'BIN\0')+binary
    Path(destination).write_bytes(result)
    print(json.dumps({'bodyClipsPreserved':len(animations),'existingFaceTargets':original_count,'addedVisemes':additions,'expandedWeightStreams':len(converted),'bytes':len(result)}))

if __name__=='__main__':upgrade(sys.argv[1],sys.argv[2])
