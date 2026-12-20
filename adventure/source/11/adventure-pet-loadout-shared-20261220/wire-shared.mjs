// Pure transformations of the already sealed v2 source. The renderer remains
// derived in memory; this file carries no original meshes, atlas, or bundle.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";

export const originalRenderer="/ai21-render/player.mjs";
export const sharedRenderer="/ai21-render/player-pet-shared.mjs";
export const rigModule="/adventure/starter-gear/rig-art.mjs";
export const gearModule="/adventure/starter-gear/starter-gear.mjs";
export const v2RendererSHA="70c9936e5a5e847feddb9998d542fbea18a965c68b0f9cd6cd431d6f1c519c75";
const trial="bridge-guard-pet-styles-v1";

function swap(s,anchor,edited){
  const i=s.indexOf(anchor);
  assert(i>=0&&i===s.lastIndexOf(anchor),"Expected one exact shared-renderer anchor: "+anchor);
  return s.slice(0,i)+edited+s.slice(i+anchor.length);
}

export function wireSharedWorkbench(source){
  assert(source.includes("poseForPetDraw")&&source.includes(trial),"The sealed pet trial and v2 pose adapter are required");
  return swap(source,'import(artModule).then(c=>c.createOriginalPlayerLayer',
    'import(petTrial==="'+trial+'"&&artModule==="'+originalRenderer+'"?'+JSON.stringify(sharedRenderer)+':artModule).then(c=>c.createOriginalPlayerLayer');
}

export function wireSharedPlayer(source){
  const body=Buffer.from(source,"utf8");
  assert.equal(createHash("sha256").update(body).digest("hex"),v2RendererSHA,"The v2 derived renderer is not the sealed source");
  let s=body.toString("utf8");
  const eager='import {mountPetLoadoutArt as __petMount} from "'+rigModule+'";\n'+
              'import {getAdventureStartingGear as __petGear} from "'+gearModule+'";\n';
  const lazy='let __petInputsPending=null;\n'+
    'function __petInputs(id){\n'+
    ' if(id!==0&&id!==3&&id!==4)return null;\n'+
    ' return __petInputsPending??=Promise.all([import("'+rigModule+'"),import("'+gearModule+'")]).then(([art,gear])=>{\n'+
    '  if(typeof art.mountPetLoadoutArt!=="function"||typeof gear.getAdventureStartingGear!=="function")throw Error("Invalid pet art modules");\n'+
    '  return Object.freeze({mount:art.mountPetLoadoutArt,read:gear.getAdventureStartingGear});\n'+
    ' }).catch(()=>{__petInputsPending=null;return null;});\n'+
    '}\n';
  s=swap(s,eager,lazy);
  s=swap(s,'if(await vx(t),!s())return null;const __petOwner={};',
    'if(await vx(t),!s())return null;const __petWait=__petInputs(t);let __petApi=null;if(__petWait){__petApi=await __petWait;if(!s())return null;}const __petOwner={};');
  s=swap(s,'__petFit=__petMount(E,_,__petGear(_,__petContext),__petContext);',
    '__petFit=__petApi&&_===t?__petApi.mount(E,_,__petApi.read(_,__petContext),__petContext):null;');
  assert(!s.includes("__petMount(")&&!s.includes("__petGear("),"Eager art callback was left behind");
  return s;
}
