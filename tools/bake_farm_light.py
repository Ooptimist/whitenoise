"""Run inside Blender on the photo .blend. Build the runtime diffuse light atlas."""
from pathlib import Path
import gzip
import struct
import sys
import zlib

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
TOWN = '--town' in sys.argv
CAMP = '--camp' in sys.argv
SEA = '--sea' in sys.argv
CABIN = '--cabin' in sys.argv
GARDEN = '--garden' in sys.argv
MAP = 'garden' if GARDEN else 'cabin' if CABIN else 'sea' if SEA else 'camp' if CAMP else 'town' if TOWN else 'photo'
OUT = ROOT / 'tools/out' / MAP
MODELS = ROOT / 'src/models'
scene = bpy.context.scene
objects = sorted((o for o in scene.objects if o.type == 'MESH'), key=lambda o: o.name)
assert [o.name[:2] for o in objects] == [f'{i:02}' for i in range(1,10)]
width = 1024
height = 2*width
samples = int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 32


def read_column(seq, attr, n, dtype=np.int32):
    a = np.empty(len(seq)*n, dtype)
    seq.foreach_get(attr, a)
    return a.reshape(-1,n)


def charts():
    # The exported triangle order identifies corners, including UV seams at
    # shared vertices. Refuse to pair a bake with a different Blender export.
    raw = gzip.decompress((MODELS/(MAP+'-photo.mesh.gz' if MAP != 'photo' else 'photo.mesh.gz')).read_bytes())
    magic, nv, ni = struct.unpack_from('<4sII',raw)
    assert magic == b'YRD2'
    indices = np.frombuffer(raw,'<u4',ni,12+12*nv).cumsum(dtype=np.uint32)
    packed = np.frombuffer(raw,'<i2',nv*6,12).reshape(-1,6)
    offset = corner = 0
    faces, points, loops, normals, starts, lengths = [], [], [], [], [], []
    for obj in objects[:4]:
        m = obj.data
        m.calc_loop_triangles()
        pos = read_column(m.vertices,'co',3,np.float32)
        stored = packed[offset:offset+len(pos),:3]
        assert np.allclose(pos[:,[0,2,1]]*[1,1,-1], stored*.002, atol=.00101)
        tri = read_column(m.loop_triangles,'vertices',3).ravel()+offset
        assert np.array_equal(tri,indices[corner:corner+len(tri)]),obj.name
        loops.append(read_column(m.loop_triangles,'loops',3).ravel()+len(points))
        v = read_column(m.loops,'vertex_index',1).ravel()
        starts.extend(read_column(m.polygons,'loop_start',1).ravel()+len(points))
        lengths.extend(read_column(m.polygons,'loop_total',1).ravel())
        normals.extend(read_column(m.polygons,'normal',3,np.float32))
        points.extend(pos[v])
        offset += len(pos)
        corner += len(tri)
    normals = np.asarray(normals)
    points = np.asarray(points)
    # Each face gets its own planar chart. Orient the long axis vertically
    # for shelf packing. A gutter separates bilinear footprints at every seam.
    axis = np.repeat(np.argmax(abs(normals),axis=1),lengths)
    x,y,z = points.T
    plane = np.column_stack((np.where(axis==0,y,x),np.where(axis==2,y,z)))
    plane -= np.repeat(np.minimum.reduceat(plane,starts,axis=0),lengths,axis=0)
    extent = np.maximum.reduceat(plane,starts,axis=0)
    flip = extent[:,0] > extent[:,1]
    extent[flip] = extent[flip,::-1]
    mask = np.repeat(flip,lengths)
    plane[mask] = plane[mask,::-1]
    origin = np.zeros_like(extent)
    for density in range(32,0,-1):
        size = np.maximum(2,np.ceil(extent*density).astype(int))
        left = bottom = row = 0
        for i in np.argsort(-size[:,1],kind='stable'):
            w,h = size[i]+2
            if left+w>width:
                left,bottom,row = 0,bottom+row,0
            if bottom+h>width or w>width:
                break
            origin[i] = left+1.5,bottom+1.5
            left += w
            row = max(row,h)
        else:
            break
    else:
        raise RuntimeError('No room in light atlas')
    uv = np.repeat(origin,lengths,axis=0)+plane*np.repeat((size-1)/np.maximum(extent,1e-7),lengths,axis=0)
    uv /= (width,height)
    # Copy the surface into a non-occluding receiver, clearing self intersections
    # by 2 mm. The source meshes cast shadows and carry all secondary bounces.
    points += np.repeat(normals,lengths,axis=0)*.002
    for start,n in zip(starts,lengths):
        faces.append(tuple(range(start,start+n)))
    # Flat receiver just over the stone path. World XZ [-16,16] square.
    faces.append(tuple(range(len(points),len(points)+4)))
    points = np.vstack((points,[(-16,-16,.068),(16,-16,.068),(16,16,.068),(-16,16,.068)]))
    uv = np.vstack((uv,[(0,.5),(1,.5),(1,1),(0,1)]))
    if TOWN:
        points[-4:,2]=.195  # above the elevated pavement
    print('Charts',len(faces),density,'texels/m',corner,'corners',flush=True)
    return points,faces,uv,uv[np.concatenate(loops)],zlib.crc32(raw)


