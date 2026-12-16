"""Loft 8 original glove/boot pairs in Blender; export their actual meshes + multi-view UVs.
blender -b --factory-startup --python-exit-code 9 -P blender/author.py
"""
import bpy, pathlib, sys, json, struct, base64
from math import sin, cos, pi, copysign, exp
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from studio import setup, make_mesh, group, save, BASE, ROOT, NAMES
from bmesh import new
data=json.loads((BASE/'gear-landmarks.json').read_text(encoding='utf8'))
N=32
def bezier(t): return max(0,min(1,t))**2*(3-2*max(0,min(1,t)))
def loft(id,shoe,collection):
    rows=data['boots' if shoe else 'mitts'][id]
    top,end=rows[0][0],rows[-1][0]
    h=end-top
    wx=max(p[2] for p in rows)
    wz=max(p[4] for p in rows)
    sx=([.201,.162,.218,.174,.192,.214,.187,.212][id] if shoe else 1)/wx
    sy=([.367,.412,.377,.402,.391,.354,.383,.418][id] if shoe else 2.54)/h
    sz=(.298 if shoe else 1.04)/wz
    # Rear-left island corresponds to the right mitt/boot on the front sheet.
    rear=([775,808,766,776,775,777,778,765] if shoe else [718,776,705,740,730,726,754,720])[id]
    rdy=([0,0,0,0,0,-1,-2,0] if shoe else [-2,-1,-1,-1,0,1,-1,1])[id]
    sideDy=([0,1,-1,0,0,0,0,-1] if shoe else [-1,2,0,0,-1,2,0,0])[id]
    # Add rings on both sides of cuff piping and outsole welt. The lower mitt
    # rings interpolate area, not radius, for full rounded knuckles.
    edge=rows[4 if shoe else 1][0]
    ys=set([rows[i][0]+(rows[i+1][0]-rows[i][0])*t/3 for i in range(6) for t in range(3)])
    ys.update([top+1.1,edge-1.6,edge-.3,edge+1.1,edge+2.3,end-1.7])
    if shoe:ys.add(end)
    def sample(y):
        i=next(i for i in range(6) if rows[i+1][0]>=y)
        t=(y-rows[i][0])/(rows[i+1][0]-rows[i][0])
        a,b,c,d=[rows[max(0,min(6,j))] for j in (i-1,i,i+1,i+2)]
        out=[]
        for j in range(1,5):
            if j in [2,4] and i==5 and not shoe:
                v=b[j]*(1-t)**.54
            else:
                v=b[j]+t*.5*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j])))
            out.append(v)
        return out
    vs=[];uv=[];fs=[]
    for i,y in enumerate(sorted(ys)):
        x,w,z,d=sample(y)
        py=max(top+2,min(end-4,y))
        f=(y-top)/h
        Y=(end-y)*sy-(.163 if shoe else 1)
        ridge=.052*exp(-((y-edge-1)/1.1)**2)-.026*exp(-((y-edge+1.5)/1.1)**2)
        ridge+=.036*exp(-((y-top-1)/1.1)**2)
        for j in range(N):
            theta=2*pi*j/N
            power=(.94-.25*bezier((f-.32)*2)) if shoe else .94
            u,v=(copysign(abs(a)**power,a) for a in [sin(theta),cos(theta)])
            thumb=0 if shoe else exp(-((u+.64)/.29)**2-((Y-.08)/.52)**2)
            crease=0 if shoe else exp(-((u+.39)/.11)**2-((Y-.04)/.47)**2)
            bulge=1+ridge+thumb*.07-crease*.058
            X=u*w*sx*bulge
            Z=(z-rows[3][3]+v*d*bulge)*sz+max(v,0)*thumb*.19
            if shoe:
                # Curved tongue, slight toe spring while the sole remains flat.
                Z+=.019*exp(-((f-.44)/.24)**2-(u/.56)**2)*max(v,0)
                X*=1-.085*max(0,-v)**2
            vs.append((X,-Z,Y))
            fx=(x+u*w*.86 if v>=0 else rear-u*w*.76)
            blend=1-bezier((abs(v)-.16)/(.6 if shoe else .55))
            uv.append((fx/1024,1-(py+(0 if v>=0 else rdy))/1536,(z+v*d*.87)/1024,1-(py+sideDy)/1536,blend))
            if i:
                a=(i-1)*N+j;b=(i-1)*N+(j+1)%N
                fs.append((a,a+N,b+N,b))
    # One shared vertex per pole. No overlapping zero-area fan triangles.
    total=len(vs)
    for k in range(2):
        x,z=rows[-1 if k else 0][1::2]
        vs.append((0,-(z-rows[3][3])*sz,(0 if k else h*sy)-(.163 if shoe else 1)))
        py=end-3 if k else top+2
        uv.append((x/1024,1-py/1536,z/1024,1-py/1536,1))
        for j in range(N):
            a=j;b=(j+1)%N
            fs.append((total,a,b) if not k else (total+1,b+total-N,a+total-N))
    obj=make_mesh(NAMES[id]+(' · boot' if shoe else ' · glove'),collection,vs,fs,id//4,uv)
    obj.location=((id-3.5)*1.05,0,.5 if shoe else 1.45)
    obj.scale=(1.6,)*3 if shoe else (.39,)*3
    obj['front']='-Y';obj['mirror']='X'
    mesh=obj.data
    bm=new();bm.from_mesh(mesh)
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
    assert bm.calc_volume(signed=True)>0
    bm.free()
    packed=bytearray()
    for vert,(x,y,z,w,m) in zip(mesh.vertices,uv):
        p=vert.co
        packed.extend(struct.pack('<3h4HB',*[round(v*16384) for v in (p.x,p.z,-p.y)],
                                  *[round(v*65535) for v in (x,y,z,w)],round(m*255)))
    return base64.b64encode(packed).decode()
setup()
result=[]
for id,name in enumerate(NAMES):
    coll=group(name)
    result.append([loft(id,shoe,coll) for shoe in (False,True)])
save('ai20-gear.blend')
js='// Blender lofts, generated with blender/author.py. Q14 XYZ, UNORM16 UV islands, U8 blend.\n'
js+='export const segments='+str(N)+';\nexport default '+json.dumps(result,indent=1)+';\n'
(ROOT/'src'/'blender-gear.js').write_text(js,encoding='utf8')
print('Verified 16 watertight Blender meshes; bytes:',len(js))
