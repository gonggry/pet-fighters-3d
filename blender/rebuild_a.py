"""AI21, team A. Original section lofts in landmark / pixel space.
Run: blender -b --factory-startup --python-exit-code 7 -P blender/rebuild_a.py
Optional after -- : data (only JSON), views (also Cycles comparisons).
No geometry imported. Front / independent profile / reverse art are UV channels.
The four characters have separate centerlines, depth envelopes and joint pivots.
"""
import bpy, math, json, sys
from pathlib import Path
from math import sin,cos,pi,sqrt,atan2
from mathutils import Vector
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets_a'
OUT.mkdir(exist_ok=True)
DATA='data' in sys.argv
ROSTER=[]
WIDTH,HEIGHT=1024,1536
def start(i,front,side,back,floor,s):
    global fid,fx,sx,bx,ground,scale,model
    fid,fx,sx,bx,ground,scale=i,front,side,back,floor,s
    model=dict(id=i,parts=[])
    ROSTER.append(model)

def sat(t): return min(1.,max(0.,t))
def sm(t):
    t=sat(t)
    return t*t*(3-2*t)
def smooth(rows,sub=2):
    """Shape-preserving cubic interpolation along the authored sections."""
    a=np.array(rows,dtype=float)
    d=a[1:]-a[:-1]
    m=np.zeros_like(a)
    m[0],m[-1]=d[0],d[-1]
    m[1:-1]=np.where(d[1:]*d[:-1]>0,2*d[1:]*d[:-1]/np.where(abs(d[1:]+d[:-1])<1e-8,1,d[1:]+d[:-1]),0.)
    out=[]
    for i in range(len(d)):
        for k in range(sub):
            t=k/sub
            out.append((a[i]+sm(t)*d[i]+t*(1-t)*((1-t)*m[i]-t*m[i+1])).tolist())
    return out+[a[-1].tolist()]
def powS(x,p):return math.copysign(abs(x)**p,x)
def point(x,y,z):
    return [(x-fx)*scale,(ground-y)*scale,(z-sx)*scale]

def seam(part,points,t,idx):
    """Accumulate welded area normals before separating front vs. back UV islands."""
    p=np.array(points)
    f=np.array(idx,dtype=int).reshape(-1,3)
    normals=np.zeros_like(p)
    a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]
    n=np.cross(b-a,c-a)
    # Weld coincident boundary loops for continuous shading.
    _,where=np.unique(np.round(p,7),axis=0,return_inverse=True)
    where=where.reshape(-1)
    for j in range(3):np.add.at(normals,where[f[:,j]],n)
    normals=normals[where]
    norms=np.maximum(1e-10,np.linalg.norm(normals,axis=1))
    normals/=norms[:,None]
    def raw(arr):return np.round(arr,6).ravel().tolist()
    uv=np.array(t)
    part.update(xyz=raw(p),normal=raw(normals),index=idx,
        uv=raw(np.column_stack((uv[:,0]/WIDTH,1-uv[:,1]/HEIGHT))),
        profileUv=raw(np.column_stack((uv[:,2]/WIDTH,1-uv[:,3]/HEIGHT,uv[:,4]))))
    model['parts'].append(part)

def surface(slot,name,rows,fn,n=20,sub=2,flip=False):
    """Parametric closed volume; two independent UV half shells, closed poles."""
    assert n%2==0
    pos=[];tex=[];idx=[]
    rows=smooth(rows,sub)
    stride=n//2+1
    for is_back in (False,True):
        st=len(pos)
        for i,row in enumerate(rows):
            for j in range(stride):
                theta=(is_back-.5)*pi+j*2*pi/n
                sn,co=sin(theta),cos(theta)
                if abs(sn)<1e-9:sn=0.
                if abs(co)<1e-9:co=0.
                pt,uv=fn(row,i,rows,sn,co,is_back)
                pos.append(pt)
                tex.append(uv)
                if i>0 and j>0:
                    k=len(pos)-1;a=k-stride-1
                    idx.extend((a,k-1,k,a,k,a+1))
        for offset,rev in [(0,False),((len(rows)-1)*stride,True)]:
            k=st+offset
            for j in range(1,stride-1):
                idx.extend((k,k+j+1,k+j) if rev else (k,k+j,k+j+1))
    if flip:
        idx=[v for i in range(0,len(idx),3) for v in (idx[i],idx[i+2],idx[i+1])]
    seam(dict(slot=slot,name=name),pos,tex,idx)

def proj(v,lo,hi,edge):
    r=(hi-lo)*.5
    a=min(1.,edge/max(1.,abs(r)))
    return lo+r+v*r*(1-a*abs(v)**5)
def hf(u,z):
    return .015+.97*sm((abs(u)-.602)/.385)

def limit(x,a,b):return min(b,max(a,x))
def smoothLimit(x,center,width):
    """Preserve the middle and compress just the hidden, outer centimetres."""
    d=abs(x-center);k=width*.78
    if d<=k:return x
    return center+math.copysign(k+(width-k)*math.tanh((d-k)/(width-k)),x-center)
