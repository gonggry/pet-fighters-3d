"""Blender static model sheet. Build after 'node blender/capture.mjs'."""
import bpy,sys,json,math,pathlib
from mathutils import Vector
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from studio import setup, group, make_mesh, save, ROOT, NAMES
setup()
scene=bpy.context.scene
for id,label in enumerate(NAMES):
    coll=group(f'{id+1:02d} · {label}')
    control=bpy.data.objects.new(label,None)
    coll.objects.link(control)
    control.location=((id%4-1.5)*3.5,0,(1-id//4)*3.42)
    parts=json.loads((ROOT/'.qa'/'ai19-blender'/f'pose-{id}.json').read_text(encoding='utf8'))
    for p in parts:
        name=label+' · '+p['name']
        mesh=make_mesh(name,coll,p['vertices'],p['faces'],id//2//2 if p['coords'] else -1,p['coords'],p['colors'])
        mesh.parent=control
        if p['normals']:mesh.data.normals_split_custom_set_from_vertices(p['normals'])
    print(label,len(parts),'parts',flush=True)
rig=group('Studio')
def focus(o,location):
    o.location=location
    o.rotation_euler=(Vector((0,0,3.2))-o.location).to_track_quat('-Z','Y').to_euler()
camera=bpy.data.cameras.new('Portrait')
camera.type='ORTHO'
camera.ortho_scale=14.2
scene.camera=bpy.data.objects.new('Front · eight neutral poses',camera)
rig.objects.link(scene.camera)
focus(scene.camera,(0,-18,3.2))
for name,location,power,size,color in [('Key',(-2,-6,9),620,9,(1,.92,.86)),('Fill',(6,-6,5),310,8,(.88,.92,1)),('Rim',(0,3,7),480,8,(1,.85,.75))]:
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.size=size
    data.color=color
    light=bpy.data.objects.new(name,data)
    rig.objects.link(light)
    focus(light,location)
scene.render.resolution_x=2304
scene.render.resolution_y=1152
scene.render.resolution_percentage=100
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        region=area.spaces.active.region_3d
        region.view_distance=9
        region.view_location=(0,0,3.2)
        region.view_perspective='CAMERA'
scene['pose']='Neutral menu pose · static editable study only. Runtime animation remains in src/motion.js.'
save('ai20-roster.blend')
print('Blender assembled',len(bpy.data.meshes),'meshes,',sum(len(m.vertices) for m in bpy.data.meshes),'vertices.',flush=True)
