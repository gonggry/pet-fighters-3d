"""Shared material rig for the game turnaround sheets. Run inside Blender 5.x."""
import bpy, pathlib, math
BASE = pathlib.Path(__file__).resolve().parent
ROOT = BASE.parent
NAMES = ['Capybara','Rabbit','Panda','Fox','Cat','Penguin','Otter','Tiger']
MATS = {}
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    s=bpy.context.scene
    s.view_settings.view_transform='Standard'
    s.world=bpy.data.worlds.new("Portrait studio")
    s.world.color=(.48,.47,.52)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='MATERIAL'
            space.shading.studio_light='studio.exr'
            space.region_3d.view_rotation=(math.sqrt(.5),math.sqrt(.5),0.,0.)
            space.region_3d.view_distance=8
            space.region_3d.view_perspective='ORTHO'
            space.region_3d.view_location=(0,0,1.4)
def material(sheet):
    if sheet in MATS:return MATS[sheet]
    m=bpy.data.materials.new('Paint' if sheet<0 else 'Turnaround '+'AB'[sheet])
    m.use_nodes=True
    tree=m.node_tree
    link=tree.links.new
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.69
    def node(name,x,y):
        n=tree.nodes.new('ShaderNode'+name)
        n.location=(x,y)
        return n
    if sheet<0:
        v=node("VertexColor",-320,200)
        v.layer_name='Paint'
        socket=v.outputs['Color']
    else:
        tex=bpy.data.images.load(str(ROOT/'src'/'art'/('roster-'+'ab'[sheet]+'.webp')))
        tex.pack()
        mix=node('MixRGB',-260,200)
        for i,name in enumerate(['Front_Back','Side']):
            uv=node("UVMap",-920,210-i*300)
            uv.uv_map=name
            t=node("TexImage",-680,210-i*300)
            t.image=tex
            t.extension='EXTEND'
            link(uv.outputs['UV'],t.inputs['Vector'])
            link(t.outputs['Color'],mix.inputs[i+1])
        mask=node("Attribute",-600,490)
        mask.attribute_name='SideMask'
        link(mask.outputs['Fac'],mix.inputs[0])
        socket=mix.outputs['Color']
    link(socket,bs.inputs['Base Color'])
    link(socket,bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value=.24
    MATS[sheet]=m
    return m
def make_mesh(name,collection,vertices,faces,sheet,coords=None,colors=None):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    if mesh.validate(verbose=True):raise ValueError('Invalid topology: '+name)
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    mesh.materials.append(material(sheet))
    if coords:
        loops=[l.vertex_index for l in mesh.loops]
        for j,key in enumerate(['Front_Back','Side']):
            uv=mesh.uv_layers.new(name=key)
            uv.data.foreach_set('uv',[u for k in loops for u in coords[k][2*j:2*j+2]])
        mask=mesh.attributes.new(name='SideMask',type='FLOAT',domain='POINT')
        mask.data.foreach_set('value',[v[4] for v in coords])
    if colors:
        attr=mesh.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
        attr.data.foreach_set('color',colors)
    return obj
def group(name):
    coll=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    return coll
def save(name):
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(BASE/name),compress=True)
