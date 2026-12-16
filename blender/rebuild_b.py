"""B roster rebuild: independent fitted solids in the turnaround's texel frame.
Run from project root:
  blender -b --factory-startup --python-exit-code 7 -P blender/rebuild_b.py
  ... -- --quick    # geometry only
Every column is traced independently: X on the front, D on the profile (+forward),
height is a screen row. The only art dependency is the user's original roster-b.
"""
import sys, math, json
from math import pi, sin, cos, exp, hypot, atan2, sqrt
from pathlib import Path
import bpy
from mathutils import Vector
from collections import defaultdict
import numpy as np

BASE=Path(__file__).resolve().parents[1]
OUT=BASE/'assets_b'
OUT.mkdir(exist_ok=True)
quick='--quick' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
ctx=bpy.context
scene=ctx.scene
scene.render.engine='CYCLES'
scene.cycles.samples=3
scene.cycles.use_denoising=False
scene.cycles.max_bounces=1
scene.render.resolution_x=1024
scene.render.resolution_y=1536
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.film_transparent=True
scene.render.threads_mode='FIXED'
scene.render.threads=4
ctx.preferences.filepaths.save_version=0
art=bpy.data.images.load(str(BASE/'docs'/'roster-b.png'))
art.pack()
atlas=bpy.data.materials.new('B | painted orthographic finish')
atlas.use_nodes=True
nodes=atlas.node_tree.nodes
nodes.clear()
link=atlas.node_tree.links.new
def block(kind,x,y,**props):
    n=nodes.new('ShaderNode'+kind)
    n.location=x,y
    for key,val in props.items(): setattr(n,key,val)
    return n
def mathop(op,a,b,x,y):
    n=block('Math',x,y,operation=op)
    for i,v in enumerate((a,b)):
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: link(v,n.inputs[i])
    return n.outputs[0]
def texture(key,y):
    im=block('TexImage',-160,y,image=art,interpolation='Linear',extension='EXTEND')
    link(block('UVMap',-400,y,uv_map=key).outputs[0],im.inputs[0])
    return im.outputs['Color']
def finish():
    front=texture('FrontBack',780)
    side=texture('Profile',460)
    q=block('Attribute',-1050,-290,attribute_name='Oblique').outputs['Fac']
    ray=block('NewGeometry',-1500,120).outputs['Incoming']
    obj=block('VectorTransform',-1270,120,vector_type='VECTOR',convert_from='WORLD',convert_to='OBJECT')
    link(ray,obj.inputs[0])
    sep=block('SeparateXYZ',-1050,120)
    unit=block('VectorMath',-1180,420,operation='NORMALIZE')
    link(obj.outputs[0],unit.inputs[0]);link(unit.outputs[0],sep.inputs[0])
    v=mathop('MULTIPLY',sep.outputs[0],sep.outputs[0],-865,130)
    m=block('MapRange',-690,150,interpolation_type='SMOOTHSTEP')
    link(v,m.inputs[0]); m.inputs[1].default_value=.08; m.inputs[2].default_value=.92
    h=mathop('SUBTRACT',m.outputs[0],.5,-485,130)
    # Fixed islands for surfaces absent from one photograph. For a 45-degree
    # turn, adapt oblique weights by the measured incidence on each vertex.
    s=mathop('MULTIPLY',mathop('ABSOLUTE',h,0,-315,40),2,-125,20)
    a=mathop('SUBTRACT',1,s,70,30)
    hq=mathop('ADD',mathop('MULTIPLY',q,a,240,-60),mathop('MAXIMUM',mathop('MULTIPLY',h,2,-100,-160),0,90,-160),430,-60)
    lo=mathop('GREATER_THAN',q,.001,430,-280)
    hi=mathop('GREATER_THAN',q,.999,610,-280)
    w=mathop('MAXIMUM',mathop('MULTIPLY',hq,lo,610,-60),hi,810,-30)
    mix=block('MixRGB',1030,680,blend_type='MIX')
    link(w,mix.inputs[0]);link(front,mix.inputs[1]);link(side,mix.inputs[2])
    sur=block('BsdfPrincipled',1530,680)
    sur.inputs['Roughness'].default_value=.68
    sur.inputs['Specular IOR Level'].default_value=.065
    sur.inputs['Emission Strength'].default_value=.88
    link(mix.outputs['Color'],sur.inputs['Emission Color'])
    scale=block('VectorMath',1280,640,operation='SCALE')
    scale.inputs['Scale'].default_value=.13
    link(mix.outputs['Color'],scale.inputs[0])
    link(scale.outputs[0],sur.inputs['Base Color'])
    link(sur.outputs[0],block('OutputMaterial',1820,680).inputs[0])
finish()
world=bpy.data.worlds.new('B | neutral cyclorama')
world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.71,.69,.72,1)
scene.world=world
def lamp(loc,energy,size):
    light=bpy.data.lights.new('Softbox','AREA')
    light.energy=energy;light.size=size
    ob=bpy.data.objects.new('Softbox',light)
    scene.collection.objects.link(ob);ob.location=loc
    ob.rotation_euler=(Vector((0,0,0))-ob.location).to_track_quat('-Z','Y').to_euler()
lamp((-2.8,-6,8),375,7)
lamp((3,1,7),240,6)

# Front center, floor, profile origin, rear center, top, name
SHEETS={4:(196,357,508,829,9,'Copper'),
        5:(196,721,515,831,380,'Flurry'),
        6:(198,1094,533,844,743,'Swell'),
        7:(199,1522,521,835,1118,'Amethyst')}
data=[]; parents=[]; preview=[]
def begin(i):
    global F,G,D,B,H,scale,parts,instances,pet,roster,identifier
    identifier=i
    F,G,D,B,H,nick=SHEETS[i]
    scale=2.58/(G-H)
    parts=[]
    data.append({'id':i,'parts':parts})
    pet=bpy.data.collections.new(f'{i:02d} | {nick} / masters')
    scene.collection.children.link(pet)
    parent=bpy.data.objects.new(nick+' / master',None)
    parent.empty_display_type='PLAIN_AXES'; parent.empty_display_size=.1
    pet.objects.link(parent);parents.append(parent)
    parent.location=((F-512)/100,0,(768-G)/100)
    parent.scale=(.01/scale,)*3
    instances=[parent]
    for label,px,theta in [('profile',D,pi/2),('back',B,pi)]:
        du=bpy.data.objects.new(nick+' / '+label,None)
        display.objects.link(du)
        du.location=((px-512)/100,0,(768-G)/100)
        du.scale=parent.scale; du.rotation_euler.z=theta
        instances.append(du)
    roster={}
