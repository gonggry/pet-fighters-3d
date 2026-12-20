"""Exercise offline rebuild without any generated tree or original workspace."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil,subprocess,sys
root=Path(__file__).resolve().parents[1]
with TemporaryDirectory(dir=root/'local-assets',prefix='clean-') as d:
    target=Path(d)
    for folder in ['backup','backups']:
        shutil.copytree(root/folder,target/folder)
    for f in ['scripts/recover.py','tests/check-s2.py','docs/git-blobs.txt','docs/ASSET-MANIFEST.json','docs/runtime-sha256.json',
              'src/art/roster-a.webp','src/art/roster-b.webp','local-assets/ai21/dist/index.html','local-assets/PAW-FIGHTERS-S2-Windbell-Crossing-Internal.zip']:
        (target/f).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/f,target/f)
    for script in ['scripts/recover.py','tests/check-s2.py']:
        subprocess.run([sys.executable,'-B',script],cwd=target,check=True)
    print('CLEAN OFFLINE REBUILD PASS')
