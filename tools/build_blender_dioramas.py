"""Blender 5 background build. First run node tools/export_dioramas.cjs."""
import gzip
import importlib
import json
import math
from pathlib import Path
import struct
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from scenery import landscape
from scenery.model import Model, LIGHT, LEAF, GRASS, PINE, SKY, WATER

OUT = ROOT / 'tools/out/dioramas'
MODELS = ROOT / 'src/models'
SCENES = json.loads((OUT/'scenes.json').read_text())
COLORS = np.fromfile(OUT/'atlas.rgb', 'u1').reshape(16,16,16,16,3).mean(axis=(1,3)).reshape(256,3)/255


def unit_bevel(segments):
    # Reuse one Blender topology. Transform the eight corner fillets separately
    # so a long beam still has a circular section at each end.
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.2, segments=segments, profile=.5, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.normal_update()
    xyz = np.array([[v.co[:] for v in f.verts] for f in bm.faces])
    normals = np.array([f.normal[:] for f in bm.faces])
    bm.free()
    axis = abs(normals).argmax(1)
    side = 2*axis+(normals[np.arange(len(axis)),axis]<0)
    return xyz, side


TEMPLATES = [unit_bevel(i) for i in (1,2)]


def shape_boxes(boxes):
    # The six original paint slots are in +x,-x,+y,-y,+z,-z order.
    faces = boxes.reshape(-1,6,6,16)
    basis = faces[:,::2,0,3:6]
    centre = faces[:,:,:,0:3].mean(axis=(1,2))
    dims = np.linalg.norm((faces[:,::2,:,:3]-faces[:,1::2,:,:3]).mean(2),axis=2)
    tiles = faces[:,0,0,8] + 16*faces[:,0,0,9]
    small = dims.min(1)
    bevel = (small>.045) & (dims.max(1)<22) & ~np.isin(faces[:,0,0,10].round(),[16,17,18,26,27,41,42])
    cushion = np.isin(tiles,[146,149,183,188])
    fine = (small>.22) | cushion
    yield faces[~bevel].reshape(-1,3,16)
    for i,(xyz,side) in enumerate(TEMPLATES):
        mask = bevel & (fine==i)
        if not mask.any():
            continue
        size = dims[mask,None,None,:]
        corner = np.sign(xyz)*.5
        radius = np.where(cushion,small*.38,np.minimum(.074,small*.202))[mask,None,None,None]
        local = corner*size + (xyz-corner)*5*radius
        data = faces[mask][:,side]
        p = np.einsum('bfvi,bij->bfvj',local,basis[mask])+centre[mask,None,None,:]
        rel = p-data[:,:,0:1,:3]
        for col,ix in [(6,1),(7,5)]:
            vec = data[:,:,ix,:3]-data[:,:,0,:3]
            scale = (data[:,:,ix,col]-data[:,:,0,col]) / np.maximum((vec**2).sum(-1),1e-8)
            data[:,:,:3,col] = data[:,:,0:1,col]+np.einsum('bfvi,bfi->bfv',rel,vec)*scale[:,:,None]
        data[:,:,:3,:3] = p
        yield data[:,:,:3].reshape(-1,3,16)


def unit(v):
    return v/np.maximum(1e-10,np.linalg.norm(v,axis=-1,keepdims=True))


def index_rows(a):
    # Stable first-use order makes the delta stream small.
    block = np.ascontiguousarray(a).view(('V',a.dtype.itemsize*a.shape[1])).ravel()
    _, first, remap = np.unique(block,return_index=True,return_inverse=True)
    order = first.argsort()
    return first[order], order.argsort()[remap.ravel()]


