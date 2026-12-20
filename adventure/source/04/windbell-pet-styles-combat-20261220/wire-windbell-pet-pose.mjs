// Add to a NEW launcher snapshot after the base trial & UI composition are ready.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const before='const selected=state.players[0].id===roleLoaded?state:{...state,players:[{...state.players[0],id:roleLoaded}]};';
const after='const selected=state.players[0].id===roleLoaded?poseForPetDraw(state,roleLoaded):{...state,players:[{...state.players[0],id:roleLoaded}]};';
export function wirePetPoseWorkbench(source){
 assert.equal(source.split(before).length,2,'Draw boundary changed');
 assert.equal(source.split('playerLayer?.consume(state,events);').length,2,'Real event consumer changed');
 assert(!source.includes('poseForPetDraw'),'Projection was already applied');
 return 'import {poseForPetDraw} from "./pet-combat-pose.mjs";\n'+source.replace(before,after);
}
export async function withPetPoseAssets(assets){
 assert(!Object.hasOwn(assets,'pet-combat-pose.mjs'));assert(typeof assets['workbench.mjs']==='string');
 return Object.freeze({...assets,'workbench.mjs':wirePetPoseWorkbench(assets['workbench.mjs']),
  'pet-combat-pose.mjs':await readFile(new URL('pet-combat-pose.mjs',import.meta.url),'utf8')});
}
