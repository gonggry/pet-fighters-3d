// Offline A/B checks using the privately restored author's control fixtures.
import {verify} from '../scripts/s2/verify.mjs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const local=path=>fileURLToPath(new URL('../local-assets/Dot-S2/'+path,import.meta.url));
await verify();
for(const stage of [1,4,6]){
 for(const arm of ['baseline','corrected']){
  const script=local('extras/Escape-146-Verified-Private/qa/'+(stage===1?'first':'late')+'.mjs');
  const args=[script,local('game'),local('extras/a6d3-Four-Fix-Candidate-Source')];
  if(stage!==1)args.push(String(stage));
  const p=spawnSync(process.execPath,['--experimental-vm-modules','--no-warnings',...args,arm],{encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);
  const r=JSON.parse(p.stdout);
  assert.equal(r.stage,stage);
  assert.equal(r.repeatAfterResume??r.afterResumeAndRepeat,arm==='corrected'?'playing':'paused');
  assert.equal(r.afterReleaseFresh??r.freshAfterRelease,'paused');
  if(stage===1)assert(r.realStartCancelWhileActorLoading&&r.noAutoplayAfterCancellation);
  console.log(stage,arm,r.status);
 }
}
