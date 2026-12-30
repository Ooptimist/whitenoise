"""Shared Blender geometry, vegetation, contact shading and runtime mesh export."""
from pathlib import Path
from math import pi, sin, cos, exp, sqrt, atan2, hypot, tau
from random import Random
import sys
import gzip
import struct

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
PHOTO = '--photo' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = Random(1753)
u, pick = rng.uniform, rng.choice
V = Vector
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
# Author in metres, y up, positive z faces the viewer. Convert on entry into Blender.
STONE, WOOD, GRASS, LEAF, GLASS, FIRE, SLATE, PINE, BRASS, PATH, WATER, MOUNTAIN = range(12)
vertices, faces, colors, kinds, groups = [], [], [], [], []

# Camera-side trees must disappear as complete objects, even after batching.
tree_ranges = []
# Texture coordinates are stored separately from the editable mesh colors.
card_uv = []
TUFT, BARK, FLAME, BLOOM, WALL, HAY, EARTH, LIMESTONE = range(12,20)
def tag_tree(first, x, z):
    offset = sum(len(mesh.vertices) for mesh in groups)
    tree_ranges.append((offset+first,offset+len(vertices),x,z))

def rgb(c, gain=1):
    if isinstance(c, str):
        c = bytes.fromhex(c)
    return tuple(min(255, round(v * gain)) for v in c)

def shape(pts, polys, c, kind=STONE):
    off = len(vertices)
    vertices.extend((x,-z,y) for x,y,z in pts)
    faces.extend(tuple(off+i for i in face) for face in polys)
    colors.extend([rgb(c)] * len(pts))
    kinds.extend([kind] * len(pts))

def card(p, side, up, surface, rect, tint):
    """A twig or clump, with bottom center p, on a selected part of the scan."""
    start = len(vertices) + sum(len(mesh.vertices) for mesh in groups)
    left,top,right,bottom = rect
    if rng.random()<.5:
        left,right=right,left
    card_uv.append((start,left,top,right,bottom,round(255*u(.63,1))))
    shape([p-side,p+side,p+side+up,p-side+up],[(0,1,2,3)],tint,surface)

def group(name):
    me = bpy.data.meshes.new(name)
    me.from_pydata(vertices, [], faces)
    me.update()
    attr = me.color_attributes.new(name="Albedo", type="BYTE_COLOR", domain="POINT")
    rgba = np.ones((len(vertices),4), dtype=np.float32)
    rgba[:,:3] = np.array(colors)/255
    attr.data.foreach_set("color_srgb", rgba.ravel())
    me.attributes.new("Surface", "INT", "POINT").data.foreach_set("value", np.array(kinds, np.int32))
    obj = bpy.data.objects.new(name, me)
    scene.collection.objects.link(obj)
    me.materials.append(mat)
    groups.append(me)
    print(name, len(vertices), flush=True)
    vertices.clear()
    faces.clear()
    colors.clear()
    kinds.clear()

mat = bpy.data.materials.new("Courtyard • Albedo")
if not mat.use_nodes:
    mat.use_nodes = True
nodes = mat.node_tree.nodes
col = nodes.new('ShaderNodeVertexColor')
col.layer_name = 'Albedo'
col.location = (-500,200)
mat.node_tree.links.new(col.outputs[0], nodes.get('Principled BSDF').inputs['Base Color'])

def box(p, size, c, kind=WOOD, a=X, b=Y):
    a, b = V(a).normalized(), V(b).normalized()
    d = a.cross(b)
    v = [V(p)+a*i*size[0]/2+b*j*size[1]/2+d*k*size[2]/2
         for k in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    shape(v, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], c, kind)

def rod(p, q, r, c, kind=WOOD, end=None, n=8):
    p, q = V(p), V(q)
    axis = (q-p).normalized()
    x = axis.cross(Y if abs(axis.y)<.95 else X).normalized()
    z = axis.cross(x)
    rim = [x*cos(i*tau/n)+z*sin(i*tau/n) for i in range(n)]
    pts = [p+t*r for t in rim]+[q+t*(r if end is None else end) for t in rim]
    shape(pts, [tuple(reversed(range(n))), tuple(range(n,2*n))]+
          [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)], c, kind)

