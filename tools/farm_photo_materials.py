"""Mirror the WebGL material assignments in the editable Blender project."""
from pathlib import Path
import struct
import tempfile

import bpy
import numpy as np
from mathutils import Vector


def bind_materials(scene, meshes, vertices):
    root = Path(__file__).resolve().parents[1]
    images = []
    with (root/'src/models/photo.materials').open('rb') as stream, tempfile.TemporaryDirectory() as tmp:
        assert stream.read(4) == b'PBR1'
        for i in range(18):
            name = Path(tmp) / f'Woodland_{i:02}.webp'
            name.write_bytes(stream.read(struct.unpack('<I', stream.read(4))[0]))
            image = bpy.data.images.load(str(name))
            if i < 14 and i % 2:
                image.colorspace_settings.name = 'Non-Color'
            image.pack()
            image.filepath = '//' + name.name
            images.append(image)

    def surface(label, layer, gain=1., tint=False):
        material = bpy.data.materials.new(label)
        if bpy.app.version < (5, 0, 0):
            material.use_nodes = True
        nodes = material.node_tree.nodes
        connect = material.node_tree.links.new
        shader = nodes.get('Principled BSDF')
        def node(kind, x, y):
            n = nodes.new('ShaderNode' + kind)
            n.location = (x, y)
            return n
        tex = node('TexImage', -1020, 430)
        tex.image = images[layer]
        mix = node('MixRGB', -340, 450)
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1.
        mix.inputs[2].default_value = (gain,gain,gain,1.)
        connect(tex.outputs[0],mix.inputs[1])
        if tint:
            color = node('VertexColor',-1040,40)
            color.layer_name = 'Albedo'
            boost = node('VectorMath',-610,95)
            boost.operation = 'SCALE'
            boost.inputs['Scale'].default_value = gain
            connect(color.outputs[0],boost.inputs[0])
            connect(boost.outputs[0],mix.inputs[2])
        connect(mix.outputs[0],shader.inputs['Base Color'])
        if layer >= 14:
            connect(tex.outputs['Alpha'], shader.inputs['Alpha'])
        else:
            info = node('TexImage', -1140,-250)
            info.image = images[layer+1]
            split = node('SeparateXYZ',-812,-300)
            combine = node('CombineXYZ',-575,-355)
            combine.inputs[2].default_value = 1.
            connect(info.outputs[0],split.inputs[0])
            for i in range(2):
                connect(split.outputs[i],combine.inputs[i])
            connect(split.outputs[2],shader.inputs['Roughness'])
            normal = node('NormalMap',-340,-345)
            normal.inputs['Strength'].default_value = .8
            connect(combine.outputs[0],normal.inputs['Color'])
            connect(normal.outputs[0],shader.inputs['Normal'])
        return material

    # Surface ID -> material and world-space UV scale.
    slots = {
        0: (surface('Lichen • fieldstone',2,1.5),.84),
        1: (surface('Weathered timber',0,3.,True),1.06),
        2: (surface('Meadow',4,1.2),.34),
        3: (surface('Oak leaves',14),1.),
        6: (surface('Roof slates',12,3.3,True),.23),
        7: (surface('Fir boughs',15),1.),
        12: (surface('Grass clumps',16),1.),
        13: (surface('Tree bark',10),.65),
        16: (surface('Lime plaster',6,1.6),.62),
    }
    slots[9]=slots[19]=slots[0]
    # Fire is animated at runtime, leave its intersecting effect cards transparent.
    invisible = bpy.data.materials.new('Flame emitter • WebGL')
    if bpy.app.version < (5,0,0):
        invisible.use_nodes = True
    invisible.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=0.
    slots[14]=(invisible,1.)
    cursor=0
    for me in meshes:
        rows=vertices[cursor:cursor+len(me.vertices)]
        cursor+=len(rows)
        kinds=rows[:,9]
        starts=np.empty(len(me.polygons),np.int32)
        me.polygons.foreach_get('loop_start',starts)
        loops=np.empty(len(me.loops),np.int32)
        me.loops.foreach_get('vertex_index',loops)
        normals=np.empty(len(me.polygons)*3,np.float32)
        me.polygons.foreach_get('normal',normals)
        axes=np.argmax(abs(normals.reshape((-1,3))),axis=1)
        axes=np.repeat(axes,np.diff(np.append(starts,len(loops))))
        points=rows[:,:6].copy().view('<i2').astype(np.float32)*.002
        x,y,z=points[loops].T
        uv=np.stack([np.where(axes==0,z,x),np.where(axes==1,-z,y)],axis=1)
        indices=np.zeros(len(starts),np.int32)
        for tag,(mat,scale) in slots.items():
            if not np.any(kinds==tag):
                continue
            me.materials.append(mat)
            indices[kinds[loops[starts]]==tag]=len(me.materials)-1
            mask=kinds[loops]==tag
            if tag in (3,7,12,14):
                uv[mask]=rows[loops[mask],6:8]/255.
                uv[mask,1]=1.-uv[mask,1]
            else:
                uv[mask]*=scale
        me.polygons.foreach_set('material_index',indices)
        layer=me.uv_layers.new(name='Scan UV')
        layer.uv.foreach_set('vector',np.ascontiguousarray(uv,np.float32).ravel())
        me.update()

    if bpy.app.version < (5,0,0):
        scene.world.use_nodes=True
    world=scene.world.node_tree
    env=world.nodes.new('ShaderNodeTexEnvironment')
    env.image=images[17]
    env.location=(-610,165)
    world.links.new(env.outputs[0],world.nodes.get('Background').inputs[0])
    scene.camera.location=(-4.49,-17.46,4.47)
    scene.camera.rotation_euler=(Vector((-1.23,1.54,2.08))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=27.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.shading.type='MATERIAL'
