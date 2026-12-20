from pathlib import Path
import os,sys,subprocess,json,hashlib
os.chdir(Path(__file__).resolve().parents[1])
base=Path('adventure/runtime')
def run(*args):subprocess.run(args,check=True)
def verify(p,h):
    if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise SystemExit('HOLD '+str(p))
for f,h in json.loads(Path('docs/runtime-sha256.json').read_bytes()).items():verify(base/f,h)
dec=Path('local-assets/decoded')
count=0
for f in dec.rglob('source-pins.json'):
    for row in json.loads(f.read_bytes())['payload']:
        verify(base/row['path'],row['sha256'])
        count+=1
for f in list(dec.rglob('SOURCE-CHECKSUMS.json'))+[dec/'15/SOURCE-ALLOWLIST.json']:
    j=json.loads(f.read_bytes())
    rows=j.get('sources') or j.get('files') or j['sourceFiles']
    for name,row in rows.items():
        verify(base/name,row['sha256'])
        count+=1
print('Original source checks:',count,'including Paper Lantern Fork:',len(rows),flush=True)
verifier='local-assets/decoded/16/restore/verify_r2_materials.py'
run(sys.executable,'-B',verifier,'references','--ai21-root','local-assets/ai21','--s2-archive','local-assets/PAW-FIGHTERS-S2-Windbell-Crossing-Internal.zip')
run(sys.executable,'-B',verifier,'sealed','--sealed-root',base/'r1-first-player-guidance/R2/preview-source')
for d in ['windbell-r22-local','windbell-r22-ridge-charm-local','windbell-r22-ridge-gear-local','pinebell-workshop-local']:
    print('Checking',d,flush=True)
    run('node',next((base/(d+'-20261219')).glob('launch*.mjs')),'--check')
print('PASS S2 recovery. Role relay and later stages excluded.')
if '--later' in sys.argv:
    pins=json.loads(Path('docs/ASSET-MANIFEST.json').read_bytes())['role_sha256']
    missing=[]
    for f,row in pins.items():
        p=base/'pinebell-workshop-roles-local-20261219'/f
        if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest()!=row:missing.append(f)
    if missing:raise SystemExit('HOLD\n'+'\n'.join(missing))
    for name in ['pet-loadout-preview','pet-loadout-runtime','pet-loadout-combined-workshop-xp','ordinary-host-durable','four-journey-local','five-journey-local','six-journey-local','chapter-safe-return-local','chapter-ridge-prestart-local']:
        run('node',base/('adventure-'+name+'-20261220')/'launch.mjs','--check')