def diffuse(name, value):
    mat = bpy.data.materials.new(name)
    nodes = mat.node_tree.nodes
    nodes.clear()
    bsdf = nodes.new('ShaderNodeBsdfDiffuse')
    bsdf.inputs['Color'].default_value = (value,value,value,1.)
    output = nodes.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(bsdf.outputs[0],output.inputs[0])
    return mat


points, faces, uv, corners, checksum = charts()
mesh = bpy.data.meshes.new('Diffuse receivers')
mesh.from_pydata(points.tolist(),[],faces)
mesh.update()
mesh.uv_layers.new(name='Light UV').uv.foreach_set('vector',np.ascontiguousarray(uv,np.float32).ravel())
receiver = bpy.data.objects.new('Courtyard light atlas',mesh)
scene.collection.objects.link(receiver)
receiver.visible_shadow = receiver.visible_diffuse = receiver.visible_glossy = False
white = diffuse('White receiver',1.)
mesh.materials.append(white)
image = bpy.data.images.new('Indirect daylight and window response',width,height,float_buffer=True)
image.colorspace_settings.name = 'Non-Color'
tex = white.node_tree.nodes.new('ShaderNodeTexImage')
tex.image = image
white.node_tree.nodes.active = tex

# Diffuse transport is linear. Use neutral reflectances and trace two independent
# sources in one Cycles bake. Red = skylight, green = windows and porch lamps.
reflectance = {0:.27,1:.19,2:.22,4:.35,6:.14,8:.23,9:.27,10:.08,13:.14,16:.62,19:.33}
if MAP != 'photo':
    reflectance.update({20:.26,21:.33,22:.45,23:.12,24:.16})
if GARDEN:
    del reflectance[23]  # Keep blossom alpha when tracing the shade under the tree.
mats = {k:diffuse('Bounce '+str(k),v) for k,v in reflectance.items()}
for obj in objects:
    m = obj.data
    kinds = read_column(m.attributes['Surface'].data,'value',1).ravel()
    vertices = read_column(m.loops,'vertex_index',1).ravel()
    tags = kinds[vertices[read_column(m.polygons,'loop_start',1).ravel()]]
    slots = read_column(m.polygons,'material_index',1).ravel()
    for k,mat in mats.items():
        if np.any(tags==k):
            slots[tags==k] = len(m.materials)
            m.materials.append(mat)
    m.polygons.foreach_set('material_index',slots)
    # Avoid baking a second dark imprint of moving grass onto the meadow.
    obj.hide_render = obj.name.startswith(('08','09') if TOWN else '09')
for obj in scene.objects:
    if obj.type=='LIGHT':
        obj.hide_render=True
for mat in bpy.data.materials:
    if mat.name in ('Oak leaves','Fir boughs','Grass clumps'):
        shader = mat.node_tree.nodes.get('Principled BSDF')
        base = shader.inputs['Base Color']
        for link in list(base.links):
            mat.node_tree.links.remove(link)
        base.default_value=(.16,.16,.16,1.)
world = scene.world.node_tree
bg = world.nodes.get('Background')
for link in list(bg.inputs[0].links):
    world.links.remove(link)
bg.inputs[0].default_value=(1,0,0,1)
bg.inputs[1].default_value=1