def reline(slot,name,x,y,z,tu,ty,su,sy,bu,by,q,s):
    """Reupholster occluded faces: the paintings show a *posed* shadow of
    each arm, glove and tail across the flank. Project continuous matching
    fabric on those faces instead, so they remain clean when a joint lifts."""
    if fid==0:
        if name in ('Capy.Varsity','Capy.RibHem','Capy.Collar','Capy.Haunch'):
            front=63+11*sm((ty-193)/36)
            rear=69+9*sm((by-195)/38)
            tu=smoothLimit(tu,fx,front);bu=smoothLimit(bu,bx,rear)
            # Underarms and belly borrow the unoccluded jacket and stripe
            # on the back, preserving distinct fabric rows through the hem.
            su=bx+(su-502)*.68
            sy=min(297,sy-14*sm((sy-217)/29))
            if name=='Capy.Haunch':
                su=smoothLimit(su,bx,44)
                sy=limit(sy,232,290)
                tu=smoothLimit(tu,fx,66)
            if name=='Capy.RibHem':sy=sy-1
        if name=='Capy.Auricle':
            tu=fx+(tu-fx)*.98;ty=min(ty,62)
            sy=min(sy,72)
        if name=='Capy.HighTop':
            tu=smoothLimit(tu,fx,95)
            ty=max(ty,298)
        if name=='Capy.Sleeve':
            su=limit(su,459,527);sy=limit(sy,161,210)
    if fid==1:
        if name in ('Moon.Kimono','Moon.Obi','Moon.Collar','Moon.UnderLayer','Moon.FoldedHem'):
            u=sm((ty-590)/50)
            tu=smoothLimit(tu,fx,30+13*u)
            bu=smoothLimit(bu,bx,30+15*u)
            su=bx+(su-520)*(.52+u*.22)
            sy=limit(sy,545,678)
            if name.startswith('Moon.Under') or name=='Moon.FoldedHem':
                # The round pompom on the back moves independently.
                su=811+(su-846)*.18;sy=limit(sy,617,679)
                bu=bx+s*(31+.16*abs(bu-bx))
            if name=='Moon.Kimono':
                # The pom sits over the skirt too. From the lower sash down,
                # sample a continuous side pleat clear of its silhouette.
                w=sm((by-601)/15)
                bu=(1-w)*bu+w*(811+(bu-bx)*.096)
                su=bx+(.17*(su-bx)-33)*sm((sy-575)/45)
                su=limit(su,809,858)
                sy=max(sy,547)
        if name=='Moon.Cuff':
            bu=bx-s*(74+(abs(bu-bx)-74)*.68);by=limit(by,617,635)
        if name=='Moon.WristWrap':
            bu=bx-s*(64+(abs(bu-bx)-64)*.65);by=limit(by,607,624)
        if name=='Moon.Brow':
            by=max(by,461)
        if name=='Moon.Knot':
            su=limit(su,553,561)
        if name=='Moon.LongEar':by=max(by,380)
    if fid==2:
        if name in ('Tuán.MartialTunic','Tuán.FoldedSash','Tuán.PantsSeat','Tuán.Pants'):
            u=sm((ty-886)/78)
            tu=smoothLimit(tu,fx,50+33*u)
            bu=smoothLimit(bu,bx,49+33*u)
            su=bx+(su-512)*(.57+.18*u)
            if name in ('Tuán.Pants','Tuán.PantsSeat'):
                su=bx-44+(su-bx)*.42
                sy=limit(sy,997,1069)
                su=bx+45+(su-(bx-44))*.45
            if name=='Tuán.FoldedSash':sy=limit(sy,972,995)
            if name=='Tuán.MartialTunic':
                # Gold piping is part of the front shoulder seam. Do not
                # stretch it into the armpit when the shoulder rises.
                tu=smoothLimit(tu,fx,49+33*sm((ty-912)/53))
                bu=smoothLimit(bu,bx,47+33*sm((by-915)/53))
                su=smoothLimit(su,bx,49+27*sm((sy-910)/51))
        if name in ('Tuán.Cuff','Tuán.Glove','Tuán.Thumb'):
            bu=bx-s*(abs(bu-bx)*.95)
        if name=='Tuán.Ear':
            bu=bx-s*(43+(abs(bu-bx)-43)*.84)
            by=max(786,by);sy=max(782,sy)
        if name=='Tuán.PaddedSleeve':
            su=limit(su,453,514);sy=limit(sy,919,963)
            tu=fx-s*(113+(abs(tu-fx)-113)*.33);ty=limit(ty,926,960)
            bu=bx+s*(113+(abs(bu-bx)-113)*.33);by=limit(by,926,960)
        if name=='Tuán.Shin':
            su=limit(su,465,529);sy=max(1077,sy)
        if name=='Tuán.Pom':
            bu=411+(bu-bx)*.53;by=1001+(by-1001)*.68;tu=bu;ty=by
    if fid==3:
        if name in ('Fi.Tunic','Fi.Sash','Fi.Trouser','Fi.Shin','Fi.Runner','Fi.Sole'):
            if name in ('Fi.Tunic','Fi.Sash'):
                tu=smoothLimit(tu,fx,28);bu=smoothLimit(bu,bx,24)
                su=bx+(su-517)*.58;sy=min(sy,1359)
                by=min(by,1361)
            if name=='Fi.Trouser':
                # Rear right leg is entirely hidden by the tail in the sheet.
                # Mirror the uncovered dark left pant leg, not the occluder.
                bu=781+(abs(bu-bx)-36)*.35
                by=limit(by,1377,1450)
                su=780+(su-521)*.21;sy=limit(sy,1396,1448)
                tu=fx-s*limit(abs(tu-fx),11,45)
                if ty>1439:tu=fx-s*limit(abs(tu-fx),17,41)
            if name in ('Fi.Shin','Fi.Runner','Fi.Sole'):
                bu=819-abs(bu-bx)-5
                bu=limit(bu,749,802)
                if name=='Fi.Shin':bu=785+(bu-785)*.6
        if name in ('Fi.Sleeve','Fi.ArmBand','Fi.Cuff','Fi.Glove','Fi.Thumb'):
            bu=bx-s*(abs(bu-bx)*.90)
            if name=='Fi.Sleeve':bu=bx-s*(43+(abs(bu-bx)-43)*.6)
            if name=='Fi.ArmBand':bu=bx-s*(53+(abs(bu-bx)-53)*.7)
            if name in ('Fi.Cuff','Fi.Glove','Fi.Thumb'):
                bu=819-abs(bu-bx)
                bu=limit(bu,725,759)
        if name=='Fi.Plume':
            tu=limit(tu,237,307)
            if ty<1423:tu=max(tu,259)
            tu=min(tu,301-max(0,1394-ty)*.97)
            by=limit(by,1387,1488)
            bu=limit(bu,858,930+26*sm((by-1387)/35))
            if by>1465:bu=max(bu,868)
            if ty>1430:tu=max(231,tu)
            if sy>1450:
                su=max(su,376+(sy-1450)*.99-15)
                su=min(su,447-max(0,sy-1470)*.24)
    return tu,ty,su,sy,bu,by,q

def loft(slot,name,rows,*,pair=False,shape=.96,n=20,sub=2,edge=1.65,
         detail=None,weight=None,flat=False,reverse=False):
    """row: y,front_left/right,profile_back/tip,[rear_left/right],[profile_y,rear_y].
    For symmetric pairs, author the viewer's LEFT component. Rear bounds are
    right of the rear center axis (the same physical component)."""
    full=[]
    for r in rows:
        y,l,h,a,b=r[:5]
        rl,rh=r[5:7] if len(r)>=7 else (bx+fx-h,bx+fx-l)
        sy,by=r[7:9] if len(r)>=9 else (y,y)
        assert h>l and b>a and rh>rl, (name,r)
        full.append([y,l,h,a,b,rl,rh,sy,by])
    for s in ((1,-1) if pair else (1,)):
        suffix=('L' if s==1 else 'R') if pair else ''
        slotname=slot+suffix if pair and slot in ('arm','leg','shoe','glove') else slot
        def sample(row,i,all,u,w,back):
            y,l,h,a,b,rl,rh,sy,by=row
            hz=shape if type(shape) is tuple else (shape,shape)
            uu=powS(u,hz[0]);vv=powS(w,hz[1])
            x=(l+h)*.5+(h-l)*.5*uu
            z=(a+b)*.5+(b-a)*.5*vv
            tu=proj(uu,l,h,edge)
            bu=proj(-uu,rl,rh,edge)
            if s==-1:
                x=2*fx-x;tu=2*fx-tu;bu=2*bx-bu
            su=proj(vv,a,b,edge)
            fty,sty,bty=y,sy,by
            if i==0 or i==len(all)-1:
                r=all[1 if i==0 else -2]
                fty+=.54*(r[0]-y);sty+=.54*(r[7]-sy);bty+=.54*(r[8]-by)
            mask=hf(u,w)
            if weight is not None:mask=weight(x,y,z,u,w)
            if detail is not None:
                x,y,z,tu,fty,su,sty,bu,bty,mask=detail(x,y,z,tu,fty,su,sty,bu,bty,mask,s)
            if name=='Tuán.Pauldron':
                # The inner bevel overlaps the finished undersleeve seam.
                x+=s*11*sm((107-abs(x-fx))/45)
            tu,fty,su,sty,bu,bty,mask=reline(slot,name,x,y,z,tu,fty,su,sty,bu,bty,mask,s)
            if flat:mask=0;bu,bty=tu,fty
            uv=(bu,bty) if back else (tu,fty)
            if reverse:uv=(tu,fty)
            return point(x,y,z),(*uv,su,sty,mask)
        surface(slotname,name+suffix,full,sample,n,sub,flip=s==-1)

