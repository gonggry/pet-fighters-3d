// Ordinary Windbell source candidate. It creates no web route, listener, save or browser.
// Keep the generic source transform independent of origin. The local demonstration pins its
// reference input, but the input mechanism doesn't examine URL, selected role or any trial flag.
import assert from 'node:assert/strict';
import {readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export const ordinaryBench=new URL('../pinebell-workshop-roles-local-20261219/windbell-workbench-with-ridge.mjs',import.meta.url);
export const ordinaryBenchSHA='e96c949f3bf292dbea72b2ce61e3f18723fdd2ae34e22bb25959579eac64b4f7';
export const ownerName='ordinary-pulse-owners.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const note=r=>({bytes:Buffer.byteLength(r),sha256:sha(r)});
const allowedChange=(buffer)=>{let s=buffer;return {one(a,b){assert.equal(s.split(a).length,2,'Ordinary input anchor changed: '+a);s=s.replace(a,()=>b);},get(){return s;}};};

export function withOrdinaryPulseOwnership(source,{enabled=false}={}){
 assert.equal(typeof enabled,'boolean');assert.equal(typeof source,'string');
 if(!enabled)return source;
 assert(source.includes('from "./simulation.mjs"')&&!source.includes('createOrdinaryPulseOwners')&&!source.includes('petStyleTrial'),'Supply the ordinary first-stage workbench, once');
 const s=allowedChange(source);
 s.one('const keyboard=new Map(), pointers=new Map();','const keyboard=new Map(), pointers=new Map();\nconst ordinaryPulses=createOrdinaryPulseOwners();');
 s.one('acc=0, tap=0, signal=""','acc=0, signal=""');
 s.one('function clearInput(){keyboard.clear();pointers.clear();tap=0;acc=0;}',
  'function clearInput(){keyboard.clear();pointers.clear();ordinaryPulses.reset();acc=0;}\n'+
  'function finishOrdinaryPointer(event){pointers.delete(event.pointerId);ordinaryPulses.finishPointer(event.pointerId,event.type);}');
 s.one('if(!keyboard.has(e.code))tap|=bit;','if(!keyboard.has(e.code))ordinaryPulses.keyDown(bit);');
 s.one('pointers.set(e.pointerId,bit);tap|=bit;','pointers.set(e.pointerId,bit);ordinaryPulses.pointerDown(e.pointerId,bit);');
 s.one('b.addEventListener(type,e=>pointers.delete(e.pointerId));','b.addEventListener(type,finishOrdinaryPointer);');
 s.one('globalThis.addEventListener(type,e=>pointers.delete(e.pointerId));','globalThis.addEventListener(type,finishOrdinaryPointer);');
 s.one('const input=held()|tap;tap=0;acc-=ms;','const input=ordinaryPulses.take(held());acc-=ms;');
 return 'import {createOrdinaryPulseOwners} from "./'+ownerName+'";\n'+s.get();
}

export async function prepareOrdinaryPulseSample({enabled=false}={}){
 assert.equal(typeof enabled,'boolean');
 const st=await lstat(ordinaryBench);assert(st.isFile()&&!st.isSymbolicLink());
 const base=await readFile(ordinaryBench,'utf8');assert.equal(sha(base),ordinaryBenchSHA,'Ordinary source reference moved');
 const workbench=withOrdinaryPulseOwnership(base,{enabled});
 const owner=enabled?await readFile(new URL(ownerName,import.meta.url),'utf8'):null;
 return {base,workbench,owner,manifest:{scope:'ordinary first-stage input only; not routed',enabled,
  source:note(base),candidate:note(workbench),owner:owner?note(owner):null,
  sealedRulesChanged:false,originChanged:false,rewardWriterChanged:false,browserOpened:false,portOpened:false}};
}