def refine(tris):
    p = tris[:,:,:3]
    cross = np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
    tris = tris[np.linalg.norm(cross,axis=1)>1e-7]
    face = unit(cross[np.linalg.norm(cross,axis=1)>1e-7])
    data = tris.reshape(-1,16)
    # Smooth rounded forms across UV seams but keep different materials,
    # hard joinery, opposing faces and moving parts independent.
    keys = np.column_stack([np.rint(data[:,:3]*4000),data[:,8:12]])
    first,idx = index_rows(keys)
    n = np.repeat(face,3,axis=0)
    avg = np.zeros((len(first),3))
    np.add.at(avg,idx,n)
    smoothed = unit(avg)[idx]
    dot = (smoothed*n).sum(1)
    data[:,3:6] = np.where((dot>.805)[:,None],smoothed,n)
    return tris


def visibility(tris,moving):
    # Bake a cosine-weighted, distance-faded ambient visibility into each vertex.
    # Animated parts are never occluders. No BVH or ray tracing in the app.
    static = tris[~moving,:,:3].reshape(-1,3)
    tree = BVHTree.FromPolygons(static.tolist(),np.arange(len(static)).reshape(-1,3).tolist(),all_triangles=True)
    a = tris.reshape(-1,16)
    first,idx = index_rows(np.rint(a[:,:6]*1024))
    hidden = np.repeat(moving,3)
    count = 16
    disk = []
    for i in range(count):
        r = math.sqrt((i+.5)/count)
        disk.append((math.cos(2.4*i)*r, math.sin(2.4*i)*r, math.sqrt(1-r*r)))
    ao = np.ones(len(first))
    cast = tree.ray_cast
    for j,k in enumerate(first):
        v = a[k]
        if hidden[k] or v[11] or v[1]<-.19:
            continue
        n = Vector(v[3:6])
        u = n.orthogonal().normalized()
        w = n.cross(u)
        origin = Vector(v[:3])+n*.009
        hits = 0.
        for x,y,z in disk:
            d = cast(origin,x*u+y*w+z*n,3.6)[3]
            if d is not None:
                hits += (1-d/3.6)**2
        ao[j] = 1-.76*hits/count
    a[:,15] = ao[idx]


