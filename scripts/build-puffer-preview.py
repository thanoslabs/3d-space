"""Build the web-only V1.4 preview using the original 3MF and update ZIP.
Run: blender -b --python scripts/build-puffer-preview.py
Requires Blender 4.x. The input print geometry is never changed.
"""
import bpy
from pathlib import Path
import tempfile
import zipfile
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1] / 'models/puffer-snoopy'
source = root / 'source'
ns = {'m': 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'}
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
with zipfile.ZipFile(source / 'base-v1.3.3mf') as archive:
    resources = ET.fromstring(archive.read('3D/3dmodel.model')).find('m:resources', ns)
def linear(channel):
    v = int(channel, 16) / 255
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
materials = []
for base in resources.findall('m:basematerials/m:base', ns):
    color = base.attrib['displaycolor'].lstrip('#')
    rgba = (*[linear(color[i:i+2]) for i in (0, 2, 4)], 1)
    material = bpy.data.materials.new(base.attrib['name'])
    material.diffuse_color = rgba
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Roughness'].default_value = .65
    materials.append(material)
updates = {'01_red_jacket_fused': 10.1, '12_white_foot_left': 0, '12_white_foot_right': 0}
with tempfile.TemporaryDirectory() as temp, zipfile.ZipFile(source / 'v1.4-foot-update.zip') as patch:
    for elem in resources.findall('m:object', ns):
        mesh = elem.find('m:mesh', ns)
        if mesh is None:
            continue
        name = elem.attrib['name']
        if name in updates:
            file = next(i for i in patch.namelist() if i.endswith('/'+name+'.stl') or i == name+'.stl')
            stl = Path(temp) / (name + '.stl')
            stl.write_bytes(patch.read(file))
            bpy.ops.wm.stl_import(filepath=str(stl))
            obj = bpy.context.object
            obj.name = name
            obj.location.z += updates[name]
        else:
            vertices = [(float(v.get('x')), float(v.get('y')), float(v.get('z'))) for v in mesh.findall('m:vertices/m:vertex', ns)]
            faces = [(int(t.get('v1')), int(t.get('v2')), int(t.get('v3'))) for t in mesh.findall('m:triangles/m:triangle', ns)]
            data = bpy.data.meshes.new(name)
            data.from_pydata(vertices, [], faces)
            data.update()
            obj = bpy.data.objects.new(name, data)
            bpy.context.collection.objects.link(obj)
        obj.data.materials.clear()
        obj.data.materials.append(materials[int(elem.get('pindex'))])
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        # Keep curved silhouette and component colours; reduce only web geometry.
        target = 7000 if name in ('01_red_jacket_fused','05_white_head','09_green_beanie') else 2200
        count = len(obj.data.polygons)
        if count > target:
            mod = obj.modifiers.new('Web preview simplification','DECIMATE')
            mod.ratio = target / count
            bpy.ops.object.modifier_apply(modifier=mod.name)
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
        print(name, count, '->', len(obj.data.polygons), flush=True)
bpy.ops.export_scene.gltf(filepath=str(root / 'preview.glb'), export_format='GLB', export_yup=True, export_apply=True)
