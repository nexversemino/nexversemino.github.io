
"""Recolor Vaelith's only overlay eyelid material without rewriting its binary data."""
from pathlib import Path
import copy
import json
import struct
import sys

COLOR = [0.33, 0.195, 0.145, 1]

def patch(path):
    raw = path.read_bytes()
    magic, version, total = struct.unpack_from('<4sII', raw)
    json_len, typ = struct.unpack_from('<I4s', raw, 12)
    assert (magic, version, total, typ) == (b'glTF', 2, len(raw), b'JSON')
    before = json.loads(raw[20:20+json_len])
    after = copy.deepcopy(before)
    ids = [i for i, m in enumerate(after['materials']) if m.get('name') == 'Valkyrie_Eyelid_Skin']
    assert len(ids) == 1
    material = after['materials'][ids[0]]
    assert material['alphaMode'] == 'BLEND'
    users = [mesh['name'] for mesh in after['meshes'] if any(p.get('material') == ids[0] for p in mesh['primitives'])]
    assert users == ['Vaelith_Upper_Lower_Eyelids'], users
    material['pbrMetallicRoughness']['baseColorFactor'] = COLOR
    assert {k:v for k,v in before.items() if k != 'materials'} == {k:v for k,v in after.items() if k != 'materials'}
    payload = json.dumps(after, separators=(',', ':'), ensure_ascii=False).encode()
    payload += b' '*(-len(payload)%4)
    unchanged_binary = raw[20+json_len:]
    result = struct.pack('<4sII', b'glTF', 2, 20+len(payload)+len(unchanged_binary))
    result += struct.pack('<I4s', len(payload), b'JSON')+payload+unchanged_binary
    assert result[20+len(payload):] == unchanged_binary
    path.write_bytes(result)
    print(f'Eyelid material only; {len(after["animations"])} untouched clips, {len(unchanged_binary):,} identical bytes after JSON.')

if __name__ == '__main__':
    patch(Path(sys.argv[1]))
