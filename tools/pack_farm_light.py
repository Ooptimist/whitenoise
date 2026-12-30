"""Pack a Cycles light response and the UV seams of the four structural meshes."""
from pathlib import Path
import gzip
import struct
import sys
import zlib

import numpy as np


def pack(root,scene='photo'):
    name=scene+'-photo' if scene!='photo' else 'photo'
    data = np.load(root/'tools/out'/scene/'cycles.npz')
    raw = gzip.decompress((root/'src/models'/(name+'.mesh.gz')).read_bytes())
    checksum = zlib.crc32(raw)
    assert int(data['checksum']) == checksum
    light = data['light']
    h,w,_ = light.shape
    # Filter within each chart only. A small cross-bilateral kernel retains
    # short contact shadows without letting bright windows bleed into other faces.
    light[:,:,0] = light[:,:,0].clip(0,1)
    light[:,:,1] = np.sqrt(light[:,:,1].clip(0,4))*.5
    total = light.copy()*4
    weight = np.full((h,w,1),4,np.float32)
    for y,x in ((-1,0),(1,0),(0,-1),(0,1),(-1,1),(1,1),(-1,-1),(1,-1)):
        neighbor = np.roll(light,(y,x),(0,1))
        k = np.exp(-18*((light-neighbor)**2).sum(axis=2,keepdims=True))
        total += neighbor*k
        weight += k
    pixels = np.rint(total/weight*127).astype('u1')*2

    # Split shared vertices at the UV seams of the building, porch, well and
    # fence. The other half-million vertices keep their original indices.
    uv = np.rint(data['corners']*65535).astype('<u2')
    nv = struct.unpack_from('<I',raw,4)[0]
    src = np.frombuffer(raw,'<u4',len(uv),12+12*nv).cumsum(dtype=np.uint32)
    key = (src.astype(np.uint64)<<32) | uv.view('<u4').ravel()
    _,first,remap = np.unique(key,return_index=True,return_inverse=True)
    # Preserve spatial locality for the GPU vertex cache.
    order = first.argsort()
    first = first[order]
    remap = order.argsort()[remap.ravel()].astype('<u4')
    header = struct.pack('<4s5I',b'GI01',checksum,w,h,len(first),len(remap))
    asset = root/'src/models'/(name+'.light.gz')
    with gzip.GzipFile(filename=str(asset),mode='wb',compresslevel=6,mtime=0) as stream:
        stream.write(header)
        stream.write(src[first].astype('<u4').tobytes())
        stream.write(uv[first].tobytes())
        stream.write(np.diff(remap,prepend=np.uint32(0)).astype('<u4').tobytes())
        stream.write(pixels.tobytes())
    print('Packed',asset,len(first),'seam vertices',asset.stat().st_size,'bytes')


if __name__ == '__main__':
    pack(Path(__file__).resolve().parents[1], next((k for k in ('garden','cabin','sea','camp','town') if '--'+k in sys.argv), 'photo'))