def slotname(slot,side): return slot+('L' if side<0 else 'R')
def clip(x,a=0,b=1): return max(a,min(x,b))
def interp(y,knots):
    for (a,x),(b,z) in zip(knots,knots[1:]):
        if y<=b: return x+(z-x)*clip((y-a)/(b-a))
    return knots[-1][1]
def power(x,e): return math.copysign(abs(x)**e,x)
def bell(x,w): return exp(-((x/w)**2))
def sample(keys,steps=1):
    """Bounded centripetal samples; can turn back on itself for curls and fur."""
    for i in range(len(keys)-1):
        a,b,c,d=keys[max(0,i-1)],keys[i],keys[i+1],keys[min(i+2,len(keys)-1)]
        for k in range(steps):
            t=k/steps
            yield tuple(bi+(ci-bi)*t+t*(1-t)*((1-t)*(ci-2*bi+ai)*-.5+t*(2*ci-bi-di)*.5)
                        for ai,bi,ci,di in zip(a,b,c,d))
    yield keys[-1]

# A profile photo records the nearest glove, not the body under it. Move all
# hidden torso/hip islands to a clean, height-registered garment panel. Do
# not zero only some side weights: across a triangle, a mixed UV would still
# walk through the glove. The whole occluded solid uses the backing island.
LATERAL={
    4:[(135,56),(155,40),(178,42),(201,49),(216,54),(244,56),(261,58),(277,54)],
    5:[(516,81),(536,55),(564,58),(581,66),(608,65),(631,67),(648,63),(669,44)],
    6:[(873,50),(894,43),(922,45),(944,51),(967,56),(993,57),(1026,43)],
    7:[(1221,50),(1240,43),(1263,39),(1288,48),(1312,56),(1342,57),(1371,66),(1421,68)]}
def backing(slot,name,p,y,b):
    ax,ay,bx,by,q=p
    if slot=='torso' and name not in ('Bell, raised brass','Snowflake hood','Rolled shearling',
             'Hood cord -1','Hood cord 1','Hood toggle -1','Hood toggle 1',
             'Fluted mother-of-pearl clasp','Amethyst waist stone') or slot.startswith('leg') and (
            'shorts' in name or identifier==5):
        cx=B if ax>675 else F
        bound=interp(y,LATERAL[identifier])
        ax=cx+clip(ax-cx,-bound,bound) if identifier!=5 or not name.startswith("Round") else cx+clip(ax-cx,-69,69)
        # Oblique and side views have their own continuous backing strip,
        # outside the photographed arm. Keep zoom natural at the seams.
        depth=bx-D
        if identifier==4:
            bx=B-35+depth*.19
            if 'shorts' in name: by=min(274,y)
        elif identifier==5:
            if name.startswith('Round'):
                bx=F-18+depth*.29;by=min(666,y)
            elif slot.startswith('leg'):
                bx=B-44+depth*.19;by=clip(y,646,666)
            else:
                bx=B-38+depth*.10
        elif identifier==6:
            if name.startswith('Wetsuit'):
                bx=F-42+depth*.15;by=min(1027,y)
            else:
                bx=B-24+depth*.11
        elif identifier==7:
            if name.startswith('Quilted'):
                bx=B+depth*.32
                by=1284+max(0,y-1221)*.38 if y<1323 else y
            else:
                bx=B-31+depth*.18;by=min(1416,y)
        return ax,ay,bx,by,.12+.83*clip(q)
    if name.startswith('Thigh'):
        cut={4:282,5:648,6:1022,7:1434}[identifier]
        if y<cut:
            front_center={4:41,5:49,6:39,7:48}[identifier]
            ax=(B if b else F)+math.copysign(front_center,ax-(B if b else F))
            return ax,cut,bx,cut,q
    if name.startswith('Sleeve'):
        cut={4:190,5:569,6:940,7:1330}[identifier]
        if y>cut:
            cx=B if b else F
            ex={4:73,5:87,6:68,7:98}[identifier]
            ax=cx+math.copysign(ex+.54*(abs(ax-cx)-ex),ax-cx)
            return ax,cut,bx,cut,q
    return p


# Sample confidence is derived from the background swatch adjacent to the
# same scanline, not a global chroma key (the snow tiger has cool gray hair).
def sheet_masks():
    samples=np.empty(1536*1024*4,dtype=np.float32)
    art.pixels.foreach_get(samples)
    linear=samples.reshape(1536,1024,4)[::-1,:,:3]
    rgb=255*np.where(linear<=.0031308,linear*12.92,1.055*linear**(1/2.4)-.055)
    background=np.median(rgb[:,[8,22,651,660,1000,1018],:],axis=1)
    diff=rgb-background[:,None,:]
    delta=np.linalg.norm(diff,axis=2)
    mask=delta>25
    for floor in [357,721,1094,1522]:
        mask[floor-24:floor+5]&=(np.ptp(diff[floor-24:floor+5],axis=2)>14)|(delta[floor-24:floor+5]>95)
    solid=delta>35
    for sx,sy in [(-2,0),(2,0),(0,-2),(0,2)]:
        solid&=np.roll(mask,(sy,sx),axis=(0,1))
    return mask,solid
foreground,stable=sheet_masks()
neighbors={}
def inward(px,py):
    c,r=int(px),int(py)
    if stable[r,c]: return px,py
    if (c,r) in neighbors: return neighbors[c,r]
    for radius in [4,10,19,32]:
        left=max(0,c-radius);top=max(0,r-radius)
        ys,xs=np.nonzero(stable[top:r+radius+1,left:c+radius+1])
        xs+=left;ys+=top
        if len(xs):
            k=np.argmin((xs-c)**2+(ys-r)**2)
            neighbors[c,r]=float(xs[k]+.5),float(ys[k]+.5)
            return neighbors[c,r]
    return px,py