def ball(slot,name,x,y,z,w,h,d,**opts):
    n=opts.setdefault('n',14)
    opts.setdefault('sub',1)
    rows=[]
    levels=opts.pop('levels',max(7,n//2))
    for j in range(levels+1):
        t=pi*(.008+.984*j/levels)
        rows.append([y-h*cos(t),x-w*sin(t),x+w*sin(t),z-d*sin(t),z+d*sin(t)])
    loft(slot,name,rows,**opts)

def sweep(slot,name,path,*,pair=False,n=10,sub=3,edge=.75,
          side=False,back=False,backshift=(0.,0.),profile=None,fix=None):
    """Swept varying-width tubes in the xy plane with a separate z radius.
    x,y,z,half-width,half-depth. Supports round, leaf or ribbon contours."""
    for s in ((1,-1) if pair else (1,)):
        suffix=('L' if s==1 else 'R') if pair else ''
        slotname=slot+suffix if pair and slot in ('arm','leg','shoe','glove') else slot
        def sample(row,i,all,u,v,rear):
            x,y,z,r,d=row[:5]
            before,after=all[max(0,i-1)],all[min(len(all)-1,i+1)]
            ang=atan2(after[1]-before[1],after[0]-before[0])
            c=sin(ang);sn=-cos(ang)
            px=fx+s*(x+c*r*u-fx);py=y+sn*r*u;pz=z+v*d
            tr=max(.1,r-min(edge,r*.35)*abs(u)**4)
            tx=fx+s*(x+c*tr*u-fx);ty=y+sn*tr*u
            sxuv=z+v*max(.1,d-edge*abs(v)**4);syuv=py
            if profile:sxuv,syuv=profile(sxuv,syuv,x,y,z)
            if back:
                tx=bx+fx-tx+backshift[0];ty+=backshift[1]
            if fix:tx,ty=fix(tx,ty)
            mask=1. if side=='only' else hf(u,v) if side else 0.
            return point(px,py,pz),(tx,ty,sxuv,syuv,mask)
        surface(slotname,name+suffix,path,sample,n,sub,flip=s==-1)
def ridge(x,c,w):
    return math.exp(-((x-c)/w)**2)
def face(x,y,z,tu,ty,su,sy,bu,by,q,s):
    # Relief of sockets and muzzle is continuous with the head, not an inset quad.
    side=abs(x-fx)
    eyeX,eyeY,axis,eyeW,eyeH,muzzleY,muzzleW,muzzleH,protrusion=[
        (55,79,520,9,14,107,39,32,18),(24.5,498,524,10,12,518,21,13,7),
        (24,831,504,9,11,848,22,15,10),(24,1237,522,11,11,1253,21,10,13)
    ][fid]
    f=sat((z-axis)/24.)
    socket=ridge(side,eyeX,eyeW)*ridge(y,eyeY,eyeH)
    brow=ridge(side,eyeX,eyeW*1.2)*ridge(y,eyeY-eyeH,6)
    muzzle=ridge(side,0,muzzleW)*ridge(y,muzzleY,muzzleH)
    dz=f*(brow*2.7-socket*1.8+protrusion*muzzle)
    z+=dz;su+=dz
    q=max(.016,q*(1-.87*socket))
    return x,y,z,tu,ty,su,sy,bu,by,q

def capy():
    start(0,196,502,829,353,.00742)
    loft('head','Capy.Head',[
        [46.5,184,208,487,510],[49,160,232,474,532],[57,145,248,463,562],
        [68,136,256,457,588],[80,130,262,448,601],[92,122,270,442,601],
        [109,113,279,436,599],[126,109,282,434,600],[136,112,279,438,597],
        [145,120,272,451,593],[153,139,252,468,585],[159,158,234,480,552],
        [163,187,205,495,515]],detail=face,n=44,sub=2,shape=(.98,.9))
    loft('head','Capy.Auricle',[
        [39.5,140,144,466,472],[43,134,149,458,478],[52,130,156,454,483],
        [63,130,157,456,483],[74,136,149,463,487],[78,140,145,476,482]],
        n=18,pair=True)
    ball('head','Capy.Mandarin',196,36.5,504,26.5,18.7,25.7,n=24)
    sweep('head','Capy.Pedicel',[(196,21,501,2,2),(198,15,500,2.2,2),(197,10,499,2.8,2)],n=8)
    sweep('head','Capy.Leaf',[(199,16,500,1.4,1.1),(214,15,478,4.7,3.3),(228,20,463,5,4),(241,26,450,.45,.3)],n=12,side=True,profile=lambda su,sy,*p:(su,sy+max(0,500-su)*.21))
    loft('head','Capy.Incisor',[
        [136,184,196,590,601],[143,185,196,592,602],[151,186,196,592,598],[153.5,188,195.7,594,597]],
        pair=True,n=12,shape=.6)
    # Thin projecting tufts continue the silhouette rather than painting over the background.
    for i,(y,h,tip,dy) in enumerate([(109,101,81,5),(118,114,79,10),(124,121,100,18)]):
        sweep('head','Capy.Whisker'+str(i),[(154,y,582,.53,.53),(113,h,582,.42,.42),(tip,h+dy,579,.14,.14)],n=6,pair=True,fix=lambda x,y:(157,110))
    loft('torso','Capy.Haunch',[
        [207,153,239,449,537],[228,125,267,424,562],[253,115,277,418,573],
        [281,126,266,435,560],[294,141,251,451,545],[303,167,225,476,528],[306.5,190,202,492,506]],
        n=28,shape=.9)
    loft('torso','Capy.Varsity',[
        [137,156,236,443,516],[148,122,271,436,538],[161,120,272,433,554],
        [185,125,267,423,569],[208,117,275,410,580],[219,111,281,412,582],
        [228,108,284,417,584],[241,109,283,414,584],[250,113,279,420,579],
        [263,123,269,438,546]],n=32,shape=.88)
    loft('torso','Capy.RibHem',[
        [235,114,278,414,581,747,911],[242,109,283,412,584,740,918],
        [254,111,281,414,582,744,914],[268,113,279,426,578,746,912],[272,125,267,454,569,757,901]],
        shape=.8,n=32)
    loft('torso','Capy.Collar',[
        [142,127,265,435,551,756,902],[150,117,275,431,559,751,907],
        [159,119,273,433,563,751,907],[170,156,236,464,567,778,880],
        [176,187,205,527,559,813,845]],n=30)
    for i,(y,z) in enumerate([(185,570),(210,582),(240,585),(262,581)]):
        ball('torso',f'Capy.Snap.{i}',197,y,z,6,6,3,n=10,flat=True)
    ball('torso','Capy.Badge',238,195,562,15,14,4,n=16,flat=True)
    loft('arm','Capy.Sleeve',[
        [159,110,120,484,496,903,913],[164,103,123,470,511,901,921],
        [176,91,126,461,523,899,934],[185,80,128,456,528,897,941],
        [197,74,124,454,530,897,948],[209,71,118,455,531,901,948],
        [222,68,110,462,525,906,954],[230,73,104,472,517,915,947]],
        pair=True)
    loft('glove','Capy.Wrist',[
        [209,73,102,478,509,921,945],[214,67,114,467,524,913,954],
        [222,61,112,463,530,911,960],[235,56,111,462,534,912,964],
        [246,61,106,468,530,915,960]],pair=True,n=18,shape=.77)
    loft('glove','Capy.Glove',[
        [228,71,92,475,521,930,953],[234,57,102,465,534,921,963],
        [247,51,108,464,540,916,969],[264,48,113,466,540,912,972],
        [279,53,113,469,536,910,967],[290,63,107,478,529,920,957],
        [296,75,97,485,518,924,947],[297.5,81,90,493,510,931,943]],
        pair=True,n=24,shape=.86)
    loft('glove','Capy.Thumb',[
        [239,94,99,518,524,927,938],[248,92,112,516,541,913,939],
        [262,93,118,519,544,911,935],[274,98,116,525,541,913,929],
        [280,106,112,529,537,920,925]],pair=True,n=16)
    loft('leg','Capy.Sock',[
        [280,132,165,469,500],[299,126,175,459,517],[314,126,176,457,521],
        [324,133,169,462,518]],pair=True,n=16)
    loft('shoe','Capy.HighTop',[
        [293,129,150,483,511,883,901],[297,123,155,469,521,873,906],
        [305,120,171,456,524,855,907],[313,119,174,454,524,851,911],
        [320,110,174,453,535,850,914],[327,102,176,452,554,849,916],
        [336,96,177,450,564,846,918],[344,97,177,450,565,846,918],
        [348,100,174,453,561,849,916]],pair=True,n=24,shape=(.76,.65))
    loft('shoe','Capy.Sole',[
        [336,100,173,453,562,850,916],[340,95,177,449,566,846,918],
        [349,96,177,449,566,846,918],[352,101,173,454,557,849,914],[353,110,162,460,540,860,904]],
        pair=True,n=24,shape=.63)
    def bob(x,y,z,tu,ty,su,sy,bu,by,q,s):
        return x,y,z,bu,by,su+1,253+(sy-268)*.47,bu,by,q
    ball('tail','Capy.Bob',196,268,420,10,10,13,n=12,detail=bob)

def rabbit():
    start(1,185,517,846,763,.00696)
    loft('head','Moon.Brow',[
        [451.8,180,191,519,531],[454,164,206,501,542],[461,151,219,494,553],
        [473,141,229,488,563],[488,135,235,485,569],[500,132,238,481,568],
        [508,129,241,478,567],[515,128,242,477,568],[524,133,237,481,563],
        [533,149,221,487,556],[540,168,202,499,544],[542,181,189,511,532]],
        detail=face,n=44,shape=(.97,.9))
    loft('head','Moon.LongEar',[
        [369.8,144,147,470,476,874,878,369,376],[375,139,155,466,485,867,884,373,380],
        [390,134,168,462,498,858,890,389,392],[408,132,176,461,508,853,893,408,407],
        [425,134,177,467,514,849,892,426,425],[442,141,177,478,518,847,888,442,444],
        [461,149,176,493,521,848,878,461,461],[469,157,169,502,518,858,873,466,468]],n=22,shape=.88)
    sweep('head','Moon.FoldedEar',[
        (204,465,521,9,10),(207,448,524,11,10),(213,430,532,12,11),
        (221,424,542,13.7,13),(233,429,551,15,14),(248,443,561,16.5,15),
        (263,455,573,10,8.5),(271,461,580,.35,.4)],n=20,sub=3,side=True)
    # asymmetric corolla; independent petal volumes permit a small secondary wobble
    for j in range(6):
        a=(j+.15)*pi/3
        d=1 if j%2 else .83
        sweep('head','Moon.Petal.'+str(j),[(140,466,498,2,2),
            (140+9*sin(a),466-9*cos(a),493,7,5),
            (140+18*d*sin(a),466-18*d*cos(a),492,8.2,6.5),
            (140+25*d*sin(a),466-25*d*cos(a),496,1,1)],n=10,sub=2,fix=lambda x,y:(140+(x-140)*.66,466+(y-466)*.66))
    ball('head','Moon.Stamen',140,466,499,6.3,6.3,7,n=12,flat=True)
    for j,(x,y) in enumerate([(115,510),(124,532)]):
        sweep('head','Moon.Tassel.'+str(j),[(140,466,494,2,2),(131,484,479,1.8,1.8),(x+2,y-12,464+8*j,1.25,1.25),(x,y,462+11*j,1,1)],n=6)
        ball('head','Moon.Pearl.'+str(j),x,y,462+11*j,4,5,4,n=10,flat=True)
    loft('torso','Moon.Kimono',[
        [532,171,199,496,534],[544,166,204,494,539],[552,157,213,492,544],
        [563,148,222,489,553],[582,149,221,490,557],[598,154,216,493,552],
        [609,148,222,488,555],[627,141,229,483,562],[646,135,235,481,562],
        [655,138,232,484,559],[660,160,210,492,548]],n=30,shape=.91)
    loft('torso','Moon.Obi',[
        [595,155,215,493,554],[598,152,218,490,556],[611,152,218,489,556],
        [616,156,214,491,555]],n=24,shape=.78)
    loft('torso','Moon.Collar',[
        [541,168,202,496,535],[545,163,207,493,539],[552,163,207,494,545],[556,166,204,498,541]],
        n=20)
    loft('torso','Moon.Knot',[
        [597,179,191,553,560],[600,177,193,551,565],[612,178,193,551,565],[615,181,190,553,561]],
        n=16,shape=.63,reverse=True)
    sweep('torso','Moon.Bow',[(184,604,556,6,6),(169,607,559,10,7),(158,609,562,13,8),(154,607,564,7,6)],pair=True,n=12)
    sweep('torso','Moon.BowCord.L',[(183,609,560,6,4),(174,629,564,8,4),(165,655,564,8,4)],n=10)
    sweep('torso','Moon.BowCord.R',[(191,609,560,6,4),(197,635,569,9,4),(201,669,568,9,4)],n=10)
    loft('arm','Moon.Sleeve',[
        [555,150,156,504,516,875,882],[564,143,158,493,524,873,887],
        [578,132,154,489,532,876,898],[593,117,149,487,534,887,912],
        [601,114,144,487,534,889,917],[608,127,142,493,530,890,906],
        [616,135,141,503,516,892,898]],pair=True,n=20)
    loft('arm','Moon.WristWrap',[
        [591,129,143,498,523],[601,120,143,489,531],[620,107,137,490,530],
        [630,112,131,494,526]],pair=True,n=14)
    loft('glove','Moon.Cuff',[
        [607,112,119,501,518,907,919],[614,102,131,492,530,896,928],
        [622,96,135,491,534,893,933],[631,100,139,493,532,892,934],
        [638,113,134,498,528,894,921]],pair=True,n=18,shape=.73)
    loft('glove','Moon.Glove',[
        [622,101,112,500,524,918,926],[629,93,129,492,537,895,931],
        [642,86,135,487,544,893,938],[656,84,136,488,544,892,941],
        [669,88,133,494,541,900,937],[679,100,129,501,534,903,927],
        [682,110,122,508,525,910,918]],pair=True,n=22,shape=.87)
    ball('glove','Moon.Thumb',130,654,537,9.6,15,10,pair=True,n=14)
    loft('leg','Moon.UnderLayer',[
        [611,158,178,505,539],[631,139,185,485,552],[652,134,184,481,555],
        [671,133,183,484,548],[681,143,178,494,532],[685,158,168,502,526]],
        n=18,pair=True)
    loft('leg','Moon.FoldedHem',[
        [668,136,182,489,544],[672,133,183,485,547],[678,134,182,484,545],
        [684,149,178,493,538]],n=18,pair=True,shape=.7)
    loft('leg','Moon.Shin',[
        [670,147,172,499,530],[683,145,170,499,531],[698,145,168,494,524],
        [712,141,166,491,522],[726,145,161,497,518]],n=16,pair=True)
    loft('shoe','Moon.Hightop',[
        [703,139,151,512,524,881,891],[710,132,161,498,530,867,891],
        [715,133,170,483,529,860,897],[726,131,170,484,530,858,900],
        [734,123,172,482,541,857,903],[741,118,173,480,559,857,908],
        [751,116,174,478,566,857,909],[755,118,173,479,566,858,907]],
        pair=True,n=22,shape=.73)
    loft('shoe','Moon.Sole',[
        [747,119,172,482,560,858,907],[753,116,174,478,567,856,910],
        [760,116,174,477,567,857,910],[762.8,124,160,483,554,861,906]],pair=True,n=20,shape=.66)
    def pom(x,y,z,tu,ty,su,sy,bu,by,q,s):
        return x,y,z,bu,by,su,sy-18,bu,by,q
    ball('tail','Moon.Pompom',185,646,473,25,24.5,23,n=18,detail=pom)

def panda():
    start(2,191,511,833,1130,.00735)
    loft('head','Tuán.Cranium',[
        [789.3,183,199,498,511],[792,167,215,481,528],[800,150,232,466,547],
        [810,140,242,455,559],[825,128,254,447,564],[831,124,258,443,575],
        [837,120,262,440,577],[847,116,266,439,574],[858,118,264,445,572],
        [870,126,256,455,570],[880,145,237,473,562],[888,171,211,484,549],
        [892,188,194,493,520]],detail=face,n=42,shape=.93)
    loft('head','Tuán.Ear',[
        [781,142,150,489,501],[784,135,156,482,507],[793,127,164,478,510],
        [805,124,166,479,510],[815,129,161,486,505],[822,141,148,495,499]],
        pair=True,n=18)
    loft('head','Tuán.Nose',[
        [833,185,199,579,584],[835,180,204,578,587],[839,181,202,579,586],
        [843,189,196,580,584]],n=16,reverse=True)
    loft('torso','Tuán.MartialTunic',[
        [845,146,236,441,521],[855,134,248,434,544],[869,134,248,433,556],
        [882,131,251,431,567],[903,125,257,426,584],[925,112,270,421,595],
        [949,96,286,422,602],[969,99,283,428,605],[983,105,277,434,598],
        [998,118,264,444,588],[1007,153,229,476,550]],n=32,shape=.87)
    loft('torso','Tuán.FoldedSash',[
        [970,110,272,437,600],[976,101,281,433,607],[983,102,280,434,607],
        [990,101,281,433,609],[997,103,279,435,606],[1000,111,271,443,594]],
        n=32,shape=.76)
    for j,(y,z) in enumerate([(905,586),(930,599),(959,606)]):
        sweep('torso','Tuán.FrogFastener.'+str(j),[(171,y,z-5,4,2),(180,y,z,2,2),(193,y,z+1,2.9,3),(204,y,z,2.3,2),(212,y,z-5,4,2)],n=8,sub=2)
    sweep('torso','Tuán.SashLoop',[(191,989,607,7,3),(178,993,609,9,4),(166,1007,604,5,4)],pair=True,n=10)
    sweep('torso','Tuán.SashEnd',[(187,993,607,6,4),(183,1012,605,8,4),(180,1049,600,10,4)],pair=True,n=10)
    ball('torso','Tuán.BeltKnot',192,990,610,10,10.5,5,n=12,flat=True)
    loft('arm','Tuán.PaddedSleeve',[
        [870,99,125,475,493],[882,78,135,467,498],[894,71,133,464,503],[914,58,127,455,507],
        [933,41,112,443,523],[956,32,99,446,520],[977,32,90,459,517],
        [995,41,81,470,511]],pair=True,n=20)
    loft('arm','Tuán.Pauldron',[
        [861,100,119,474,494],[868,82,124,457,507],[881,66,130,445,520],
        [896,54,120,439,531],[912,49,112,436,535],[920,52,103,440,533],
        [926,80,101,448,528]],pair=True,shape=.8,n=22)
    fronds=[
        [(121,876,487,4,5),(112,864,478,6,5),(98,858,465,.4,.3)],
        [(107,882,506,4,4),(86,870,510,6,5),(68,862,515,.4,.4)],
        [(87,885,466,4,4),(65,883,445,5.5,5),(49,890,426,.45,.3)],
        [(83,885,465,3,3),(66,894,442,6,4),(49,909,422,.4,.4)],
        [(68,906,456,3,3),(51,915,443,5,4),(38,934,437,.4,.4)],
        [(117,895,517,4,4),(107,912,530,6,5),(101,932,539,.3,.3)]]
    for j,path in enumerate(fronds):
        sweep('arm','Tuán.Bamboo.'+str(j),path,pair=True,n=10,sub=3)
    sweep('arm','Tuán.GoldBorder',[(50,918,481,3,3),(68,912,510,3,3),(87,913,527,3,3),(103,920,529,3,3)],pair=True,n=8)
    loft('glove','Tuán.Cuff',[
        [963,49,70,468,504],[968,32,86,454,522],[978,27,94,451,528],
        [991,23,95,452,532],[1002,33,90,460,525]],pair=True,n=20,shape=.74)
    loft('glove','Tuán.Glove',[
        [983,41,67,470,514],[989,29,83,458,531],[999,22,93,455,538],
        [1016,18,94,454,541],[1031,19,94,456,542],[1046,29,92,466,537],
        [1055,43,81,478,522],[1058,55,72,485,511]],pair=True,n=24,shape=.86)
    ball('glove','Tuán.Thumb',90,1017,530,12,20,17,n=14,pair=True)
    loft('torso','Tuán.PantsSeat',[
        [983,120,262,447,579],[994,105,277,434,591],[1016,99,283,429,591],
        [1037,109,273,441,574],[1051,146,236,469,558],[1055,178,204,479,537]],n=26)
    loft('leg','Tuán.Pants',[
        [991,119,177,452,562],[1006,104,189,436,595],[1027,96,193,429,583],
        [1046,89,192,434,574],[1061,87,185,444,573],[1070,99,182,446,569],
        [1078,114,175,458,559],[1080,128,168,466,546]],pair=True,n=20)
    loft('leg','Tuán.Shin',[
        [1060,111,165,462,529],[1079,104,165,453,534],[1092,101,160,456,535],[1105,108,151,462,521]],pair=True,n=14)
    loft('shoe','Tuán.Sneaker',[
        [1067,116,123,516,529],[1073,106,145,475,541],[1080,102,164,457,543],
        [1091,102,164,455,544],[1099,91,165,454,558],[1107,83,166,451,572],
        [1116,80,166,449,575],[1121,80,166,450,574]],pair=True,n=22,shape=.76)
    loft('shoe','Tuán.Sole',[
        [1112,86,164,455,568],[1118,79,166,449,575],[1125,80,165,449,573],
        [1129.7,87,151,454,559]],pair=True,shape=.62,n=22)
    def pom(x,y,z,tu,ty,su,sy,bu,by,q,s):
        return x,y,z,bu,by,su,sy,bu,by,q
    # Tail only visible in profile on the concept; keep behind hips but in the real model.
    ball('tail','Tuán.Pom',191,1001,419,21,27,26,n=16,detail=pom)

def fox():
    start(3,162,517,819,1525,.00715)
    loft('head','Fi.BrushCheeks',[
        [1185,153,171,501,526],[1189,138,186,491,539],
        [1195,128,196,482,549],[1205,119,205,478,558],[1219,111,213,473,562],
        [1230,107,217,467,563],[1239,101,223,458,563],[1246,96,228,452,566],
        [1252,102,222,458,571],[1258,111,213,463,566],[1266,128,196,478,558],
        [1273,144,180,490,545],[1276,158,166,501,525]],n=42,detail=face,shape=(.96,.87))
    loft('head','Fi.PointedEar',[
        [1149.8,104,106,477,480,876,878],[1156,103,115,474,491,869,879],
        [1168,102,130,471,503,857,880],[1185,102,147,470,517,839,879],
        [1201,105,149,474,521,836,875],[1217,110,137,480,516,850,873],
        [1221,119,130,484,508,860,867]],pair=True,n=20,shape=(.9,.82))
    sweep('head','Fi.Forelock',[(156,1194,523,8,8),(160,1183,523,3,4),(161,1177,522,.2,.2)],n=10)
    for j,(yy,x,ty,z) in enumerate([(1229,94,1237,486),(1240,89,1247,492),(1250,98,1257,500)]):
        sweep('head','Fi.CheekTuft.'+str(j),[(126,yy,514,14,18),(109,yy+5,z,8,11),(x,ty,z-23,.32,.35)],pair=True,n=12)
    loft('head','Fi.Nose',[
        [1251,159,168,576,582],[1253,157,170,575,586],[1256,158,168,577,584],[1260,162,165,578,581]],
        n=14,reverse=True)
    loft('torso','Fi.Tunic',[
        [1271,141,183,494,535],[1281,129,195,488,545],[1294,120,204,486,551],
        [1307,124,200,490,557],[1325,128,196,495,561],[1345,131,193,498,557],
        [1357,126,198,492,558],[1378,117,207,487,558],[1389,120,204,490,545]],
        n=24,shape=.9)
    loft('torso','Fi.Cowl',[
        [1264,143,181,493,533],[1270,130,194,482,550],[1278,125,199,484,557],
        [1285,126,198,485,555],[1292,120,204,480,556],[1297,132,192,483,559],
        [1304,148,176,520,555],[1307,158,166,533,549]],n=26,shape=.86)
    # Both orthographic paintings put the flowing ends on screen right, and
    # cannot be reconciled by a single rigid rotation. Keep a real 3D scarf:
    # tie to the right shoulder, stream away from the body and toward -Z.
    sweep('ribbon','Fi.Silk.Sun',[
        (192,1286,505,6,5),(211,1282,490,7,4),(245,1286,482,4.5,3),
        (269,1282,478,9,4),(301,1267,468,15,5),(330,1264,459,14,4),
        (352,1270,454,10,3),(366,1284,450,4,2),(371,1293,450,.3,.3)],n=12)
    sweep('ribbon','Fi.Silk.Moon',[
        (192,1287,505,5,5),(219,1290,493,8,4),(255,1311,482,10,4.5),
        (278,1316,476,10,4),(302,1312,469,8,3),(322,1318,462,7,3),
        (333,1332,458,4,2),(336,1342,456,.3,.3)],n=12)
    loft('torso','Fi.Sash',[
        [1341,134,190,501,557],[1345,127,197,497,563],[1354,127,197,495,564],
        [1359,132,192,498,558]],n=20,shape=.75)
    sweep('torso','Fi.Drawstring.L',[(144,1350,558,4,3),(136,1366,557,2,2),(131,1391,556,2,2)],n=8)
    sweep('torso','Fi.Drawstring.R',[(146,1350,559,3.5,3),(149,1366,562,2,2),(149,1388,563,2,2)],n=8)
    for x,y,z in [(131,1388,557),(149,1386,563)]:
        loft('torso','Fi.Tassel.'+str(x),[
            [y-4,x-2,x+2,z-2,z+2],[y,x-3,x+3,z-3,z+3],[y+4,x-2,x+2,z-2,z+2],
            [y+18,x-8,x+8,z-4,z+4],[y+21,x-7,x+7,z-3,z+3]],n=10,reverse=True)
    loft('arm','Fi.Sleeve',[
        [1293,119,125,506,518],[1300,114,128,502,525],[1316,110,127,502,528],
        [1329,103,118,503,527],[1341,98,114,502,526],[1353,95,113,501,530],
        [1360,94,105,506,529]],pair=True,n=16)
    loft('arm','Fi.ArmBand',[
        [1325,105,111,506,519],[1331,100,117,503,525],[1339,96,116,502,526],
        [1348,91,112,499,530],[1359,96,110,504,528]],pair=True,n=16)
    loft('glove','Fi.Cuff',[
        [1345,86,95,514,530],[1352,79,108,505,539],[1361,74,114,502,546],
        [1371,70,111,501,549],[1377,80,100,505,543]],pair=True,n=18,shape=.72)
    loft('glove','Fi.Glove',[
        [1365,74,86,513,537],[1371,68,102,505,551],[1384,60,110,502,560],
        [1397,57,108,503,562],[1411,62,106,507,561],[1422,74,102,515,555],
        [1425,82,96,520,543]],pair=True,n=22,shape=.84)
    ball('glove','Fi.Thumb',104,1392,555,10,16,14,n=14,pair=True)
    loft('leg','Fi.Trouser',[
        [1352,133,155,505,547],[1364,124,164,492,555],[1382,116,164,487,555],
        [1401,110,161,488,552],[1421,103,159,482,550],[1434,101,158,481,548],
        [1448,108,155,488,543],[1455,119,145,495,532],[1458,124,138,504,524]],
        pair=True,n=20)
    loft('leg','Fi.Shin',[
        [1440,117,143,498,536],[1454,110,144,492,531],[1462,112,141,492,530],
        [1475,111,137,491,529],[1487,113,134,497,523]],pair=True,n=14)
    loft('shoe','Fi.Runner',[
        [1462,112,120,512,526],[1468,101,126,506,534],[1477,99,140,488,536],
        [1486,96,141,484,539],[1498,87,143,484,555],[1506,80,144,481,574],
        [1517,77,144,480,578]],pair=True,n=22,shape=.72)
    loft('shoe','Fi.Sole',[
        [1508,84,140,483,573],[1514,77,144,480,578],[1522,77,144,480,576],
        [1525,87,135,488,562]],pair=True,n=22,shape=.61)
    # A real compound curl: width measured in front, depth from the profile.
    def plume(x,y,z,tu,ty,su,sy,bu,by,q,s):
        # Front and back poses turn the tail opposite ways. Mirror the rear
        # UV patch onto the physical plume while retaining the world bend.
        return x,y,z,tu,ty,su,sy,2*bx-bu,by,q
    loft('tail','Fi.Plume',[
        [1360,256,259,417,445,717,720,1343,1363],
        [1369,259,274,384,471,706,720,1354,1369],
        [1378,261,288,370,496,689,717,1367,1375],
        [1389,240,299,362,499,680,741,1388,1382],
        [1404,192,306,357,497,664,785,1405,1401],
        [1422,158,309,356,485,655,822,1421,1422],
        [1441,165,306,358,474,655,817,1446,1442],
        [1460,179,295,367,453,664,810,1469,1460],
        [1477,199,277,389,440,674,777,1493,1482],
        [1486,221,259,417,441,692,768,1504,1495],
        [1490,237,249,437,445,703,740,1508,1500]],n=30,detail=plume)
    sweep('tail','Fi.Root',[(161,1379,495,16,16),(185,1403,478,27,23),(217,1429,449,43,28)],
          n=14,fix=lambda x,y:(852+(x-180)*.36,1427+(y-1400)*.33))

def export():
    for item in ROSTER:
        for part in item['parts']:
            verts=np.array(part['xyz']).reshape(-1,3)
            _,remap=np.unique(verts,axis=0,return_inverse=True)
            tris=remap.reshape(-1)[part['index']].reshape(-1,3)
            edges=np.vstack((tris[:,[0,1]],tris[:,[1,2]],tris[:,[2,0]]))
            directed=np.lexsort(edges.T)
            backward=np.lexsort(edges[:,::-1].T)
            assert np.array_equal(edges[directed],edges[backward,::-1]),part['name']
            assert np.unique(edges,axis=0).shape[0]==len(edges),part['name']
            t=verts[np.array(part['index']).reshape(-1,3)]
            assert np.isfinite(t).all() and (np.cross(t[:,0],t[:,1])*t[:,2]).sum()>0,part['name']
    data=json.dumps(ROSTER,separators=(',',':'),ensure_ascii=False,allow_nan=False)
    (OUT/'roster.tmp').write_text(data,encoding='utf8')
    (OUT/'roster.tmp').replace(OUT/'roster.json')
    for item in ROSTER:
        print('roster',item['id'],len(item['parts']),sum(len(p['xyz'])//3 for p in item['parts']),'vertices',sum(len(p['index'])//3 for p in item['parts']),'triangles')

capy();rabbit();panda();fox()
export()

def make_shader(img,reference=False):
    mat=bpy.data.materials.new('Concept sheet' if reference else 'A | Woven portrait / front, profile, reverse')
    mat.use_nodes=True
    tree=mat.node_tree; ns=tree.nodes;ns.clear()
    def node(t,x,y):
        n=ns.new(t); n.location=(x,y);return n
    def link(sock,value):
        if isinstance(value,(int,float,list,tuple)):sock.default_value=value
        else:tree.links.new(value,sock)
    def mathop(op,a,b,x,y):
        n=node('ShaderNodeMath',x,y);n.operation=op
        link(n.inputs[0],a);link(n.inputs[1],b)
        return n.outputs[0]
    def atlas(name,y):
        uv=node('ShaderNodeUVMap',-1150,y);uv.uv_map=name
        tex=node('ShaderNodeTexImage',-910,y);tex.image=img;tex.label=name
        link(tex.inputs[0],uv.outputs[0])
        return tex.outputs[0]
    color=atlas('Portrait',180)
    if not reference:
        profile=atlas('Profile',-150)
        wt=node('ShaderNodeUVMap',-1150,-520);wt.uv_map='Contour'
        sw=node('ShaderNodeSeparateXYZ',-920,-510);link(sw.inputs[0],wt.outputs[0])
        trans=node('ShaderNodeVectorTransform',-1150,-750)
        trans.vector_type='VECTOR';trans.convert_from='CAMERA';trans.convert_to='OBJECT'
        trans.inputs[0].default_value=(0,0,1)
        unit=node('ShaderNodeVectorMath',-1030,-935);unit.operation='NORMALIZE';link(unit.inputs[0],trans.outputs[0])
        axis=node('ShaderNodeSeparateXYZ',-920,-820);link(axis.inputs[0],unit.outputs[0])
        ab=mathop('ABSOLUTE',axis.outputs[0],0,-700,-820)
        # Rotate the silk/portrait projection with the camera. A range near
        # three-quarter view uses the sculpted perimeter mask instead of a hard seam.
        q=sw.outputs[0]
        fixed=mathop('LESS_THAN',q,.009,-690,-455)
        forced=mathop('GREATER_THAN',q,.991,-690,-630)
        v=mathop('MULTIPLY',ab,ab,-495,-800)
        w=mathop('SUBTRACT',v,.50,-290,-790)
        w=mathop('MULTIPLY',w,2.35,-80,-800)
        w=mathop('ADD',q,w,110,-630)
        w=mathop('MAXIMUM',w,forced,310,-625)
        w=mathop('MINIMUM',w,mathop('SUBTRACT',1,fixed,-410,-430),500,-410)
        mix=node('ShaderNodeMixRGB',710,120)
        link(mix.inputs[0],w);link(mix.inputs[1],color);link(mix.inputs[2],profile)
        color=mix.outputs[0]
    glow=node('ShaderNodeEmission',960,90)
    link(glow.inputs[0],color);glow.inputs[1].default_value=1.
    out=node('ShaderNodeOutputMaterial',1190,90);link(out.inputs[0],glow.outputs[0])
    return mat

def cam(scene,x,y,z,width):
    data=bpy.data.cameras.new('A | Orthogonal')
    data.type='ORTHO';data.ortho_scale=width
    ob=bpy.data.objects.new('A | Orthogonal',data)
    scene.collection.objects.link(ob)
    ob.location=(x,y,z);ob.rotation_euler=(pi/2,0.,0.)
    scene.camera=ob;return ob

def setup(scene,width,height):
    scene.render.engine='CYCLES'
    scene.cycles.samples=2
    scene.cycles.max_bounces=0
    scene.cycles.use_denoising=False
    scene.render.resolution_x=width;scene.render.resolution_y=height
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='Standard'
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.film_transparent=False
    world=scene.world=bpy.data.worlds.new('A | Neutral')
    world.use_nodes=True
    world.node_tree.nodes.get('Background').inputs[0].default_value=(.505,.428,.415,1.)
    return scene

def obj(name,data,coll):
    o=bpy.data.objects.new(name,data);coll.objects.link(o);return o
def xyz(a):return a[0],-a[2],a[1]
PIVOTS=[
    # centerX, centerZ, groundY, scale, centerBack, then shoulder, wrist, hip,
    # ankle, head swivel, tail, scarf in (abs(dx),y,profile-z) pixels.
    (196,502,353,.00742,829,(81,176,492),(106,227,496),(45,288,493),(49,312,491),(0,147,518),(0,268,424),(0,144,506)),
    (185,517,763,.00696,846,(33,569,511),(68,621,512),(26,647,518),(32,714,509),(0,536,519),(0,646,488),(0,541,519)),
    (191,511,1130,.00735,833,(91,896,489),(132,982,492),(45,1012,509),(57,1090,504),(0,879,512),(0,1001,443),(0,874,510)),
    (162,517,1525,.00715,819,(39,1304,514),(64,1358,522),(26,1378,515),(34,1472,506),(0,1267,521),(0,1379,495),(30,1286,505))]
def create():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=setup(bpy.context.scene,1792,512);scene.name='A | Posed lineup'
    camera=cam(scene,0,-20,1.33,11.8)
    image=bpy.data.images.load(str(ROOT/'docs'/'roster-a.png'))
    image.pack();image.filepath='//../docs/roster-a.png'
    mat=make_shader(image)
    bases=[]
    for char in ROSTER:
        i=char['id'];meta=PIVOTS[i];f,s,g,sc,b=meta[:5]
        name=('%02d '%i)+['噜噜 · LULU','绒月 · MOON','团团 · TUAN','绯绯 · FAY'][i]
        coll=bpy.data.collections.new(name);scene.collection.children.link(coll)
        root=obj(name,None,coll);root.location.x=(i-1.5)*2.7;root.empty_display_type='CIRCLE';root.empty_display_size=.24
        bones={'root': (root,Vector((0,0,0)))}
        for slot,idx,parent in [('torso',-1,'root'),('head',9,'torso'),('tail',10,'torso'),('ribbon',11,'torso'),
               ('armL',5,'torso'),('armR',5,'torso'),('legL',7,'torso'),('legR',7,'torso'),
               ('gloveL',6,'armL'),('gloveR',6,'armR'),('shoeL',8,'legL'),('shoeR',8,'legR')]:
            if not any(p['slot']==slot for p in char['parts']):continue
            x,y,z=meta[idx] if idx!=-1 else (0,meta[7][1],s)
            if slot.endswith('L'):x=-x
            p=Vector((x*sc,(s-z)*sc,(g-y)*sc))
            o=obj(name+' | '+slot,None,coll)
            o.parent=bones[parent][0];o.location=p-bones[parent][1];o.empty_display_size=.055
            o.empty_display_type='SPHERE';bones[slot]=(o,p)
        bases.append([])
        for piece in char['parts']:
            par,piv=bones[piece['slot']]
            # Browser buffers split the dual UV seams; Blender can keep them
            # welded and store those UV changes per face corner instead.
            geom,selected,remap=np.unique(np.array(piece['xyz']).reshape(-1,3),axis=0,
                                          return_index=True,return_inverse=True)
            pts=[tuple(Vector(xyz(a))-piv) for a in geom]
            mesh=bpy.data.meshes.new(piece['name'])
            mesh.from_pydata(pts,[],remap.reshape(-1)[np.array(piece['index'])].reshape(-1,3).tolist())
            mesh.update()
            o=obj(piece['name'],mesh,coll)
            o.parent=par;o['slot']=piece['slot']
            mesh.materials.append(mat)
            for poly in mesh.polygons:poly.use_smooth=True
            normal=[xyz(a) for a in np.array(piece['normal']).reshape(-1,3)[selected]]
            mesh.normals_split_custom_set_from_vertices(normal)
            primary=np.array(piece['uv']).reshape(-1,2)
            side=np.array(piece['profileUv']).reshape(-1,3)
            for label,coords in [('Portrait',primary),('Profile',side[:,:2]),('Contour',np.column_stack((side[:,2],side[:,2])))]:
                layer=mesh.uv_layers.new(name=label)
                uv=coords[np.array(piece['index'])]
                layer.data.foreach_set('uv',np.asarray(uv,dtype='f').ravel())
            mesh.uv_layers.active_index=0
            bases[-1].append((mesh,piv))
    for a in bpy.context.screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active
            sp.region_3d.view_perspective='CAMERA';sp.overlay.show_overlays=False
            sp.shading.type='SOLID';sp.shading.light='FLAT';sp.shading.color_type='TEXTURE'
    scene['Readme']='Select a named joint in the outliner and rotate locally. F12 uses all packed orthographic UVs. Game animations are driven separately.'
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'rebuild_a.blend'),compress=True)
    if 'views' not in sys.argv:return
    chart=setup(bpy.data.scenes.new('A | Concept and 3D'),2048,1536)
    cam(chart,0.,-24.,0.,20.48)
    sheet=bpy.data.meshes.new('Concept, left only')
    sheet.from_pydata([(-10.24,1,-7.68),(0,1,-7.68),(0,1,7.68),(-10.24,1,7.68)],[],[(0,1,2,3)])
    layer=sheet.uv_layers.new(name='Portrait')
    layer.data.foreach_set('uv',[0,0,1,0,1,1,0,1])
    sheet.materials.append(make_shader(image,True))
    obj(sheet.name,sheet,chart.collection)
    for i,parts in enumerate(bases):
        f,s,g,sc,b=PIVOTS[i][:5]
        for j,xc in enumerate((f,s,b)):
            tr=obj('%02d %d'%(i,j),None,chart.collection)
            tr.location=(xc*.01,0,(768-g)*.01)
            tr.rotation_euler[2]=j*pi/2
            tr.scale=(.01/sc,)*3
            for data,piv in parts:
                o=obj(data.name,data,chart.collection);o.parent=tr;o.location=piv
    chart.render.filepath=str(OUT/'comparison.png')
    bpy.ops.render.render(write_still=True,scene=chart.name)
    # Independent clay proof. There is no sheet plane in this scene.
    clay=setup(bpy.data.scenes.new('A | Clay proof'),1600,510)
    cam(clay,0,-18,1.33,11.4)
    studio=bpy.data.materials.new('Clay');studio.use_nodes=True
    bs=studio.node_tree.nodes.get('Principled BSDF')
    bs.inputs[0].default_value=(.5,.6,.65,1.)
    bs.inputs['Roughness'].default_value=.8
    for i,parts in enumerate(bases):
        tr=obj('Clay '+str(i),None,clay.collection);tr.location.x=(i-1.5)*2.7
        tr.rotation_euler[2]=.65
        for data,piv in parts:
            o=obj(data.name,data,clay.collection);o.parent=tr;o.location=piv
            o.material_slots[0].link='OBJECT';o.material_slots[0].material=studio
    for name,angle,power,size in [('Key',(.72,0,-.64),2.9,.36),('Edge',(-1.2,0,-.25),2.5,.55)]:
        light=bpy.data.lights.new(name,'SUN');light.energy=power;light.angle=size
        o=obj(name,light,clay.collection);o.rotation_euler=angle
    clay.world.node_tree.nodes.get('Background').inputs[0].default_value=(.19,.22,.29,1.)
    clay.cycles.samples=5
    clay.render.filepath=str(OUT/'clay.png')
    bpy.ops.render.render(write_still=True,scene=clay.name)
if not DATA:create()