def beam(p, q, w, d, c, axis=Z):
    direction = V(q)-V(p)
    box((V(p)+V(q))*.5, (direction.length,w,d), c, WOOD, direction, V(axis).cross(direction))

def rock(p, rx, h, rz, c, kind=STONE, n=7):
    # Taper both edges for split fieldstone, slate pavers and rounded pottery.
    a = u(0,6)
    rim = [V((cos(a+i*tau/n)*rx*u(.85,1.1),0,sin(a+i*tau/n)*rz*u(.85,1.1))) for i in range(n)]
    pts = [V(p)+t*s+Y*(k+u(-.04,.04))*h for k,s in ((-.5,.74),(.18,1),(.48,.77)) for t in rim]
    fs = [tuple(range(n)), tuple(reversed(range(2*n,3*n)))]
    for k in (0,n):
        fs += [(k+i,k+n+i,k+n+(i+1)%n,k+(i+1)%n) for i in range(n)]
    shape(pts,fs,c,kind)

timber, oak, trim, brick = "4f3022", "905f3e", "dcb984", "95543c"
slates = ["49545b","51585c","545a58","626467","606264","4e5052","545051"]
stone = ["958b7d","827c72","b0a393","786e63","9f9382"]
leaves = ["526c29","769034","8a9a37","436333","627f30","718638"]
petals = ["fff4dc","de6875","eb9da2","ffa722","bd343a","9573ce"]