def save_blend(scene_id,data,indices):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    # Store editable welded geometry with face materials and baked corner data.
    if scene_id in landscape.SCENES or scene_id in ('nightferry','printshop'):
        data[data[:,9]==11,:3]*=16  # Recover metres in editable objects.
    first,remap = index_rows(data[:,:3])
    if scene_id in ('airship','laundry','bamboo','greenhouse','desert','hotspring','nightferry','deep','printshop','karst','projection','weatherstation','watermill','aurora','glowgrove','clocktower','glasshall','kiteroof'):
        # The runtime culls back faces and needs reversed triangles for sails,
        # cloth and foliage. Blender draws both sides, so keep one editable face.
        keys = np.sort(remap[indices].reshape(-1,3),axis=1)
        keep = np.unique(keys,axis=0,return_index=True)[1]
        indices = indices.reshape(-1,3)[np.sort(keep)].ravel()
    if scene_id in landscape.SCENES:
        # The runtime sky pass has no place in the editable Blender geometry.
        indices=indices.reshape(-1,3)[data[indices[::3],10]!=landscape.AIR].ravel()
    points = data[first][:,[0,2,1]]*[1,-1,1]
    mesh = bpy.data.meshes.new(scene_id)
    mesh.from_pydata(points.tolist(),[],remap[indices].reshape(-1,3).tolist())
    faces = data[indices[::3]]
    slots,ids = np.unique((faces[:,8]+16*faces[:,9]).astype(int),return_inverse=True)
    if scene_id in ('nightferry','printshop','watermill','aurora','glowgrove','clocktower','glasshall','kiteroof'):
        # Tree bearing lives in the atlas bytes. Group by finish in Blender.
        slots,ids=np.unique(faces[:,10].astype(int),return_inverse=True)
    for tile in slots:
        mat = bpy.data.materials.new(f'Surface {tile%16},{tile//16}')
        mat.diffuse_color = (*COLORS[tile]**2.2,1)
        if scene_id in ('nightferry','printshop','watermill','aurora','glowgrove','clocktower','glasshall','kiteroof'):
            mat.name={'watermill':'Mill','aurora':'Lake','glowgrove':'Grove','clocktower':'Loft','glasshall':'Hall','kiteroof':'Rooftop','printshop':'Atelier','nightferry':'Quay'}[scene_id]+f' finish {tile}'
        mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index',ids.astype('i4'))
    for name,domain,values in [('Ambient', 'CORNER', data[indices,15]),('Motion','FACE',faces[:,11]),
                               ('Finish','FACE',faces[:,10])]:
        mesh.attributes.new(name,'FLOAT',domain).data.foreach_set('value',values.astype('f4'))
    rgb = data[indices,12:15].copy()
    custom = data[indices,10]>=64
    if scene_id in ('study','pond','train','space','laundry','bamboo','greenhouse','desert','hotspring'):
        # Shared moving props store their colour in UV while in motion.
        anim = (data[indices,11] != 0) & (data[indices,10] >= 104)
        uv = data[indices[anim],6:8]
        rgb[anim] = np.column_stack((np.floor(uv[:,0]/32)/31, (uv[:,0]%32)/31, uv[:,1]))
    if scene_id == 'deep':
        rgb[np.isin(data[indices,10],[94,95])] = [.71,.92,.95]
    if scene_id == 'hotspring':
        # Steam uses the colour channel as a billboard pivot at runtime.
        rgb[data[indices,10]==94] = [.92,.96,.94]
    if scene_id == 'train':
        passing = np.isin(data[indices,11],[35,36])
        packed = rgb[passing,1]
        rgb[passing,:2] = np.column_stack((np.floor(packed/32)/31, (packed%32)/31))
    if scene_id=='glowgrove':
        rgb[np.isin(data[indices,10],[91,92,98,100])]=[1,.79,.33]
    rgb[~custom] = COLORS[(data[indices[~custom],8]+16*data[indices[~custom],9]).astype(int)]
    mesh.color_attributes.new(name='Albedo',type='FLOAT_COLOR',domain='CORNER').data.foreach_set(
        'color',np.column_stack((rgb**2.2,np.ones(len(rgb)))).astype('f4').ravel())
    for mat in mesh.materials:
        mat.use_nodes = True
        node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = 'Albedo'
        mat.node_tree.links.new(node.outputs['Color'], mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    coords = data[indices,6:8].copy()
    if scene_id=='space':
        importlib.import_module('scenery.space').planet_materials(mesh,faces,coords,MODELS)
    mesh.uv_layers.new(name='Surface').data.foreach_set('uv',coords.astype('f4').ravel())
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    mesh.normals_split_custom_set((data[indices][:,[3,5,4]]*[1,-1,1]).tolist())
    if scene_id=='space':
        importlib.import_module('scenery.space').station_objects(scene,mesh,faces)
    elif scene_id in ('nightferry','printshop','watermill','aurora','glowgrove','clocktower','glasshall','kiteroof'):
        importlib.import_module('scenery.'+scene_id).editable(scene,mesh,faces)
    elif scene_id in landscape.SCENES:
        landscape.editable(scene,mesh,faces,scene_id)
    else:
        scene.collection.objects.link(bpy.data.objects.new(scene_id,mesh))
    bpy.ops.object.camera_add(location=(0,-21,9),rotation=(math.radians(74),0,0))
    scene.camera = bpy.context.object
    scene.camera.data.lens = 28
    bpy.ops.object.light_add(type='SUN',rotation=(.42,-.63,-.14))
    bpy.context.object.data.energy = 3
    if scene_id in ('nightferry','printshop','watermill','aurora','glowgrove','clocktower','glasshall','kiteroof'):
        importlib.import_module('scenery.'+scene_id).preview_materials(scene,MODELS)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(scene_id+'.blend')),compress=True)


# Single-sided room shells stay open from the outside in orbit views. Keep
# their invisible faces out of the sun pass and the ambient visibility bake.
ROOMS = {
    'study':(-8.6,8.4,128,129), 'train':(-8.2,8.4,144,15),
    'space':(-8,8.8,152,159), 'laundry':(-8.4,8.4,163,129),
    'deep':(-8.2,8.4,152,159), 'printshop':(-8.2,8.4,177,236),
    'projection':(-9.6,8.8,181,183), 'clocktower':(-8.2,8.6,198,236),
    'glasshall':(-9.6,9,200,199),
}