def put(slot,name,verts,faces,meta,project=None):
    # Texture seams exist only per loop. Each Blender object remains welded.
    tag=f'{identifier}.{slot}.{name}'
    mesh=bpy.data.meshes.new(tag)
    world=[(x*scale,(G-y)*scale,(d-D)*scale) for x,y,d in verts]
    mesh.from_pydata([(x,-z,y) for x,y,z in world],[],faces)
    mesh.update()
    if mesh.validate(): raise ValueError(tag+': invalid surface')
    obj=bpy.data.objects.new(tag,mesh)
    if slot not in roster:
        roster[slot]=[]
        for parent in instances:
            arm=bpy.data.objects.new(parent.name+' / '+slot,None)
            arm.empty_display_size=.04
            arm.parent=parent;parent.users_collection[0].objects.link(arm)
            roster[slot].append(arm)
    for j,arm in enumerate(roster[slot]):
        ob=(obj if not j else obj.copy())
        arm.users_collection[0].objects.link(ob)
        ob.parent=arm
    mesh.materials.append(atlas)
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
    a=mesh.uv_layers.new(name='FrontBack')
    b=mesh.uv_layers.new(name='Profile')
    oblique=mesh.attributes.new('Oblique','FLOAT','POINT')
    part={'slot':slot,'name':name,'xyz':[],'normal':[],'index':[],'uv':[],'profileUv':[]}
    attrs={}; tex1=[]; tex2=[]; weights=[0.]*len(verts)
    for tri in faces:
        back=sum(meta[j][1] for j in tri)<0
        for k in tri:
            key=k,back
            if key not in attrs:
                x,y,d=verts[k];u,v=meta[k]
                q=.02+.96*u*u
                p=((B-x if back else F+x),y,d,y,q)
                if project: p=project(x,y,d,back,u,v,p)
                ax,ay,bx,by,q=backing(slot,name,p,y,back)
                if name.startswith(('Mane flare','Layered nape','Pinna','Crystal pauldrons','Curved snorkel','Brass cap','Fur tip','Ribbon curl')):
                    if not foreground[int(ay),int(ax)]: ax,ay=inward(ax,ay)
                    if not foreground[int(by),int(bx)]: bx,by=inward(bx,by)
                p1=(ax/1024,1-ay/1536)
                p2=(bx/1024,1-by/1536)
                if not (0<min(*p1,*p2) and 1>max(*p1,*p2)): raise ValueError((tag,p))
                ix=len(attrs)
                attrs[key]=(ix,p1,p2)
                nx,ny,nz=mesh.vertices[k].normal
                part['xyz'].extend(world[k])
                part['normal'].extend([nx,nz,-ny])
                part['uv'].extend(p1)
                part['profileUv'].extend([*p2,q])
                weights[k]=q
            ix,p1,p2=attrs[key]
            part['index'].append(ix)
            tex1.extend(p1);tex2.extend(p2)
    a.data.foreach_set('uv',np.asarray(tex1,dtype=np.float32))
    b.data.foreach_set('uv',np.asarray(tex2,dtype=np.float32))
    oblique.data.foreach_set('value',np.asarray(weights,dtype=np.float32))
    for key in ['xyz','normal','uv','profileUv']:
        part[key]=[round(z,6) for z in part[key]]
    parts.append(part)
