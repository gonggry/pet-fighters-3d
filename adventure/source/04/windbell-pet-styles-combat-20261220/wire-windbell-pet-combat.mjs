// Source consumer for an isolated solo copy. No writes, listener, asset copy, save or deployment.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {simulationSource,cueSource,simulationSHA,cueSHA} from './pet-combat-overlay.mjs';
export const levelRoot=new URL('../r1-first-player-guidance/R2/preview-source/adventure-level-alone/src/adventure/level/',import.meta.url);
export const workbenchRoot=new URL('../pinebell-workshop-roles-local-20261219/',import.meta.url);
const workbenchHash='e96c949f3bf292dbea72b2ce61e3f18723fdd2ae34e22bb25959579eac64b4f7';
const sha=s=>createHash('sha256').update(s).digest('hex');
const locked=async(u,h)=>{const s=await readFile(u,'utf8');assert.equal(sha(s),h,'Pet trial source mismatch');return s;};
export function wireTrialWorkbench(source){
 const anchor='let state=createLevel({heroId:Number(ui.hero.value)})';
 assert.equal(source.split(anchor).length,2,'first-page init anchor');
 assert.equal(source.split('createLevel({heroId:').length,4,'init + role change + new attempt required');
 const s=source.replaceAll('createLevel({heroId:', 'createPetTrialLevel({heroId:');
 const where='let state=createPetTrialLevel(';
 const pre='const trialSwitch=new URLSearchParams(location.search).getAll("petStyles");\n'+
  'const petTrial=trialSwitch.length===1&&trialSwitch[0]==="1"?"bridge-guard-pet-styles-v1":undefined;\n'+
  'const createPetTrialLevel=({heroId})=>createLevel({heroId,petStyleTrial:petTrial});\n';
 let t=s.replace(where,pre+where);
 const once=(x,y)=>{assert.equal(t.split(x).length,2,'input surface changed: '+x);t=t.replace(x,()=>y);};
 // Preserve an ordinary quick tap. An OS-cancelled touch must not become a phantom attack
 // before its first simulation tick. Track sources separately so cancelling a second touch
 // never eats a real quick tap or same-button keyboard event.
 const queue=[
  'const pendingPetTouches=new Map();let acceptedPetTaps=0;',
  'const petInputOn=()=>!!petTrial&&state.petStyleTrial===petTrial&&!state.gateOpen;',
  'function petKeyTap(bit){tap|=bit;if(petInputOn())acceptedPetTaps|=bit;}',
  'function petTouchTap(id,bit){tap|=bit;if(petInputOn())pendingPetTouches.set(id,bit);}',
  'function endPetTouch(id,cancelled){',
  '  pointers.delete(id);const bit=pendingPetTouches.get(id);if(!bit)return;pendingPetTouches.delete(id);',
  '  if(!cancelled){acceptedPetTaps|=bit;return;}',
  '  if(!(acceptedPetTaps&bit)&&![...pendingPetTouches.values()].includes(bit))tap&=~bit;',
  '}',
  'function resetPetTaps(){acceptedPetTaps=0;if(pendingPetTouches.size)pendingPetTouches.clear();}',
 ].join('\n')+'\n';
 once('function clearInput(){keyboard.clear();pointers.clear();tap=0;',queue+'function clearInput(){keyboard.clear();pointers.clear();tap=0;resetPetTaps();');
 once('if(!keyboard.has(e.code))tap|=bit;','if(!keyboard.has(e.code))petKeyTap(bit);');
 once('pointers.set(e.pointerId,bit);tap|=bit;','pointers.set(e.pointerId,bit);petTouchTap(e.pointerId,bit);');
 once('b.addEventListener(type,e=>pointers.delete(e.pointerId));','b.addEventListener(type,e=>endPetTouch(e.pointerId,type!=="pointerup"));');
 once('globalThis.addEventListener(type,e=>pointers.delete(e.pointerId));','globalThis.addEventListener(type,e=>endPetTouch(e.pointerId,type!=="pointerup"));');
 once('const input=held()|tap;tap=0;','const input=held()|tap;tap=0;resetPetTaps();');
 return t;
}
// Return independent route contents. A caller chooses whether/where to serve them in a new build.
export async function candidatePetCombatAssets(){
 const [sim,cue,ui,kit]=await Promise.all([locked(new URL('simulation.mjs',levelRoot),simulationSHA),locked(new URL('readable-cue.mjs',levelRoot),cueSHA),locked(new URL('windbell-workbench-with-ridge.mjs',workbenchRoot),workbenchHash),readFile(new URL('pet-combat-kit.mjs',import.meta.url),'utf8')]);
 return Object.freeze({'simulation.mjs':simulationSource(sim),'readable-cue.mjs':cueSource(cue),'pet-combat-kit.mjs':kit,'workbench.mjs':wireTrialWorkbench(ui)});
}