def surroundings(name):
    rng = np.random.default_rng(sum(map(ord,name)))
    rand = rng.uniform
    rows = []

    def quad(a,b,c,d,tile,tag=0,reverse=False):
        verts = np.asarray([a,b,c,d])
        norm = unit(np.cross(verts[1]-verts[0],verts[3]-verts[0]))
        face = np.zeros((4,16),'f4')
        face[:,:3] = verts
        face[:,3:6] = norm
        face[:,6:8] = [[0,1],[1,1],[1,0],[0,0]]
        if tag<60:
            face[:,6:8] *= [np.linalg.norm(verts[1]-verts[0])/1.35,np.linalg.norm(verts[3]-verts[0])/1.35]
        face[:,8:11] = [tile%16,tile//16,tag]
        face[:,15] = .94
        rows.append(face[[0,1,2,0,2,3]])
        if reverse:
            face[:,3:6] *= -1
            rows.append(face[[2,1,0,3,2,0]])

    def ground(x1,x2,z1,z2,y,tile,tag=0):
        quad((x1,y,z2),(x2,y,z2),(x2,y,z1),(x1,y,z1),tile,tag)

    def spray(x,y,z,w,h,angle,layer):
        # Two crossed, sloped branches. Runtime uses the existing Poly Haven
        # scans for their cutouts and a pointed silhouette in the painted style.
        for phi in [angle,angle+1.56]:
            dx,dz = w*math.cos(phi)/2,w*math.sin(phi)/2
            ex,ez = rand(-.36,.36)*h,rand(-.36,.36)*h
            quad((x-dx,y,z-dz),(x+dx,y,z+dz),(x+dx+ex,y+h,z+dz+ez),
                 (x-dx+ex,y+h,z-dz+ez),246,layer,True)

    if name in ROOMS:
        back,h,wall,trim = ROOMS[name]
        def panel(x,y0,y1,z0,z1,tile):
            quad((x,y0,z0),(x,y1,z0),(x,y1,z1),(x,y0,z1),tile,59)
        panel(-12.97,0,h,back,10.78,wall)
        panel(-12.95,.01,1.89,back,10.78,trim)
        for y in [.11,1.86,h-.34]:
            panel(-12.93,y,y+.092,back,10.78,15 if trim==159 else 236)
        for z in np.arange(back,10,3.12):
            panel(-12.92,0,h,z,z+.18,trim)
        # Inside face of a coffered ceiling. Nothing covers the model in plan view.
        tile = 152 if name in ('space','deep') else 236 if name in ('projection','clocktower') else 237
        for z in np.arange(back,10.75,2.4):
            for start,end,mat in [(z,z+.14,trim),(z+.14,z+2.4,tile)]:
                quad((-13,h,start),(11.8,h,start),(11.8,h,end),(-13,h,end),mat,58)
    elif name=='kiteroof':
        # Lower storeys and roofs continue behind the parapet to the horizon.
        ground(-31,31,-31,11,-1.49,206,63)
        for k in range(50):
            x = -30+k*1.18
            z = rand(-20,-17)
            w,h = rand(2.1,3.2),rand(1.8,5.1)
            quad((x,-2,z),(x+w,-2,z),(x+w,h,z),(x,h,z),206,63)
            quad((x+w,-2,z),(x+w,-2,z-3),(x+w,h,z-3),(x+w,h,z),206,63,True)
            quad((x,h,z),(x+w,h,z),(x+w,h+.68,z-1),(x,h+.68,z-1),241,63)
            for y in np.arange(.5,h-.54,1.2):
                quad((x+.45,y,z+.01),(x+.84,y,z+.01),(x+.84,y+.66,z+.01),(x+.45,y+.66,z+.01),8,63)
    else:
        # The water meets both banks at their original elevation.
        banks = {
            'watermill':(-7.8,2.6,-.1,120,16,233,233),
            'aurora':(-9,2.2,-.1,189,0,191,191),
            'nightferry':(-30,-.8,-.1,169,17,240,240),
            'karst':(-15,3.6,-.1,180,16,179,179),
            'airship':(-30,-6.2,-.04,161,0,161,161),
        }
        if name in banks:
            z0,z1,y,tile,tag,top,bottom = banks[name]
            for x1,x2 in [(-31,-13),(13,31)]:
                ground(x1,x2,z0,z1,y,tile,tag)
                if z0>-29:
                    quad((x1,y,z0),(x2,y,z0),(x2,0,z0),(x1,0,z0),238,63)
                quad((x2,y,z1),(x1,y,z1),(x1,.06,z1),(x2,.06,z1),236,63)
                ground(x1,x2,z1,11,.06 if name in ('nightferry','karst') else 0,bottom)
                if z0>-29:
                    ground(x1,x2,-30,z0,0,top)
            ground(-13,13,-30,-15,y if z0==-30 else 0,tile if z0==-30 else top,tag if z0==-30 else 0)
        else:
            ground(-31,31,-31,11,-.016,{'desert':85,'bamboo':112,'weatherstation':186,
                    'glowgrove':112,'hotspring':238}.get(name,233))
        # Receding ridges with irregular silhouettes and a continuous horizon.
        if name not in ('airship','nightferry','aurora','watermill'):
            for k in range(2):
                pts = []
                for x in np.linspace(-31,31,77):
                    z = -28+7*k+rand(-1.6,1.6)+max(0,abs(x)-14)*.93
                    h = (5.9-2.4*k+2*math.sin(x*.33+2*k)+rand(.2,1.2))
                    if name=='desert':
                        h = 2.3-k+.87*math.cos(x*.38+k)+.14*math.sin(x*.9)
                    elif name=='karst':
                        h += 8
                    elif name=='weatherstation':
                        h += .4
                    if name not in ('karst','desert'):
                        h *= .54
                    pts.append((x,h,z))
                for a,b in zip(pts,pts[1:]):
                    tile = {'karst':179,'desert':85}.get(name,249+k)
                    quad((a[0],-.22,a[2]+3),(b[0],-.22,b[2]+3),b,a,tile,63)
        if name in ('bamboo','glowgrove','greenhouse'):
            for j in range(64):
                x = rand(-24,24)
                z = rand(-19,-14) if abs(x)<13.6 else rand(-16,-5.5)
                h = rand(2.8,8.6)
                if name=='glowgrove':
                    h *= 1.3
                for dx,dz in [(.095,0),(0,.095)]:
                    quad((x-dx,-.26,z-dz),(x+dx,-.26,z+dz),(x+dx*.6,h,z+dz*.6),(x-dx*.6,h,z-dz*.6),236,63,True)
                for t in [.18,.31,.44,.57,.70,.84]:
                    spray(x,h*t,z,h*(.86-t*.49),h*.49,rand(0,6),60 if name in ('bamboo','glowgrove') else 61)
        if name in ('weatherstation','glowgrove','watermill','bamboo','hotspring'):
            for j in range(460):
                x,z = rand(-13,13),rand(-9,10)
                if name=='watermill':
                    if not (2.62<z<4.25 or z<-7.83 or z>8.34):
                        continue
                elif name=='glowgrove':
                    if abs(x-.83*z-1)<2.3:
                        continue
                elif name=='bamboo':
                    if abs(x)<2.8 or (x<-5 and z>4):
                        continue
                elif name=='hotspring':
                    if abs(x)<10.6 or z>4:
                        continue
                elif abs(x)<4 and z<5:
                    continue
                h=rand(.14,.48)
                spray(x,-.017,z,h*1.54,h,rand(0,6),62)
    return np.concatenate(rows).reshape(-1,3,16)



def build(scene_id):
    src = (OUT/(scene_id+'.raw')).read_bytes()
    boxes,sheets,count = struct.unpack_from('<III',src)
    src = np.frombuffer(src,'<f4',offset=12).reshape(count//3,3,16)
    body = np.concatenate([*shape_boxes(src[:boxes*12]),src[boxes*12:len(src)-sheets//3]])
    model = Model(scene_id, body, src[len(src)-sheets//3:])
    # Missing art direction must fail the build, never silently export bare blocks.
    importlib.import_module('scenery.'+scene_id).compose(model)
    if scene_id in landscape.SCENES:
        landscape.extend(model,scene_id)
    if not model.rows:
        raise ValueError(f'{scene_id}: missing scene geometry')
    if scene_id in ('laundry','bamboo','greenhouse','desert','hotspring','deep','printshop','karst','projection','weatherstation','watermill','aurora','glowgrove','clocktower','glasshall','kiteroof'):
        model.sheets=refine(model.sheets)
        sheets=len(model.sheets)*3
    if scene_id=='nightferry':
        sheets=0
    body = refine(model.assemble())
    tag = body[:,0,10].round()
    # Water, projection screen, deep sea light shafts, animated glass and mist.
    moving = (body[:,0,11]!=0) | np.isin(tag,[6,7,8,16,17,18,20,21,26,27,32,33,34,36,41])
    tile = body[:,0,8]+16*body[:,0,9]
    moving |= np.isin(tile,[120,154,169,173,180,189])
    moving |= (tile==136) | (tile==174)
    moving |= tag==WATER
    if scene_id=='pond':
        moving |= tag==93  # water in the wooden channel
    if scene_id=='train':
        moving |= np.isin(tag,[SKY,85])  # panorama and verge scroll with the train
    if scene_id=='space':
        moving |= np.isin(tag,[78,79,83,85,86])  # planetary systems, telemetry and chart
    fine = np.isin(tag,[LIGHT, LEAF, GRASS, PINE, SKY, WATER])
    if scene_id=='space':
        fine |= np.isin(tag,[78,79,83,85,86]) | (tag>=128)
    if scene_id=='glowgrove':
        moving=(body[:,0,11]!=0) | np.isin(tag,[93,94])
        fine |= (tag>=78) | moving
    if scene_id in ('clocktower','glasshall','kiteroof'):
        moving=body[:,0,11]!=0
        fine |= (tag>=78) | moving
    if scene_id=='aurora':
        moving = (body[:,0,11]!=0) | np.isin(tag,[WATER,79,83,85])
        fine |= np.isin(tag,[72,78,80,86,88,89,90,91,92,96]) | moving
    if scene_id=='watermill':
        moving = (body[:,0,11]!=0) | np.isin(tag,[WATER,90,91])
        fine |= np.isin(tag,[72,78,79,80,81,82,86,87,88,89,93,94,95,96]) | moving
    if scene_id=='weatherstation':
        moving = (body[:,0,11]!=0) | np.isin(tag,[91,92,93])
        fine |= np.isin(tag,[78,79,80,88,95]) | moving
    if scene_id=='projection':
        moving = (body[:,0,11]!=0) | np.isin(tag,[79,84])
        fine |= np.isin(tag,[78,80,81,82,101]) | moving
    if scene_id=='karst':
        moving = (body[:,0,11]!=0) | np.isin(tag,[WATER,83,86,landscape.WATER])
        # Rock relief and waterline darkening are evaluated in the material.
        fine |= np.isin(tag,[78,79,80,81,82,94,97]) | moving
    if scene_id=='printshop':
        moving = body[:,0,11]!=0
        fine |= np.isin(tag,[78,79,84,86,87,88,89,96,97,100]) | moving
    if scene_id=='deep':
        moving = (body[:,0,11]!=0) | np.isin(tag,[97,98])
        fine |= (tag>=79) | moving
    if scene_id=='nightferry':
        moving = body[:,0,11]!=0
        fine |= np.isin(tag,[78,79,80,85,86]) | (tag>=96)
    if scene_id=='hotspring':
        moving = (body[:,0,11]==42) | np.isin(tag,[WATER,84,92,93,95,97])
        fine |= np.isin(tag,[78,79,88,89,90,91,98])
    if scene_id=='desert':
        moving = (tag==WATER) | ((tag>=88) & (tag<=96))
        fine |= np.isin(tag,[78,79,84,87])
    if scene_id=='greenhouse':
        # The reserved tile column identifies glazing bays, not animated tiles.
        moving = body[:,0,11]!=0
        fine |= np.isin(tag,[78,79,81,82,87])
    if scene_id=='bamboo':
        # Bamboo uses the two atlas nibbles for whole-plant cutaway sectors.
        moving = (body[:,0,11]!=0) | np.isin(tag,[WATER,88])
        fine |= np.isin(tag,[78,79,80,81,82,88,91,92,93])
    if scene_id=='airship':
        fine |= tag==81  # sailcloth uses its own diffuse transmission
    if scene_id == 'pond':
        # The hillside canopy, petal surfaces and willow sprays use transmitted light.
        fine |= np.isin(tag,[80,81,84,85,86,91,92]) | (tag>=128)
    if scene_id=='train':
        fine |= tag>=128
    if scene_id in landscape.SCENES or scene_id in ('nightferry','printshop'):
        fine |= body[:,0,9]==11
    visibility(body,moving|fine)
    body[fine,:,15] = .98
    # Keep broad, moving water consistently lit across the banks.
    body[np.isin(tag,[16,17,18]) | (tile==189),:,15] = .94
    surround = body[:0] if scene_id in ("study","pond","train","space","airship","laundry","bamboo","greenhouse","desert","hotspring","nightferry","deep","printshop","karst","projection","weatherstation","watermill","aurora","glowgrove","clocktower","glasshall","kiteroof") else surroundings(scene_id)
    live = np.isin(surround[:,0,10],[16,17,18]) | (surround[:,0,8]+16*surround[:,0,9]==189)
    fixed = (int((~moving).sum())+int((~live).sum()))*3
    tris = np.concatenate([body[~moving],surround[~live],body[moving],surround[live],model.sheets])
    data = tris.reshape(-1,16)
    # Distant districts use 1/64 m resolution, including the river and hills.
    # Scale uniformly after normal generation. Full precision stays on the pier.
    if scene_id in landscape.SCENES or scene_id in ('nightferry','printshop'):
        data[data[:,9]==11,:3]/=16
    assert np.isfinite(data).all() and abs(data[:,:3]).max()<32
    # 32 bytes per vertex. Positions in 1/1024 units, normalized signed
    # normals, half-float UV, tile bytes, half tag/part/pivot and signed normalized AO.
    packed = np.empty((len(data),14),'<i2')
    packed[:,:3] = np.rint(data[:,:3]*1024)
    packed[:,3:6] = np.rint(data[:,3:6]*32767)
    packed[:,6:8] = data[:,6:8].astype('<f2').view('<i2')
    packed[:,8] = data[:,8]+256*data[:,9]
    packed[:,9:14] = data[:,10:15].astype('<f2').view('<i2')
    # Store AO in an extra word; pad to four-byte alignment.
    packed = np.column_stack((packed,np.rint(data[:,15]*32767).astype('<i2'),np.zeros(len(data),'<i2')))
    first,indices = index_rows(packed)
    save_blend(scene_id,data[first],indices)
    header = struct.pack('<4sIIII',b'DIO1',len(first),len(indices),fixed,sheets)
    delta = np.diff(indices,prepend=0).astype('<i4')
    raw = header+packed[first].tobytes()+delta.tobytes()
    payload = gzip.compress(raw,compresslevel=6,mtime=0)
    (MODELS/(scene_id+'.diorama.gz')).write_bytes(payload)
    print(scene_id,len(first),len(indices)//3,len(payload),flush=True)


for name in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else SCENES):
    assert name in SCENES
    build(name)
