"""Shared Blender authoring helpers. Tree azimuth is packed in the atlas bytes."""
from math import cos, tau
import bpy
import numpy as np
from mathutils import Matrix, Vector


def split_objects(scene,mesh,tag,groups,names,origins,prefix):
    positions=np.empty((len(mesh.vertices),3),'f4')
    mesh.vertices.foreach_get('co',positions.ravel())
    ids=np.empty((len(groups),3),'i4')
    mesh.loops.foreach_get('vertex_index',ids.ravel())
    colors=np.empty((len(groups),3,4),'f4')
    mesh.color_attributes['Albedo'].data.foreach_get('color',colors.ravel())
    uvs=np.empty((len(groups),3,2),'f4')
    mesh.uv_layers.active.data.foreach_get('uv',uvs.ravel())
    # Image origin for the WebGL scan array is top left.
    uvs[:,:,1]=1-uvs[:,:,1]
    for group_id in np.unique(groups):
        mask=groups==group_id
        label=names.get(group_id,f'Woodland {group_id-100:03}')
        sub=bpy.data.meshes.new(label)
        unique,remap=np.unique(ids[mask],return_inverse=True)
        sub.from_pydata(positions[unique].tolist(),[],remap.reshape(-1,3).tolist())
        sub.color_attributes.new(name='Albedo',type='FLOAT_COLOR',domain='CORNER').data.foreach_set(
            'color',colors[mask].ravel())
        sub.uv_layers.new(name='Surface').data.foreach_set('uv',uvs[mask].ravel())
        slots,material=np.unique(tag[mask],return_inverse=True)
        for t in slots:sub.materials.append(bpy.data.materials[f'{prefix} finish {int(t)}'])
        sub.polygons.foreach_set('material_index',material.astype('i4').ravel())
        obj=bpy.data.objects.new(label,sub)
        scene.collection.objects.link(obj)
        if group_id==5 or (group_id>=100 and cos((group_id-100)*tau/256)>.625):
            obj.hide_render=obj.hide_viewport=True
        if group_id>=100:
            center=Vector(positions[unique].mean(axis=0))
            obj.location=center
            sub.transform(Matrix.Translation(-center))
        if group_id in origins:
            origin=origins[group_id]
            obj.location=origin
            for v in sub.vertices:v.co-=Vector(origin)
    bpy.data.meshes.remove(mesh)


def pack_scans(models,prefix,scans):
    import struct
    import tempfile
    from pathlib import Path
    photos={}
    layers={0:'Timber',2:'Lichen rock',4:'Grass',6:'Plaster',10:'Bark',14:'Leaves',15:'Needles'}
    with (models/'photo.materials').open('rb') as src,tempfile.TemporaryDirectory() as folder:
        assert src.read(4)==b'PBR1'
        for i in range(16):
            size,=struct.unpack('<I',src.read(4))
            raw=src.read(size)
            if i in scans.values():
                file=Path(folder)/(layers[i]+'.webp')
                file.write_bytes(raw)
                image=bpy.data.images.load(str(file))
                image.pack()
                image.filepath='//'+file.name
                photos[i]=image
    for tag,layer in scans.items():
        mat=bpy.data.materials[f'{prefix} finish {tag}']
        nodes=mat.node_tree.nodes
        link=mat.node_tree.links.new
        shader=nodes.get('Principled BSDF')
        tint=next(node for node in nodes if node.type=='VERTEX_COLOR')
        tint.location=(-796,195)
        tex=nodes.new('ShaderNodeTexImage')
        tex.image=photos[layer]
        tex.location=(-796,-92)
        if layer>=14:
            link(tex.outputs['Alpha'],shader.inputs['Alpha'])
            link(tex.outputs['Color'],shader.inputs['Base Color'])
        else:
            coord=nodes.new('ShaderNodeTexCoord')
            coord.location=(-1350,0)
            size=nodes.new('ShaderNodeVectorMath')
            size.operation='SCALE'
            size.inputs['Scale'].default_value=.342 if layer==4 else .68
            size.location=(-1080,0)
            link(coord.outputs['Object'],size.inputs[0])
            link(size.outputs[0],tex.inputs[0])
            tex.projection='BOX'
            tex.projection_blend=.16
            mix=nodes.new('ShaderNodeMixRGB')
            mix.location=(-357,0)
            mix.blend_type='MULTIPLY'
            mix.inputs[0].default_value=.48
            link(tint.outputs[0],mix.inputs[1])
            link(tex.outputs['Color'],mix.inputs[2])
            link(mix.outputs[0],shader.inputs['Base Color'])
