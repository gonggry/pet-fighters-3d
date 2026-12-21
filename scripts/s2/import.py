"""Import owner-supplied local inputs only. Never overwrite a different file."""
import hashlib,json,sys,zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[2]
lock=json.loads((root/'docs/DOT-LOCK.json').read_bytes())
src=Path(sys.argv[1]).resolve()
out=root/'local-assets/Dot-S2'
def digest(b):return hashlib.sha256(b).hexdigest()
def checked(p,h):
    if not p.is_file() or digest(p.read_bytes())!=h:
        raise SystemExit('Missing or different: '+p.name)
def install(name,b):
    p=out/name
    if not p.resolve().is_relative_to(out.resolve()):raise ValueError(name)
    if p.exists():checked(p,digest(b));return
    p.parent.mkdir(parents=True,exist_ok=True)
    with p.open('xb') as w:w.write(b)
manifest=src/'Windbell-S2-MANIFEST.json'
checked(manifest,lock['manifest'])
for name,h in lock['archives'].items():checked(src/name,h)
install('input/'+manifest.name,manifest.read_bytes())
for name in lock['archives']:
    prefix='game/' if 'Full-Workspace' in name else 'extras/'+name[len('Windbell-S2-'):-4]+'/'
    with zipfile.ZipFile(src/name) as z:
        for item in z.infolist():
            if not item.is_dir():install(prefix+item.filename,z.read(item))
print('Imported locally. Run node scripts/s2/check.mjs --quick')