def spray(p,r,count,c,sz,kind=LEAF):
    if PHOTO:
        if kind==LEAF:
            for i in range(max(5,round(count*.32))):
                a=u(0,tau)
                dir=V((cos(a),u(-.67,.96),sin(a)))
                side=V((-sin(a),u(-.39,.39),cos(a)))
                tip=V(p)+dir*r*u(.02,.73)
                card(tip, side*min(r*.36,sz*1.9),
                     (dir+Y*.44)*min(.69*r,sz*3.51),LEAF,
                     pick([(.004,.02,.454,.55),(.004,.516,.477,.997),(.445,.016,.849,.626)]),c)
        else:
            for i in range(max(1,count//3)):
                q=V(p)+V((u(-r,r),u(-r,r),u(-r,r)))
                a=u(0,tau)
                b=V((cos(a),.5,sin(a)))
                t=Y.cross(b)
                for j in range(5):
                    d=b*cos(j*tau/5)+t*sin(j*tau/5)
                    v=d.cross(Y)*sz*.4
                    shape([q,q+d*sz*.74+v,q+d*sz+Y*sz*.4,q+d*sz*.74-v],[(0,1,2,3)],c,BLOOM)
        return
    # Irregular sprays, with a dark interior and sunlit new growth at the tips.
    p=V(p)
    for _ in range(count):
        a=u(0,tau)
        dy=u(-1,1)
        v=V((cos(a)*sqrt(1-dy*dy),dy*.81,sin(a)*sqrt(1-dy*dy)))*u(.3,1)
        q=p+v*r
        l=u(.63,1.31)*sz
        d=V((cos(a),u(-1.44,1.28),sin(a)))*l
        b=V((-sin(a),u(-.85,.85),cos(a)))*l*.58
        shape([q-d,q+b,q+d,q-b],[(0,1,2,3)],rgb(c,u(.72,1.21)*(.91+v.y*.32)),kind)

def fir(x,z,h,near,ground):
    first=len(vertices)
    y=ground-.29
    if PHOTO:
        rod((x,y,z),(x,y+h,z),.019*h,"54402e",BARK,.016,8)
        for i in range(17 if near else 11):
            t=i/(17 if near else 11)
            r=h*(.189-.152*t)
            for j in range(9 if near else 6):
                a=i*2.4+j*tau/9+u(-.22,.22)
                d=V((cos(a),0,sin(a)))
                q=V((x,y+h*(.2+t*.786)+u(-.15,.15),z))
                along=(d+Y*(t*.52-.3))*r*u(.91,1.29)
                for tilt in (-1,1):
                    side=(Y.cross(d)+Y*tilt*.71)*r*.44
                    card(q,side,along,PINE,pick([(.387,.39,.735,.78),(.634,.421,.976,.836),(.189,.02,.49,.318)]),"385239")
        tag_tree(first,x,z)
        return
    rod((x,y,z),(x,y+h,z),.026*h,"473931",WOOD,.025,6)
    tint=pick(["294638","395441","293e35","39533b","354939","344f49"])
    for i in range(14 if near else 8):
        t=i/(14 if near else 8)
        r=h*(.185-.14*t)
        count=11 if near else 7
        for j in range(count):
            a=j*tau/count+i*2.4
            d=V((cos(a),0,sin(a)))
            b=Y.cross(d)
            p=V((x,y+h*(.19+t*.72)+u(-.04,.04)*h,z))
            q=p+d*r*u(.73,1.19)
            c=rgb(tint,u(.71,1.09)+t*.24)
            crown=p+Y*h*(.098 if near else .155)
            shape([crown,q-b*r*.28,q-Y*r*.25+d*.18,q+b*r*.28],
                  [(0,1,2),(0,2,3)],c,PINE)
            if near:
                for side in (-1,1):
                    root=crown.lerp(q,.52)
                    tip=q+b*r*side*u(.22,.49)-Y*r*u(.16,.47)
                    shape([root,tip,q],[(0,1,2)],rgb(c,u(.83,1.16)),PINE)
    tag_tree(first,x,z)

def grass_clump(p,size,edge):
    tint=pick(["869633","748937","849643","adac4d","939b3d"])
    if PHOTO:
        size*=u(1.04,1.46)
        for j in range(2):
            a=u(0,tau)
            side=V((sin(a),0,cos(a)))*size*u(.76,1.37)
            card(p,side,Y*size, TUFT,pick([(.195,.746,.476,.889),(.575,.75,.814,.876),(.198,.889,.449,.996)]),tint)
    for j in range(0 if PHOTO else 4):
        a=u(0,tau)
        d=V((sin(a),0,cos(a)))
        q=p+d*u(.016,.117)
        b=d.cross(Y)*u(.012,.034)
        shape([q-b,q+b,q+d*size*.52+Y*size*u(.56,1.28)],[(0,1,2)],rgb(tint,u(.77,1.25)),GRASS)
    if rng.random()<(.097 if edge>.81 else .015):
        q=p+Y*size*1.4
        shape([p-X*.012,p+X*.012,q],[(0,1,2)],"566923",GRASS)
        spray(q,.056,5,pick(petals),.035,STONE)

def mesh_arrays(mesh):
    n=len(mesh.vertices)
    p=np.empty(n*3,np.float32)
    mesh.vertices.foreach_get("co",p)
    p=p.reshape((-1,3))[:,[0,2,1]]
    p[:,2]*=-1
    rgba=np.empty(n*4,np.float32)
    mesh.color_attributes["Albedo"].data.foreach_get("color_srgb",rgba)
    color=rgba.reshape((-1,4))[:,:3]
    kind=np.empty(n,np.int32)
    mesh.attributes["Surface"].data.foreach_get("value",kind)
    mesh.calc_loop_triangles()
    tri=np.empty(len(mesh.loop_triangles)*3,np.int32)
    mesh.loop_triangles.foreach_get("vertices",tri)
    return p,color,kind,tri.reshape((-1,3))

def bake_contact(p,kind,tri):
    # A local voxel approximation of sky visibility, sampled at two radii.
    dims=np.array([256,96,256])
    coords=(p+np.array([16,.5,16],np.float32))*8
    def indices(pts):
        return tuple(pts.astype(np.int32).clip(0,dims-1).T)
    occ=np.zeros(dims,np.float32)
    solid=~np.isin(kind,[GRASS,LEAF,FIRE,MOUNTAIN,PATH,PINE,TUFT,FLAME,BLOOM])
    t=tri[solid[tri[:,0]]]
    a,b,c=coords[t].transpose(1,0,2)
    for i in range(9):
        for j in range(9-i):
            occ[indices(a+(b-a)*(i/8)+(c-a)*(j/8))]=1
    ao=np.ones(len(p),np.float32)
    for radius,strength in [(2,.82),(5,.91)]:
        for axis in range(3):
            v=occ.swapaxes(0,axis)
            pad=np.pad(v,((radius+1,radius),(0,0),(0,0))).cumsum(axis=0)
            v[:]=(pad[2*radius+1:]-pad[:-2*radius-1])/(2*radius+1)
        ao-=occ[indices(coords+np.array([0,1,0]))]*strength
    return ao.clip(.53,1)

def export(name,folder,blend,bind_extra=None):
    out=ROOT/"tools/out"/folder
    out.mkdir(exist_ok=True,parents=True)
    arrays=[mesh_arrays(me) for me in groups]
    p,color,kind=[np.concatenate(parts) for parts in zip(*[a[:3] for a in arrays])]
    offsets=np.cumsum([0]+[len(a[0]) for a in arrays[:-1]])
    tri=np.concatenate([a[3]+off for off,a in zip(offsets,arrays)]).astype('<u4')
    color*=(.24+.76*bake_contact(p,kind,tri))[:,None]
    # 12 bytes/vertex: 2mm units, sRGB, surface ID and signed tree center (quarter metres).
    packed=np.zeros((len(p),12),np.uint8)
    assert abs(p).max()<65.535
    packed[:,:6]=np.ascontiguousarray(np.rint(p*500).astype('<i2')).view(np.uint8).reshape(-1,6)
    packed[:,6:9]=np.rint(color*255)
    packed[:,9]=kind
    for first,last,x,z in tree_ranges:
        packed[first:last,10:12]=np.rint([4*x,4*z]).astype(np.int8).view(np.uint8)
    if card_uv:
        for i,l,t,r,b,k in card_uv:
            packed[i:i+4,6:8]=np.rint(np.array([[l,b],[r,b],[r,t],[l,t]])*255)
            packed[i:i+4,8]=k
    raw=struct.pack('<4sII',b'YRD2',len(p),tri.size)+packed.tobytes()
    raw+=bytes(-len(raw)%4)+np.diff(tri.ravel(),prepend=np.uint32(0)).astype('<u4').tobytes()
    asset=ROOT/'src/models'/(name+'.mesh.gz')
    asset.parent.mkdir(exist_ok=True)
    asset.write_bytes(gzip.compress(raw,compresslevel=6,mtime=0))
    print('Export',len(p),len(tri),asset.stat().st_size,flush=True)
    bpy.ops.object.camera_add(location=(-6,-20,9))
    cam=bpy.context.object
    cam.rotation_euler=(V((-.9,1.65,1.96))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=36
    scene.camera=cam
    bpy.ops.object.light_add(type='SUN',location=(6,-4,10))
    sun=bpy.context.object
    sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
    sun.data.energy=3
    sun.data.angle=.08
    scene.world=bpy.data.worlds.new("Valley sky")
    scene.world.color=(.38,.5,.68)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.shading.color_type='VERTEX'
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
    if PHOTO:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from farm_photo_materials import bind_materials
        bind_materials(scene, groups, packed)
    if bind_extra:
        bind_extra(groups,packed)
    if name.startswith('camp'):
        cam.location=(-1.44,-20.3,6.39)
        cam.rotation_euler=(V((0,.72,1.36))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=27
    if name.startswith('sea'):
        cam.location=(-2.05,-21.4,7.39)
        cam.rotation_euler=(V((0,-.85,2.91))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=27
    if name.startswith('cabin'):
        cam.location=(-1.2,-16.52,6.76)
        cam.rotation_euler=(V((0,2.1,3.25))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=27
    if name.startswith('garden'):
        cam.location=(-1.61,-20.21,9.62)
        cam.rotation_euler=(V((0,.45,2.37))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=27
    if name.startswith(('town','sea','cabin','garden')):
        if name.startswith('town'):
            cam.location=(-2,-17.4,5.35)
            cam.rotation_euler=(V((0,2.1,2.5))-cam.location).to_track_quat('-Z','Y').to_euler()
            cam.data.lens=27
        if PHOTO:
            bg=scene.world.node_tree.nodes.get('Background')
            for link in list(bg.inputs[0].links):
                scene.world.node_tree.links.remove(link)
            bg.inputs[0].default_value=(.54,.68,.85,1)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/blend),compress=True)