def lamp(x,y,z,power,radius):
    light=bpy.data.lights.new('Warm bounce','POINT')
    light.energy=power
    light.color=(0,1,0)
    light.shadow_soft_size=radius
    obj=bpy.data.objects.new('Warm bounce',light)
    obj.location=(x,-z,y)
    scene.collection.objects.link(obj)

if GARDEN:
    for x in (4.922,10.036):
        lamp(x,3.03,-4.61,58,.388)
    for x in (5.41,7.924,10.151):
        lamp(x,2.1,-6.16,61,.56)
    lamp(3.78,1.75,1.06,41,.26)
    lamp(-8.865,.591,-2.46,28,.22)
elif CABIN:
    # Static lamp bounce only. The hearth, embers and radio can go dark.
    for x,y,z,power,r in ((-8.52,5.84,-6.65,62,.34),(-2.68,5.84,-6.65,62,.34),
                          (4.07,5.28,-5.36,34,.24),(8.,5.23,-5.33,26,.24),
                          (-9.19,2.62,1.,58,.28),(1.95,2.31,2.02,32,.23)):
        lamp(x,y,z,power,r)
    for x in (-7.7,-5.6,-3.3):
        lamp(x,7.33,-7.11,9,.33)
elif SEA:
    # The lens and fire can both turn off. Only bake the keeper's cottage and entry lights.
    for x in (8.96,10.36,11.76):
        lamp(x,1.51,-.79,36,.26)
    lamp(7.42,2.18,1.01,18,.18)
    lamp(-4.,1.95,2.97,11,.14)
elif CAMP:
    # Leave the flickering fire out of the bake so the hearth really goes dark.
    for x,z in ((-5.569,2.815),(5.5,3.205)):
        lamp(x,.36,z+.26,28,.169)
    for x,z in ((-7.219,.27),(7.15,.66)):
        lamp(x,.91,z+.756,37,.285)
        lamp(x,1.108,z+2.094,14,.326)
    for x,y,z in ((-7.14,3.78,-2.66),(-3.21,3.65,-2.02),(0,2.99,-2.02),(3.21,3.65,-2.02),(7.14,3.78,-2.66)):
        lamp(x,y,z,13,.46)
elif TOWN:
    for x,w in ((-6.47,5.52),(5.96,6.06)):
        for side in (-1,1):
            lamp(x+side*(w*.25+.21),1.61,-4.46,48,.46)
        for i in (-1,0,1):
            lamp(x+i*w*.316,4.56,-4.52,21,.37)
        lamp(x,2.46,-4.05,18,.32)
    for x in (-2.04,2.295,-11.6,11.6):
        lamp(x,3.10,-2.57,95,.245)
    lamp(-.32,2.27,-.92,25,.35)
else:
    for x in (-9.08,-4.20):
        lamp(x,1.86,-3.86,38,.44)
        lamp(x,4.19,-4.47,14,.29)
    for x in (-7.83,-5.45):
        lamp(x,2.08,-2.79,44,.18)
    for x in (-9.09,-6.64,-4.19):
        lamp(x,1.85,-10.12,32,.35)
    for x in (-11.0,-2.28):
        for z in (-8.37,-5.67):
            lamp(x,1.81,z,30,.32)
    lamp(-1.91,1.28,.75,27,.16)
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=samples
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=2
scene.cycles.transparent_max_bounces=12
scene.cycles.use_denoising=False
scene.cycles.use_adaptive_sampling=False
scene.render.bake.margin_type='EXTEND'
bpy.ops.object.select_all(action='DESELECT')
receiver.select_set(True)
bpy.context.view_layer.objects.active=receiver
print('Baking',samples,'samples',flush=True)
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=1,use_clear=True)
pixels = np.empty(height*width*4,np.float32)
image.pixels.foreach_get(pixels)
light = pixels.reshape(height,width,4)[:,:,:2]
print('Light percentiles',np.percentile(light,[0,10,50,90,99,100],axis=(0,1)),flush=True)
assert np.isfinite(light).all() and light[width:,:,0].mean()>.05 and light[:,:,1].max()>.1
np.savez(OUT/'cycles.npz',light=light,corners=corners,checksum=checksum)
sys.path.insert(0,str(ROOT/'tools'))
from pack_farm_light import pack
pack(ROOT,MAP)