def solid(slot,name,sections,n,project):
    verts=[]; meta=[]; faces=[]
    for i,ring in enumerate(sections):
        for k,(point,direction) in enumerate(ring):
            verts.append(point);meta.append(direction)
            if i:
                a=(i-1)*n+k; b=(i-1)*n+(k+1)%n
                faces.extend([(a,a+n,b),(b,a+n,b+n)])
    for pos,rev in [(0,False),((len(verts)//n-1)*n,True)]:
        j=len(verts)
        verts.append(tuple(sum(z)/n for z in zip(*verts[pos:pos+n])))
        meta.append((0,0))
        for k in range(n):
            a,b=pos+k,pos+(k+1)%n
            faces.append((j,b,a) if rev else (j,a,b))
    put(slot,name,verts,faces,meta,project)
def loft(slot,name,rows,project=None,n=24,steps=1,e=1,shape=None):
    # Rows: y, center on front, half width, rear and forward profile bounds.
    def rings():
        for row in sample(rows,steps):
            y,c,w,l,r=row
            assert w>0 and r>l,(slot,name,row)
            ring=[]
            for j in range(n):
                t=2*pi*j/n
                u,v=sin(t),cos(t)
                x=c+w*power(u,e)
                d=.5*(l+r+(r-l)*power(v,e))
                point=(x,y,d) if not shape else shape(x,y,d,u,v,t,row)
                ring.append((point,(u,v)))
            yield ring
    solid(slot,name,rings(),n,project)
def sweep(slot,name,path,project=None,n=12,steps=2,axis=(1,0,0)):
    # Parallel-transport frame. Paths specify center x,y,depth, half-span and
    # transverse thickness. Construction occurs in right-handed game space.
    pts=list(sample(path,steps))
    coords=[Vector((x,-y,d)) for x,y,d,_,_ in pts]
    def rings():
        a=Vector(axis)
        for i,(x,y,d,w,h) in enumerate(pts):
            t=(coords[min(len(pts)-1,i+1)]-coords[max(i-1,0)]).normalized()
            b=t.cross(a).normalized()
            a=b.cross(t).normalized()
            ring=[]
            for k in range(n):
                f=2*pi*k/n
                u,v=sin(f),cos(f)
                cx,cy,cz=coords[i]+a*(u*max(.12,w))+b*(v*max(.12,h))
                ring.append(((cx,-cy,cz),(u,v)))
            yield ring
    solid(slot,name,rings(),n,project)
def bead(slot,name,x,y,d,rx,ry,rz,project=None,n=16,steps=8):
    rows=[]
    for i in range(steps+1):
        t=-1.49+2.98*i/steps
        rows.append((y+ry*sin(t),x,rx*cos(t),d-rz*cos(t),d+rz*cos(t)))
    loft(slot,name,rows,project,n)
def pin(fx,fy): return lambda x,y,d,b,u,v,p:(fx,fy,fx,fy,0)
def front(x,y,d,b,u,v,p): return F+x,y,d,y,0
def rear(x,y,d,b,u,v,p): return B-x,y,d,y,0
def profile(x,y,d,b,u,v,p): return d,y,d,y,1
def both(x,y,d,b,u,v,p): return F+x,y,d,y,p[-1]
def garment(x,y,d,b,u,v,p):
    return p[0],p[1],p[2],p[3],0
def wrinkles(strength):
    def bend(x,y,d,u,v,t,row):
        tension=(sin(11*t+.062*y)+.42*sin(17*t-.13*y)+.22*cos(22*t+.21*y))*strength
        return x+u*tension,y+.17*tension,d+v*tension
    return bend
display=bpy.data.collections.new('Turnaround | linked side and back')
scene.collection.children.link(display)


def face_surface(rows,eye,bulge,muzzle,yoff=0,backoff=0,ears=0):
    ex,ey,ew,eh=eye
    my,mw,mh,reach=muzzle
    def shape(x,y,d,u,v,t,row):
        if v>0:
            socket=bell(abs(x)-ex,ew*.95)*bell(y-ey,eh*.96)
            bridge=bell(x,mw)*bell(y-my,mh)
            d+=v**.85*(bulge*socket+reach*bridge)
            d+=v*1.6*bell(y-ey+eh*1.05,eh*.47)*bell(abs(x)-ex,ew*1.26)
        return x,y,d
    def uv(x,y,d,b,u,v,p):
        px=B-x*.985 if b else F+x*.993
        sy=y+yoff
        py=y+(backoff if b else 0)
        py=clip(py,rows[0][0]+(backoff if b else 0)+1.5,rows[-1][0]-1)
        if ears and b and abs(x)<15:
            py=max(py,ears)
        return px,py,d-u*u*.3,sy,p[-1]
    loft('head','Cranium + cheek pads + orbital relief',rows,uv,48,2,.95,shape)

def whiskers(start,color):
    x,y,z=start
    for s in (-1,1):
        for i,(up,length) in enumerate([(-3,44),(8,57),(21,49)]):
            yy=y+(i-1)*4
            sweep('head','Whisker %s.%s'%(s,i),[
                (x*s,yy,z,.82,.82),((x+length*.38)*s,yy-3,z+6,.69,.69),
                ((x+length*.73)*s,yy+up*.32-3,z+10,.45,.45),
                ((x+length)*s,yy+up,z+13,.12,.12)],pin(*color),6,2,axis=(0,1,0))

def twins(slot,name,keys,project=None,**opts):
    for s in (-1,1):
        mount=slot if slot in ('head','torso','tail') else slotname(slot,s)
        loft(mount,name+('.L' if s<0 else '.R'),[(y,s*x,w,l,r) for y,x,w,l,r in keys],project,**opts)
def mitt(glove,thumb,cuff,backcx,center,delta=0):
    # The thumb is tucked behind the knuckle line on the outer profile.
    def uv(x,y,d,b,u,v,p):
        s=-1 if x<0 else 1
        ax=(B-s*(backcx+(abs(x)-center)*.94) if b else F+x*.997)
        return ax,y+(delta if b else 0),d,y,p[-1]
    twins('glove','Knuckle shell',glove,uv,n=28,steps=2,e=.95)
    for s in (-1,1):
        x,y,d,rx,ry,rz=thumb
        bead(slotname('glove',s),'Curved thumb',x*s,y,d,rx,ry,rz,uv,14,8)
    twins('glove','Padded wrist band',cuff,uv,n=24,steps=2,e=.95)
def shoe(rows,ankle,toe,sole,backcx,center,sorigin,by=0):
    def uv(x,y,d,b,u,v,p):
        s=-1 if x<0 else 1
        px=B-s*(backcx+(abs(x)-center)*.92) if b else F+x
        return px,min(G-2,y+(by if b else 0)),d,min(G-2,y),p[-1]
    twins('shoe','Heel and vamp',rows,uv,n=24,steps=2,e=.72)
    twins('shoe','Padded tongue',ankle,uv,n=20,steps=2,e=.77)
    twins('shoe','Rubber toe bumper',toe,uv,n=20,steps=2,e=.82)
    twins('shoe','Split rubber sole',sole,uv,n=24,e=.68)
def limbs(arm,leg,ac=0,lc=0,backy=0):
    for slot,rows,off in [('arm',arm,ac),('leg',leg,lc)]:
        def uv(x,y,d,b,u,v,p):
            s=-1 if x<0 else 1
            return B-x-s*off if b else F+x,y+(backy if b else 0),d,y,p[-1]
        twins(slot,'Sleeve & elbow' if slot=='arm' else 'Thigh & shin',rows,uv,n=20,steps=2,e=.94)

def copper():
    begin(4)
    face_surface([(29.8,0,3,497,506),(31,0,17,491,522),(36,0,34,478,539),
        (45,0,48,461,558),(55,0,60,450,568),(69,0,72,439,576),
        (82,0,79,433,576),(95,0,86,430,576),(108,0,91,430,577),
        (118,0,87,434,577),(131,0,71,442,566),(141,0,57,454,549),
        (147,0,35,476,536),(149,0,3,498,506)],
        (29,87,14,13),3.7,(104,18,15,12),1,1)
    def ears(x,y,d,b,u,v,p):
        return (B-x*.975 if b else F+x*.994),y+(3 if b else .8),d,y-2,p[-1]
    twins('head','Pinna with flared root',[(9.4,63,1,504,512),(11,61,7,500,515),
        (17,56,15,492,520),(30,48,27,483,527),(45,48,30,475,532),
        (57,52,26,470,530),(68,54,22,468,519),(80,53,8,482,508)],ears,n=20,steps=2,e=.85)
    for s in (-1,1):
        sweep('head',f'Fur tip {s}',[(68*s,87,500,6,10),(80*s,94,492,8,12),
            (90*s,100,486,4,8),(94*s,102,478,.4,.4)],lambda x,y,d,b,u,v,p:(p[0]+(1 if b else -1)*math.copysign(9,x),y,d,y,p[-1]),10,2,axis=(0,1,0))
    whiskers((43,113,571),(184,118))
    def jacket(x,y,d,b,u,v,p):
        # Under the sleeve use side-panel weave, not a painted arm.
        a=clip(abs(x),0,48 if y>174 else 52)
        if b and y>189:return B-max(a,29),clip(y,138,226),d,y,p[-1]
        return (B if b else F)+math.copysign(a,x)*(-1 if b else 1),clip(y,138,226),d,y,p[-1]
    loft('torso','Velvet bolero and folded collar',[(131,0,34,464,550),(135,0,62,447,562),
        (139,0,68,446,564),(147,0,61,453,562),(158,0,52,462,562),
        (174,0,49,459,565),(187,0,51,456,567),(195,0,55,453,570),
        (199,0,55,453,569),(201,0,48,458,562),(211,0,49,462,559),(224,0,41,475,554)],
        jacket,32,2,.88,wrinkles(.72))
    bead('torso','Bell, raised brass',0,159,571,15,15,13,lambda x,y,d,b,u,v,p:(F+x,y,d,y,.08),20,10)
    def shorts(x,y,d,b,u,v,p):
        if b:
            return B-max(29,abs(x)),min(y,279),d,y,p[-1]
        return F+x,min(y,259+abs(x)*.64),d,y,p[-1]
    loft('torso','High waistband',[(208,0,42,465,558),(211,0,51,462,562),
        (216,0,53,462,562),(221,0,52,462,561),(228,0,55,461,563),
        (241,0,54,462,563),(257,0,47,465,556),(268,0,30,474,550),(274,0,6,498,520)],shorts,28,2,.85)
    twins('leg','Tailored shorts',[(215,30,18,467,557),(221,31,22,462,561),
        (234,33,28,460,561),(248,35,30,460,559),(261,38,31,460,556),
        (266,39,31,460,554),(273,39,28,464,553),(280,35,18,466,550),(282,27,8,499,528)],
        shorts,n=24,steps=2,e=.82,shape=wrinkles(.55))
    limbs([(145,45,6,493,519),(151,48,14,488,528),(159,54,18,482,532),
        (168,61,22,478,534),(174,65,22,478,536),(180,69,17,482,531),
        (190,75,19,485,533),(204,83,18,489,533),(218,88,15,492,526)],
        [(257,38,15,483,537),(270,40,22,476,539),(283,43,21,477,533),
        (296,49,22,478,528),(310,54,19,478,524),(323,58,14,481,523)],1,0)
    mitt([(198,94,6,491,531),(202,95,19,482,542),(214,98,25,477,549),
        (226,98,31,474,555),(244,98,32,474,557),(260,97,28,478,551),
        (273,97,19,491,540),(278,97,7,506,526),(278.7,97,3,514,518)],
        (77,238,528,12,21,19),
        [(189,92,7,495,525),(192,91,16,490,530),(198,90,24,481,539),
        (204,90,26,480,541),(209,91,25,481,540),(215,93,18,485,538)],98,97)
    shoe([(298,56,13,488,527),(304,56,23,478,531),(309,56,24,476,533),
          (315,57,22,473,536),(324,60,24,468,553),(330,61,29,466,563),
          (341,61,36,465,571),(349,61,36,466,569),(353,61,32,468,568)],
         [(292,60,5,517,526),(294,60,14,514,531),(302,60,17,514,533),
          (315,60,15,515,536),(326,60,11,527,546)],
         [(325,68,9,546,553),(328,68,18,545,560),(335,68,27,533,568),
          (343,69,30,532,571),(348,69,28,537,569)],
         [(340,62,35,465,570),(343,62,38,464,572),(353,62,38,464,572),
          (356,62,36,465,570),(357,62,32,469,566)],61,61,506)
    def tail(x,y,d,b,u,v,p):
        return B-x,clip(y+8*clip((222-y)/35),194,258),d,y-12*clip((222-y)/30),.01+.98*u*u
    sweep('tail','Ribbon curl',[(0,222,483,11,13),(0,238,466,13,14),
        (-2,247,445,15,12),(-3,242,429,15,14),(0,229,423,15,13),
        (2,215,430,15,15),(-1,204,426,16,16),(-7,198,411,17,16),
        (-11,202,397,17,16),(-14,212,394,15,15),(-15,218,393,11,9),
        (-15,222,393,4,4),(-15,223,393,.6,.6)],tail,20,3)


def flurry():
    begin(5)
    face_surface([(397,0,8,494,527),(400,0,34,482,539),(410,0,52,468,553),
        (430,0,69,451,571),(450,0,79,441,583),(473,0,86,437,592),
        (494,0,89,437,596),(507,0,83,446,595),(519,0,70,451,584),
        (529,0,49,466,564),(535,0,24,479,552),(536,0,3,495,526)],(33,470,14,15),3,(485,16,18,1))
    def tuft(x,y,d,b,u,v,p):
        return (B-x if b else F+x),max(381,y),d,max(381,y),p[-1]
    sweep('head','Wind-swept crest',[(3,403,515,17,11),(1,395,510,16,10),
        (3,389,503,12,9),(10,385,491,8,5),(17,384,482,1,1)],tuft,16,3)
    sweep('head','Second crest',[(11,404,508,9,7),(14,398,495,9,6),(24,395,479,1,1)],tuft,12,2)
    def goggles(x,y,d,b,u,v,p):
        return F+x,y,d,y,p[-1]
    for s in (-1,1):
        # Angled pads hold brass-framed lenses off the brow.
        def tilt(x,y,d,u,v,t,row):
            return x,y+(abs(x)-34)*.28,d-(abs(x)-34)*.45
        loft('head','Brass flight lens '+str(s),[
            (399,34*s,5,530,546),(403,34*s,17,529,552),(413,34*s,25,526,559),
            (425,34*s,25,528,562),(436,34*s,17,533,558),(441,34*s,4,537,547)],goggles,n=24,steps=2,e=.90,shape=tilt)
    bead('head','Bridge',0,414,560,14,8,9,goggles,12,6)
    def strap(x,y,d,b,u,v,p):
        return p[0],y,d,y,p[-1]
    def bend(x,y,d,u,v,t,row):
        return x,y-22*v,d
    loft('head','Aviator leather headband',[(434,0,72,440,555),(436,0,79,437,558),
        (447,0,82,436,564),(450,0,79,438,563)],strap,36,2,.97,bend)
    loft('head','Upper beak',[(470,0,3,585,603),(473,0,11,581,610),
        (477,0,16,581,615),(481,0,19,581,616),(484,0,18,580,599),
        (486,0,13,583,595)],both,20,2,.91)
    loft('head','Lower bill',[(481,0,12,587,597),(484,0,17,586,602),
        (493,0,14,584,605),(501,0,10,585,608),(506,0,4,588,603)],both,20,2,.92)
    def coat(x,y,d,b,u,v,p):
        w=clip(abs(x),0,64 if y<572 else 68)
        ax=(B if b else F)+math.copysign(w,x)*(-1 if b else 1)
        return ax,y,d,y,p[-1]
    loft('torso','Fleece-lined puff jacket',[(499,0,66,415,568),(503,0,92,412,581),
        (514,0,98,413,586),(525,0,92,417,592),(545,0,78,421,597),
        (557,0,73,427,601),(568,0,74,436,603),(582,0,76,430,606),
        (601,0,79,424,607),(613,0,84,421,606),(619,0,82,424,604),
        (625,0,75,436,602),(630,0,60,454,581)],coat,36,2,.90,wrinkles(.85))
    def hood(x,y,d,b,u,v,p):
        return (B-x*.93 if b else F+x*.98),y,d,y,p[-1]
    # The fur ruff follows a deep V at the zip, then rolls around the back.
    def ruff(x,y,d,u,v,t,row):
        m=(12.5*max(0,v)**5+4.5*v) if v>.0 else 9*v
        noise=.92*sin(31*t+1.3*y)+.54*sin(22*t-.49*y)
        return x+u*noise,y+m+.6*noise,d+v*noise
    loft('torso','Rolled shearling',[(491,0,87,410,579),(494,0,99,406,582),
        (503,0,106,406,588),(512,0,107,408,590),(521,0,101,412,584),
        (528,0,90,419,571)],hood,64,2,.89,ruff)
    def backhood(x,y,d,b,u,v,p):
        return B-x,y,d,y,p[-1]
    loft('torso','Snowflake hood',[(506,0,52,420,496),(518,0,81,413,503),
        (534,0,82,414,514),(551,0,67,420,503),(564,0,46,429,493),
        (571,0,25,437,477),(574,0,8,447,462)],backhood,n=28,steps=2,e=.89,shape=wrinkles(.55))
    for s in (-1,1):
        sweep('torso','Hood cord '+str(s),[(39*s,530,576,3,3),
            (39*s,543,587,3,3),(39*s,559,592,3,3)],both,10,3)
        bead('torso','Hood toggle '+str(s),39*s,557,592,7,7,5,both,12,6)
    def under(x,y,d,b,u,v,p):
        return p[0],min(y,668),d,y,p[-1]
    loft('torso','Round belly and feather saddle',[(608,0,68,442,603),(617,0,85,437,602),
        (633,0,82,435,596),(646,0,75,441,584),(657,0,65,448,572),
        (668,0,43,469,555),(672,0,17,491,536),(673,0,5,507,524)],under,32,2,.96)
    sweep('tail','Feather wedge',[(0,615,460,26,19),(0,632,450,33,19),
        (0,646,437,24,12),(0,652,420,4,2)],profile,16,3)
    limbs([(522,57,8,480,523),(527,66,18,476,534),(537,76,24,472,540),
        (549,84,26,473,543),(559,89,26,473,544),(567,93,22,474,544),
        (576,99,21,478,543),(583,102,15,481,536)],
        [(634,39,16,480,548),(644,44,24,478,551),(657,50,25,478,548),
        (666,54,24,480,545),(677,56,20,481,538),(687,57,16,485,535)],3,0)
    mitt([(564,107,8,508,528),(569,108,21,493,544),(579,109,30,484,551),
        (591,109,35,478,558),(606,110,36,477,561),(619,110,34,480,558),
        (634,110,28,488,550),(643,110,15,498,540),(645,110,6,509,533)],
        (87,603,535,14,22,17),
        [(548,94,9,500,516),(552,94,20,484,530),(560,94,23,477,542),
        (567,95,23,478,542),(574,99,19,483,537)],108,110,2)
    shoe([(664,55,11,492,524),(667,56,24,479,539),(676,56,26,477,542),
          (687,58,24,475,546),(695,59,30,474,562),(707,59,37,473,574),
          (716,59,37,475,574),(719,60,33,479,569)],
         [(659,60,7,518,532),(661,60,15,514,539),(670,60,19,514,545),
          (681,60,16,523,548),(689,61,12,532,552)],
         [(689,69,6,550,561),(693,69,18,543,568),(700,69,25,541,574),
          (706,69,30,538,576),(714,69,28,541,575)],
         [(706,60,40,472,576),(709,60,42,472,577),(718,60,42,472,577),
          (721,60,37,474,576)],60,60,510)


def swell():
    begin(6)
    face_surface([(766,0,9,516,535),(770,0,27,504,547),(779,0,47,486,574),
        (792,0,56,476,585),(802,0,60,471,591),(813,0,64,470,597),
        (825,0,68,470,599),(836,0,70,472,599),(849,0,65,477,597),
        (862,0,53,483,590),(871,0,44,488,582),(883,0,32,493,578),
        (891,0,18,511,568),(895,0,5,524,549)],
        (32,812,12,10),3.1,(820,19,12,15),1,9)
    def ears(x,y,d,b,u,v,p):
        return p[0],y+(4 if b else 0),d,y,p[-1]
    for s in (-1,1):
        bead('head','Rounded cup '+str(s),s*66,812,519,12,13,12,ears,16,8)
    whiskers((37,832,598),(155,829))
    # Prescription mask: variable arched nose bridge, projecting over the band.
    def bridge(x,y,d,u,v,t,row):
        return x,y-7*bell(x,13)*clip((y-757)/28)+.0015*x*x,d-.006*x*x-13*clip((775-y)/14)
    def mask(x,y,d,b,u,v,p):
        return F+x,clip(y,757,792),clip(d,542,552+clip((y-759)*1.3,0,29)),clip(y+2,762,790),p[-1]
    loft('head','Lagoon mask glass and gasket',[(756,0,15,550,566),(758,0,33,548,574),
        (768,0,46,532,577),(777,0,49,530,584),(786,0,47,533,584),
        (791,0,39,537,578),(792,0,25,540,571)],mask,36,2,.87,bridge)
    def strap(x,y,d,u,v,t,row):
        return x,y-32*v,d
    def strapUV(x,y,d,b,u,v,p):
        return p[0],y+(4 if b else 0),d,y,p[-1]
    loft('head','Recessed neoprene band',[(802,0,61,469,578),(804,0,64,467,580),
        (816,0,66,468,580),(819,0,63,470,577)],strapUV,36,2,.95,strap)
    bead('head','Rear clasp',0,840,469,14,11,4,lambda x,y,d,b,u,v,p:(B-x,y+4,d,y,p[-1]),16,6)
    def snorkel(x,y,d,b,u,v,p):
        return (B-x+2 if b else F+x),clip(y,748,814)+(9 if b else 0),d,y+6,0
    sweep('head','Curved snorkel',[(53,748,517,7,7),(58,756,522,8,8),
        (64,772,527,8,8),(68,792,531,8,8),(69,805,531,8,8),
        (66,814,533,8,8),(56,815,536,6,6),(49,812,538,4,4)],snorkel,n=16,steps=3)
    sweep('head','Brass cap',[(52,748,516,8,8),(53,749,517,9,9),
        (57,755,522,9,9),(58,758,523,8,8)],snorkel,n=16,steps=2)
    def body(x,y,d,b,u,v,p):
        ax=p[0]
        if b and y>977:ax=B-clip(abs(x),37,54)
        if y<973:
            ax=(B if b else F)+math.copysign(min(53,abs(x)),x)*(-1 if b else 1)
        return ax,y,d,y,p[-1]
    loft('torso','Wetsuit lining and fur belly',[(863,0,35,499,575),(875,0,46,492,577),
        (894,0,48,492,580),(918,0,48,495,582),(937,0,51,493,583),
        (953,0,54,490,584),(978,0,61,483,586),(998,0,63,479,580),
        (1011,0,61,482,571),(1021,0,48,488,563),(1030,0,27,495,554),
        (1034,0,9,507,535)],body,32,2,.95)
    def vest(x,y,d,b,u,v,p):
        return p[0],y,d,y,p[-1]
    loft('torso','Diving vest with padded shoulders',[(873,0,39,494,570),(875,0,51,492,576),
        (880,0,55,489,578),(886,0,52,489,581),(905,0,50,488,585),
        (925,0,51,486,587),(943,0,56,482,590),(968,0,61,477,589),
        (978,0,61,476,589),(984,0,58,482,586),(986,0,50,488,580)],
        vest,32,2,.88,wrinkles(.62))
    twins('torso','Rounded pocket',[(937,37,15,555,588),(939,37,19,551,591),
        (950,38,20,549,592),(968,38,19,549,591),(978,38,16,552,588),
        (981,38,12,555,582)],both,n=16,steps=2,e=.48)
    def scallop(x,y,d,u,v,t,row):
        ridge=1.8*cos(7.2*atan2(x,934-y))
        return x,y,d+ridge*max(0,v)
    loft('torso','Fluted mother-of-pearl clasp',[(894,1,5,578,588),(896,1,13,576,593),
        (906,2,22,573,599),(918,2,25,573,601),(925,2,19,579,602),
        (930,2,10,582,599),(935,2,12,581,600),(937,2,6,587,594)],both,n=40,steps=2,shape=scallop)
    limbs([(889,48,5,516,536),(895,49,12,509,548),(910,55,15,506,556),
        (920,62,17,504,552),(933,70,17,502,548),(943,78,18,498,543),
        (951,82,17,496,539),(966,86,13,501,536)],
        [(973,33,17,495,551),(987,35,24,490,560),(1008,38,25,488,560),
        (1029,43,24,488,557),(1044,50,21,492,551),(1056,54,17,495,544)],1,1)
    mitt([(944,88,6,508,535),(947,90,17,499,545),(956,92,28,490,551),
        (972,95,33,484,556),(987,96,34,483,558),(1003,96,30,487,554),
        (1014,96,22,495,546),(1020,96,12,506,535),(1021,96,5,517,526)],
        (73,984,532,12,20,18),
        [(934,87,6,507,534),(938,86,16,498,542),(946,87,24,494,546),
        (953,88,24,494,546),(958,89,19,497,541)],93,96)
    shoe([(1038,54,11,505,531),(1042,54,22,493,541),(1049,54,22,493,543),
          (1055,55,21,492,545),(1061,56,24,491,552),(1068,57,30,491,571),
          (1077,57,37,490,587),(1086,57,39,489,590),(1091,57,35,491,586)],
         [(1031,56,6,532,545),(1033,56,14,530,551),(1042,56,18,529,556),
          (1055,56,16,533,559),(1062,56,9,542,565)],
         [(1063,66,8,557,572),(1068,66,20,553,582),(1076,66,28,551,590),
          (1084,66,31,548,592),(1090,66,28,550,590)],
         [(1080,57,38,489,591),(1083,57,40,489,592),
          (1092,57,40,489,592),(1094,57,36,491,590)],55,57,526,-1)
    # Thick base, flattened hydrodynamic paddle. The heel sits clear of the
    # moving foot; the final two stations rest just above the floor.
    def paddle(x,y,d,b,u,v,p):
        return ((B-clip(x,-37,37)) if b or d<440 else (F+clip(x,-13,13))),clip(y,980,1085),d,min(y,1088),.02+.90*u*u
    sweep('tail','Continuous river paddle',[(0,986,507,29,22),(0,1002,491,35,20),
        (0,1021,481,36,23),(0,1042,465,36,26),(0,1055,445,38,23),
        (0,1065,421,42,23),(0,1070,398,43,19),(0,1075,376,41,14),
        (0,1076,362,32,11),(0,1077,357,17,6),(0,1077,356,2,1)],
        paddle,n=20,steps=3)


def amethyst():
    begin(7)
    face_surface([(1128,0,8,516,535),(1131,0,23,494,549),
        (1138,0,39,478,566),(1150,0,57,467,581),(1164,0,65,459,590),
        (1180,0,69,457,594),(1191,0,72,458,594),(1202,0,73,463,594),
        (1213,0,66,469,598),(1221,0,52,477,592),(1231,0,34,491,580),
        (1238,0,12,509,565),(1240,0,3,529,547)],(24,1180,11,10),3.4,(1199,16,11,14))
    def ears(x,y,d,b,u,v,p):
        return p[0],y+(2 if b else .8),d,y-2,p[-1]
    twins('head','Furred ears',[(1118,53,2,515,522),(1121,52,9,510,528),
        (1127,48,15,505,535),(1134,46,18,503,540),(1143,43,20,501,544),
        (1156,44,17,504,535),(1166,47,9,510,529)],ears,n=20,steps=2,e=.91)
    # Separate tapered locks create the stepped silhouette and long nape.
    def mane(x,y,d,b,u,v,p):
        xx=clip(abs(x),48,interp(y,[(1128,54),(1142,56),(1156,63),(1166,76),(1175,71),(1183,86),(1195,90),(1208,86),(1218,88),(1232,77)]))
        return (B if b else F)+math.copysign(xx,x)*(-1 if b else 1),y,d,y,p[-1]
    tufts=[
        [(43,1148,517,15,18),(57,1158,498,14,20),(70,1165,475,9,15),
         (80,1164,463,6,10),(84,1159,460,.3,.4)],
        [(49,1160,508,16,23),(64,1176,487,17,24),(81,1188,468,15,22),
         (94,1188,449,8,11),(101,1179,435,.4,.4)],
        [(54,1182,515,18,21),(66,1199,492,19,25),(80,1213,476,14,21),
         (96,1219,460,7,13),(103,1213,451,.4,.4)],
        [(46,1200,496,13,27),(59,1215,479,17,23),(76,1224,465,10,16),
         (91,1228,450,6,8),(97,1226,446,.5,.5)],
    ]
    for s in (-1,1):
        for j,curve in enumerate(tufts):
            sweep('head',f'Mane flare {s}.{j}',[(s*x,y,d,w,h) for x,y,d,w,h in curve],
                mane,12,3,axis=(0,-1,0))
    def nape(x,y,d,b,u,v,p):
        bound=interp(y,[(1130,22),(1145,48),(1160,68),(1224,77),(1240,53),
                           (1250,39),(1264,26),(1275,10),(1282,2)])
        return B-clip(x,-bound,bound),min(1276,y),d,y,p[-1]
    tailocks=[
        [(1,1155,501,33,27),(4,1182,476,37,24),(0,1215,452,32,19),
         (-3,1253,453,28,18),(1,1277,458,12,10),(1,1297,461,.6,.6)],
        [(28,1137,507,15,11),(39,1144,486,16,12),(47,1147,467,10,8),(49,1141,454,.4,.4)],
        [(32,1150,501,16,16),(45,1172,468,19,19),(53,1192,444,14,15),
         (57,1191,433,8,10),(60,1181,426,.3,.4)],
        [(26,1176,477,22,18),(40,1194,456,23,21),(48,1223,438,16,16),
         (52,1242,427,8,10),(53,1255,422,.4,.5)],
        [(21,1185,471,17,18),(31,1207,456,21,24),(34,1235,451,14,15),
         (26,1253,453,8,11),(21,1271,461,.4,.4)]
    ]
    for j,curve in enumerate(tailocks):
        for s in ((1,) if not j else (1,-1)):
            sweep('head',f'Layered nape {s}.{j}',[(s*x,y,d,w,h) for x,y,d,w,h in curve],
                nape,12 if j else 20,3)
    # Folded violet tabard and diamond shoulder plates.
    def coat(x,y,d,b,u,v,p):
        n=abs(x)
        if b and y<1280:n=max(n,clip(.58*(1282-y),0,46))
        px=B-math.copysign(n,x) if b else F+x
        return px,y,d,y,p[-1]
    loft('torso','Quilted tabard',[(1217,0,42,480,562),(1225,0,59,473,570),
        (1234,0,71,467,580),(1247,0,78,465,585),(1260,0,76,462,589),
        (1278,0,70,463,591),(1292,0,64,464,589),(1306,0,61,465,587),
        (1321,0,63,464,587),(1327,0,64,464,587),(1330,0,56,466,583),
        (1343,0,54,468,579),(1350,0,50,473,575)],
        coat,36,2,.86,wrinkles(.78))
    def brooch(x,y,d,b,u,v,p):
        return F+x,y,min(591,d),y,p[-1]
    loft('torso','Amethyst waist stone',[(1320,1,1,573,582),(1341,1,23,570,593),
        (1345,1,23,571,593),(1369,1,1,578,582)],brooch,n=8,e=.65)
    def pauldron(x,y,d,b,u,v,p):
        return B-x*.97 if b else F+x,y+(3 if b else 0),clip(d,465,571),y,p[-1]
    def arc(x,y,d,u,v,t,row):
        return x,y+.30*(abs(x)-83)+.0035*(d-514)**2,d+max(0,86-abs(x))*math.tanh(4.2*v)*1.07
    twins('arm','Crystal pauldrons',[(1230,82,10,497,531),(1236,82,26,487,544),
        (1250,83,38,473,558),(1257,83,44,465,569),(1262,83,43,464,568),
        (1271,82,39,464,566),(1282,82,26,469,557)],
        pauldron,n=12,steps=1,e=.8,shape=arc)
    def shorts(x,y,d,b,u,v,p):
        if b and y>1350:
            return B-max(18,abs(x)),min(y,1416),d,y,p[-1]
        return p[0],min(y,1397+abs(x)*.7),d,y,p[-1]
    loft('torso','Diamond belt and waist',[(1326,0,43,477,572),(1331,0,54,471,583),
        (1346,0,58,468,583),(1351,0,60,466,581),(1367,0,63,464,579),
        (1386,0,61,466,576),(1398,0,41,480,565),(1406,0,11,506,547)],shorts,32,2,.85)
    twins('leg','Split combat shorts',[(1349,32,21,476,574),(1359,34,28,472,575),
        (1375,37,33,473,575),(1391,40,36,476,572),(1404,43,36,480,570),
        (1413,43,34,481,568),(1420,42,31,482,564),(1426,37,23,486,562),
        (1430,32,10,504,546)],shorts,n=24,steps=2,e=.8,shape=wrinkles(.63))
    limbs([(1249,64,12,484,543),(1262,68,24,477,544),(1277,79,28,474,545),
        (1290,85,30,474,543),(1304,91,30,476,545),(1317,99,31,478,547),
        (1331,106,31,481,550),(1344,111,30,482,551),(1358,113,23,485,551)],
        [(1395,44,17,490,555),(1415,47,25,484,558),(1428,50,27,484,554),
        (1440,54,26,485,550),(1456,59,25,486,545),(1474,65,24,486,541),
        (1487,68,20,488,536)],0,1)
    mitt([(1331,113,6,517,540),(1335,114,21,502,561),
        (1344,117,30,492,572),(1357,119,38,485,579),(1374,120,42,483,583),
        (1392,120,41,486,581),(1409,120,34,494,572),(1420,120,22,509,558),
        (1425,120,9,520,544),(1425.6,120,4,528,538)],
        (94,1378,549,16,25,22),
        [(1318,112,9,506,534),(1321,111,22,493,546),(1329,111,30,484,556),
        (1338,111,34,482,560),(1347,113,33,485,558),(1356,115,26,490,555)],114,120,2)
    shoe([(1451,69,16,492,533),(1455,69,28,483,542),(1464,69,31,477,547),
          (1475,69,30,475,551),(1486,71,34,473,566),(1495,71,39,472,580),
          (1507,71,44,471,591),(1517,71,45,471,592),(1520,71,38,475,586)],
         [(1448,73,7,527,539),(1451,73,16,525,547),(1463,73,22,522,552),
          (1474,73,18,529,555),(1485,73,10,539,564)],
         [(1485,83,11,553,572),(1492,83,27,548,586),(1502,83,33,546,592),
          (1511,83,34,548,594),(1516,83,31,549,592)],
         [(1505,71,44,472,593),(1509,71,45,470,594),
          (1519,71,46,470,594),(1522,71,41,474,590)],66,71,511)
    def tail(x,y,d,b,u,v,p):
        center=interp(y,[(1347,0),(1381,8),(1411,15),(1433,22),(1455,30)])
        return B+clip(-x-12*clip((y-1360)/60),center-14,center+14),clip(y,1355,1471),d,y,p[-1]
    sweep('tail','Snow-stripe tail',[(0,1359,493,14,14),(-12,1378,475,16,16),
        (-22,1402,458,17,17),(-30,1423,446,17,16),(-37,1443,428,17,17),
        (-41,1454,414,18,18),(-43,1459,404,16,17),(-44,1461,395,10,11),
        (-45,1462,391,2,2)],tail,20,3)


pets=[copper,flurry,swell,amethyst]
for f in pets:
    f()
    print(identifier,len(parts),'objects',sum(len(p['xyz']) for p in parts)//3,'vertices',sum(len(p['index']) for p in parts)//3,'faces')
render=OUT/'turnaround.png'
roster_json=OUT/'roster.json'
tmp=OUT/'roster.tmp'
tmp.write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
tmp.replace(roster_json)
if not quick:
    camera=bpy.data.cameras.new('Ortho | B')
    cam=bpy.data.objects.new(camera.name,camera)
    scene.collection.objects.link(cam)
    cam.location=(0,-20,0);cam.rotation_euler=(pi/2,0,0)
    scene.camera=cam;camera.type='ORTHO';camera.ortho_scale=15.36
    for area in ctx.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='TEXTURE'
    scene.render.filepath='//turnaround.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'ai21-b.blend'),compress=True)
    scene.render.filepath=str(render)
    bpy.ops.render.render(write_still=True)
