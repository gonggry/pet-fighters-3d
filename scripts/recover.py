"""Offline recovery. Never replace files with different bytes."""
from pathlib import Path
import hashlib,base64,zipfile,io,json,os,subprocess,sys
root=Path(__file__).resolve().parents[1]
os.chdir(root)
runtime=Path('adventure/runtime')
local=Path('local-assets')
def sha(b):return hashlib.sha256(b).hexdigest()
def require(ok,msg):
    if not ok:raise SystemExit('HOLD '+str(msg))
def put(p,b):
    require(p.resolve().is_relative_to(root),p)
    if p.exists():require(p.read_bytes()==b,p)
    else:
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('xb') as f:f.write(b)
def unpack():
    rows=Path('docs/git-blobs.txt').read_text().splitlines()
    require(len(rows)==27,'snapshot count')
    for i,l in enumerate(rows):
        _,_,h,f=l.split()
        b=Path(f).read_bytes()
        require(hashlib.sha1(b'blob %d\0'%len(b)+b).hexdigest()==h,f)
        d=local/'decoded'/('%02d'%i)
        if f.endswith('.json'):
            json.loads(b);put(d/Path(f).name,b);continue
        z=zipfile.ZipFile(io.BytesIO(base64.b64decode(b''.join(x for x in b.splitlines() if not x.startswith(b'#')),validate=True)))
        for m in z.infolist():
            if m.is_dir():continue
            p=d/m.filename
            require(p.resolve().is_relative_to(d.resolve()),p)
            put(p,z.read(m))
    print('Git blobs 27/27, ZIP 24, JSON 3')
if __name__=='__main__':unpack()

dec=local/'decoded'
r2=runtime/'r1-first-player-guidance/R2'
source=dec/'16'
archive=local/'PAW-FIGHTERS-S2-Windbell-Crossing-Internal.zip'
charm='adventure-level-alone/src/adventure/ui/charm-button.mjs'
def patch(s,f):
    import re
    for h in re.split(rb'^@@.*?@@[^\n]*\n',f.read_bytes(),flags=re.M)[1:]:
        lines=h.splitlines(True)
        old=b''.join(x[1:] for x in lines if x[:1] in (b' ',b'-'))
        new=b''.join(x[1:] for x in lines if x[:1] in (b' ',b'+'))
        require(s.count(old)==1,f)
        s=s.replace(old,new,1)
    return s
def recover():
    m=json.loads((source/'restore/R2-LOCAL-MATERIALS.json').read_bytes())
    require(sha(archive.read_bytes())==m['s2_archive']['sha256'],archive)
    with zipfile.ZipFile(archive) as z:
        for name,row in m['runtime'].items():
            path=row['source']
            if row['origin']=='s2-sealed':b=z.read(path)
            elif row['origin']=='ai21-local':
                if path.startswith('src/'):put(local/'ai21'/path,Path(path).read_bytes())
                b=(local/'ai21'/path).read_bytes()
            else:b=(source/path).read_bytes()
            require(len(b)==row['bytes'] and sha(b)==row['sha256'],name)
            put(r2/'preview-source'/name,b)
    b=(source/'restore/BUILD-MANIFEST.json').read_bytes()
    require(sha(b)==m['r2_build_manifest_sha256'],'manifest')
    put(r2/'BUILD-MANIFEST.json',b)
    b=patch((source/charm).read_bytes(),next((dec/'18').rglob('quota-retention.patch')))
    require(sha(b)=='1c30eb315684c31b9f828537081614e3403473df8490673e45b75b2feb5cf067','R21')
    b=patch(b,next((dec/'25').rglob('R21-to-R22.patch')))
    require(sha(b)=='de19713877cc03c3f87ceee20f2ff99ae7920a5ae67ffbbc632af5bf8935a26e','R22')
    put(runtime/'r22-solo-overlay-20261219/overlay'/charm,b)
    for i in ('00','03','01','02'):
        d=dec/i
        for p in d.rglob('*'):
            if p.is_file():put(runtime/p.relative_to(d),p.read_bytes())
    c=runtime/'windbell-r22-ridge-charm-local-20261219'
    g=runtime/'windbell-r22-ridge-gear-local-20261219'
    w=runtime/'pinebell-workshop-local-20261219'
    shared='ridge-bootstrap ridge-input-boss ridge-settlement-ui windbell-workbench-with-ridge'.split()
    for n in shared+['launch-adventure-dev']:put(g/(n+'.mjs'),(c/(n+'.mjs')).read_bytes())
    for n in shared+'ridge-lab-steps windbox-stage-view windbox-lantern-boss-gear ridge-equipment ridge-equipment-ui adventure-xp'.split():
        put(w/(n+'.mjs'),(g/(n+'.mjs')).read_bytes())
    print('R2 30/30 + manifest, R21 and R22 verified')
if __name__=='__main__':recover()


def later():
    for i in range(4,16):
        d=dec/('%02d'%i)
        for folder in d.glob('*20261220'):
            for p in folder.rglob('*'):
                if p.is_file():put(runtime/p.relative_to(d),p.read_bytes())
    pins=json.loads((runtime/'adventure-pet-loadout-preview-20261220/candidate-pins.json').read_bytes())['base']


    import re
    role=runtime/'pinebell-workshop-roles-local-20261219'
    normal=runtime/'pinebell-workshop-local-20261219'
    spec=json.loads((dec/'09/restore/workshop-xp/source-delta.json').read_bytes())['rebuildFourInputsFromAncestorPatch']
    diff=(runtime/spec['patchPath']).read_bytes()
    require(sha(diff)==spec['patchSHA256'],'XP patch')
    parts={}
    for sec in re.split(rb'^--- ',diff,flags=re.M)[1:]:
        name=sec.splitlines()[1][6:].decode()
        hunks=re.split(rb'^@@.*?@@[^\n]*\n',sec,flags=re.M)[1:]
        parts[name]=[(b''.join(x[1:] for x in h.splitlines(True) if x[:1] in (b' ',b'-')),b''.join(x[1:] for x in h.splitlines(True) if x[:1] in (b' ',b'+'))) for h in hunks]
    before=parts['workshop-pins.json'][0][0]
    require(sha(before)==pins[role.name+'/workshop-pins.json']['sha256'],'role pins')
    put(role/'workshop-pins.json',before)
    targets={Path(k).name:v['sha256'] for k,v in pins.items()}
    targets.update(json.loads(before))
    targets.update({r['path']:r['sha256'] for r in spec['preimage']})
    targets.update(json.loads(Path('docs/ASSET-MANIFEST.json').read_bytes())['role_sha256'])
    for name,h in targets.items():
        candidate=local/'role-input'/name
        if candidate.is_file():
            require(sha(candidate.read_bytes())==h,name)
            put(role/name,candidate.read_bytes())
        if (normal/name).is_file():
            b=(normal/name).read_bytes()
            if name=='workshop.html':
                lines=b.splitlines(True)
                lines[14:21]=[parts[name][0][0]]
                b=b''.join(lines)
            if sha(b)==h:put(role/name,b)
        if (role/name).exists():require(sha((role/name).read_bytes())==h,name)
        else:print('ROLE GAP',name,h[:12])
    for row in spec['expected']:
        n=row['path']
        if not (role/n).exists() and n!='workshop-xp.mjs':continue
        b=b'' if n=='workshop-xp.mjs' else (role/n).read_bytes()
        for old,new in parts[n]:
            require(b.count(old)==1,n)
            b=b.replace(old,new,1)
        require(sha(b)==row['sha256'],n)
        put(runtime/spec['targetDirectory']/n,b)
if __name__=='__main__':later()
