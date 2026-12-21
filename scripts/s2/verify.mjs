import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,relative,sep} from 'node:path';
import assert from 'node:assert/strict';
const base=fileURLToPath(new URL('../../local-assets/Dot-S2/',import.meta.url));
const lock=JSON.parse(await readFile(new URL('../../docs/DOT-LOCK.json',import.meta.url)));
async function check(name,expected){
 const b=await readFile(join(base,name));
 assert.equal(createHash('sha256').update(b).digest('hex'),expected,name);
 return b;
}
export async function verify(){
 const manifest=JSON.parse(await check('input/Windbell-S2-MANIFEST.json',lock.manifest));
 assert.equal(manifest.files.length,3293);
 const files=new Map(manifest.files.map(x=>['game/'+x.path,x.sha256]));
 for(const [name,h] of Object.entries(lock.extras)) files.set(name,h);
 async function walk(dir){
  for(const e of await readdir(dir,{withFileTypes:true})){
   const p=join(dir,e.name);
   if(e.isDirectory())await walk(p);
   else{
    const n=relative(base,p).split(sep).join('/');
    assert(e.isFile()&&files.has(n),'Unexpected input '+n);
    await check(n,files.get(n));
    files.delete(n);
   }
  }
 }
 for(const d of new Set(['game',...Object.keys(lock.extras).map(k=>k.split('/').slice(0,2).join('/'))]))await walk(join(base,d));
 assert.equal(files.size,0,'Missing inputs: '+Array.from(files.keys()).slice(0,5));
 console.log('PASS Dot 3293 game files + '+Object.keys(lock.extras).length+' supplemental files');
}
