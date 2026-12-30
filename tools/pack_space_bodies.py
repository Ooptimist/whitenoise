"""Run in Blender to extract the NASA/JPL satellite textures and Phobos mesh."""
import bpy
import json
import struct
import numpy as np
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / 'tools/out/planets'
models = ROOT / 'src/models'
for planet in ('mercury','venus','mars','jupiter','saturn','uranus','neptune'):
    name = planet if planet != 'venus' else 'venus_atmosphere'
    (models / f'space-{planet}.jpg').write_bytes((source / f'2k_{name}.jpg').read_bytes())
(models / 'space-rings.png').write_bytes((source / '2k_saturn_ring_alpha.png').read_bytes())

for name in ('Io','Titan','Titania','Triton','Phobos'):
    path = next(source.glob('*'+name+'_*.glb'))
    raw = path.read_bytes()
    length = struct.unpack_from('<I',raw,12)[0]
    gltf = json.loads(raw[20:20+length])
    view = gltf['bufferViews'][gltf['images'][0]['bufferView']]
    start = 28+length+view.get('byteOffset',0)
    file = source / (name.lower()+'-source.png')
    file.write_bytes(raw[start:start+view['byteLength']])
    tex=bpy.data.images.load(str(file))
    w,h=tex.size
    tex.scale(1024,round(1024*h/w))
    tex.filepath_raw=str(models/f'space-{name.lower()}.jpg')
    tex.file_format='JPEG'
    tex.save(quality=92)
    bpy.data.images.remove(tex)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(next(source.glob('*Phobos_*.glb'))))
obj = next(ob for ob in bpy.context.scene.objects if ob.type=='MESH')
bpy.context.view_layer.objects.active=obj
modifier=obj.modifiers.new('Lod','DECIMATE')
modifier.ratio=.119
bpy.ops.object.modifier_apply(modifier=modifier.name)
mesh=obj.data
mesh.calc_loop_triangles()
coords=np.array([v.co[:] for v in mesh.vertices])
coords-=(coords.min(0)+coords.max(0))*.5
coords/=np.linalg.norm(coords,axis=1).max()
uv=np.array([v.uv[:] for v in mesh.uv_layers.active.data])
uv[:,1]=1.-uv[:,1]
ix=np.array([tr.vertices[:] for tr in mesh.loop_triangles])
st=np.array([tr.loops[:] for tr in mesh.loop_triangles])
print('Phobos mesh',ix.shape,np.ptp(coords,axis=0))
np.savez_compressed(ROOT/'tools/scenery/phobos.npz',xyz=coords[ix].astype('f4'),uv=uv[st].astype('f4'))
