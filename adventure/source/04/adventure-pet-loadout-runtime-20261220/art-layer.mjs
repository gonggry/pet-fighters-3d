// Assemble the art lane's authored delta from pinned source. No snapshot of
// the actual ai21 renderer nor the character assets is written or exported.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
const dir=new URL("../pet-art-loadout-20261220/",import.meta.url);
const wire="wire-pet-equipment-renderer.mjs",rig="loadout-art.mjs";
const pins={
  [wire]:{bytes:3526,sha256:"08cb8bb979528d6b6e62462bf7b4c5258e0b7f449082bd20b7903574d4083256"},
  [rig]:{bytes:11182,sha256:"bca36a9ecaa0ee280b566ffe31426748242647074de61f5eae15ab3044d60c8c"}
};
const sha=b=>createHash("sha256").update(b).digest("hex");
async function locked(n){
  const u=new URL(n,dir),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink());
  const b=await readFile(u);assert.equal(b.length,pins[n].bytes,n);
  assert.equal(sha(b),pins[n].sha256,n);
  return b.toString("utf8");
}
export async function buildArtLayer(renderer,workbench){
  assert.equal(typeof renderer,"string");assert.equal(typeof workbench,"string");
  const [,art]=await Promise.all([locked(wire),locked(rig)]);
  const {wirePetEquipmentRenderer,wirePetEquipmentWorkbench,petRendererURL,rigArtURL}=await import(new URL(wire,dir));
  assert.equal(petRendererURL,"/ai21-render/player-pet-loadout.mjs");
  assert.equal(rigArtURL,"/adventure/starter-gear/rig-art.mjs");
  return {renderer:wirePetEquipmentRenderer(renderer),rig:art,workbench:wirePetEquipmentWorkbench(workbench),inputs:pins};
}
