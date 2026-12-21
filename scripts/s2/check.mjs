import {verify} from './verify.mjs';
import {assemble} from '../../adventure/current.mjs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../local-assets/Dot-S2/',import.meta.url));
await verify();
if(!process.argv.includes('--quick')){
 for(const [name,seal] of [['adventure-six-journey-local','99a787cb'],['adventure-chapter-ridge-prestart-local','f1723fd7'],['paper-lantern-fork-practice-local','ccde54a2']]){
  const r=spawnSync(process.execPath,['game/'+name+'-20261220/launch.mjs','--check'],{cwd:root,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  assert(r.stdout.includes(seal),name);
  console.log('PASS',name,seal);
 }
 for(const mode of ['four','esc146','paper']){
  const {route,entry}=await assemble(mode);
  assert.equal(typeof route,'function');
  console.log('PASS',mode,entry);
 }
}
