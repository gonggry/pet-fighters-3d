// Build a standalone ESM graph in memory. There is no approved Core entry before source review.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";

const CORE=Object.freeze({
 factory:"../adventure-stage5-armor-state-20261220/candidate.mjs",
 builder:"buildCopperRainArmorStateDraft",
 manifest:"../adventure-stage5-armor-state-20261220/candidate-pins.json",
 kitSource:"../adventure-stage5-folded-armor-20261220/stage5-armor.mjs",
 portableSHA:"eb532117d5289ceb466ca2480ae973b146140ca48d14289e6daef59bc298102c",
 priorSHA:"604c624407cca4827199790d39b7ff0c06ddbe451f44c361a2caf4c225f32178",
 inputs:Object.freeze([
  ["../adventure-stage5-armor-state-20261220/candidate.mjs","9c9c15baa3b6d5b7721002d07f482af3fd277b324b2f840cbe0bb290e185c3a9"],
  ["../adventure-stage5-armor-state-20261220/candidate-pins.json","9eea4c1083d3cdb85b91b50202096f0015467fc877e5f8152d27c3c7770f15e1"],
  ["../adventure-stage5-copper-rain-armor-20261220/candidate.mjs","23a64cca8f6f749f69287f9aac5562cd23085721ecd2c8cee44c5644a83cf10b"],
  ["../adventure-stage5-copper-rain-armor-20261220/candidate-pins.json","0714a609aec07ef276de063c859a25b0e784ab2bdef4f0b0329a0e3fbb06b124"],
  ["../adventure-stage5-copper-rain-core-20261220/copper-rain-corridor.mjs","8d3751768e4a40eaf28175be6b9c16d8af5f577f10f44b3c34011cafef1378db"]
 ])
});
const files=Object.freeze({
 authority:["../adventure-stage5-armor-authority-20261220/authority.mjs","f421baf4415461d8c4468a71882a633cdba10907b63bcd881fd09b81958c99d9"],
 kit:["../adventure-stage5-folded-armor-20261220/stage5-armor.mjs","c1e3cf54a9daeb9434953dcdabeb58f2cd9559ee90a9cb553cedb28df013b7e8"],
 fourth:["../adventure-stage4-weapon-authority-20261220/authority.mjs","b7f104210358cb5435ac62100d96fd726b09cde095ea9e8384dae2cf47e6fec5"],
 weapon:["../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs","e38669ad5644b3310d2c9191a06fcf83005e5bfe7b2b044200a032e3a088a16e"],
 input:["../adventure-stage4-input-20261220/stage4-input.mjs","7af68e47a39231e061d26e9ae6ac466544228e0ac5cbc692b4c924d35f8fa37c"],
 focus:["../adventure-stage4-focus-boundary-qa-20261220/focus-boundary.mjs","4a745382ed127f15913fc5b194bc1691b707e58bef6cf5c15db89b3dddeab72d"],
 derive:["../adventure-stage4-focus-boundary-qa-20261220/derive-input.mjs","f400e636e8212c630b09331fc4436f2d1eca0c4964f8f1d77e97a1884500780f"],
 art:["../copper-rain-gallery-canvas-20261220/rain-gallery-view.mjs","c17e5f92e85283e4512a38c04a9a7ab58a351ae78000f9a8ceb9cc0374d3f9a2"],
 impact:["../copper-rain-gallery-impact-20261220/contact-view.mjs","6a585fd8ddae8fd5ab517c5abf9137c290af2bdd35d27bb5ae91b453d623b8d9"],
 view:["../copper-rain-gallery-dom-20261220/rain-gallery-view.mjs","78bb96a7567f65235939934765852fd145bbb17e906b47ea85ef5b89a3bb5259"],
 css:["../copper-rain-gallery-dom-20261220/rain-gallery-view.css","6f5ba4cf7dfb362a0de79236703a7cf12baaea52ef8c7c50ece13158693a7f35"]
});
const at=p=>new URL(p,import.meta.url),sha=b=>createHash("sha256").update(b).digest("hex");
const shellCSS="\nbody.cr5-practice-body{margin:0;background:#10222c;color:#eae7df;padding:max(.35rem,env(safe-area-inset-top,0px)) max(.35rem,env(safe-area-inset-right,0px)) max(.45rem,env(safe-area-inset-bottom,0px)) max(.35rem,env(safe-area-inset-left,0px));font:1rem/1.4 system-ui,sans-serif}#rain-practice{max-width:58rem;margin:auto}#rain-practice-label,#rain-practice-status{margin:.25rem .2rem;font-size:.85em}#rain-practice-label{color:#c1d7db}#rain-practice-status[hidden],#rain-practice-view[hidden]{display:none!important}\n";
const one=(s,label)=>{const i=s.indexOf(label);assert(i>=0&&i===s.lastIndexOf(label),"Drift in "+label);return i;};
const swap=(s,a,b)=>{const i=one(s,a);return s.slice(0,i)+b+s.slice(i+a.length);};
const sourceMap=Object.freeze({"practice.html":["practice.html"],"practice.mjs":["practice.mjs"]});
async function pinned(path,expected){
 const info=await lstat(at(path));assert(info.isFile()&&!info.isSymbolicLink(),path);
 const b=await readFile(at(path));if(expected)assert.equal(sha(b),expected,path);return b;
}
// Extract exact existing Fourth read logic. Do not expose its old weapon writers or duplicate persistence semantics here.
export function wireFourthReceipt(s,ref){
 assert.equal(sha(s),files.fourth[1],"Expected exact fourth authority source");
 const actual=s.slice(one(s,"function inspect(storage){"),one(s,"// Host injection only."));
 const lines=[
  ...["export const WEAPON_ORIGIN=","export const WEAPON_KEY=","const ownedHashFields=","const reply=","const owned=","const canonical="]
   .map(prefix=>{const i=one(s,prefix);const j=s.indexOf("\n",i);assert(j>i);return s.slice(i,j);})
 ];
 assert(!/setItem|removeItem|clear\(/.test(actual));
 return 'import {isStageFourWeaponRecord} from '+JSON.stringify(ref)+";\n"+lines.join("\n")+"\n"+actual;
}
export function wireArmorAuthority(s,ref){
 assert.equal(sha(s),files.authority[1],"Expected exact fifth authority source");
 s=swap(s,"'../adventure-stage4-weapon-authority-20261220/authority.mjs'",JSON.stringify(ref("stage4-receipt.mjs")));
 s=swap(s,"import {COPPER_RAIN_CORRIDOR} from '../adventure-stage5-copper-rain-core-20261220/copper-rain-corridor.mjs';\nimport {createCopperRainArmorCandidate,isCopperRainArmorCandidateRun} from '../adventure-stage5-copper-rain-armor-20261220/candidate.mjs';",
  "import {COPPER_RAIN_CORRIDOR,createCopperRainCorridor as createCopperRainArmorCandidate,isCopperRainCorridorRun as isCopperRainArmorCandidateRun} from "+JSON.stringify(ref("core.mjs"))+";");
 return swap(s,"'../adventure-stage5-folded-armor-20261220/stage5-armor.mjs'",JSON.stringify(ref("folded-rib-armor.mjs")));
}
async function approvedCore(){
 const ancestors=Object.fromEntries(await Promise.all(CORE.inputs.map(async ([path,digest])=>[path,await pinned(path,digest)])));
 const m=await import(at(CORE.factory));
 const draft=await m[CORE.builder]();
 assert.deepEqual(draft.manifest,JSON.parse(ancestors[CORE.manifest]),"Approved readonly armor-state manifest changed");
 assert.equal(draft.manifest.beforePortable.sha256,CORE.priorSHA);
 assert.deepEqual(draft.manifest.outputField,{name:"armorState",states:["not-equipped","ready","spent"]});
 assert.equal(sha(draft.source),CORE.portableSHA,"Approved portable core changed");
 return draft.source;
}
export async function composePractice({query}){
 assert.equal(query,"?stage5Practice=1");const ref=name=>"./"+name+query;
 const portable=await approvedCore();
 const b=Object.fromEntries(await Promise.all(Object.entries({...files,...sourceMap}).map(async ([k,a])=>[k,await pinned(...a)])));
 const transform=await import(at(files.derive[0]));
 const correctWarning=swap(b.view.toString(),"离开斜纹格。积水将涨。","离开角框格。积水将涨。");
 const view=swap(swap(correctWarning,
  'phase==="paused"?act("resume","继续"):null','phase==="paused"?act("resume","继续",s.canResume!==false):null'),
  "onAction?.(a.id);","onAction?.(a.id,{keyboard:e.detail===0,wasFocused:doc.activeElement===button,originControl:button});");
 const assets=new Map([
  ["",b["practice.html"]],["practice.css",b.css.toString()+shellCSS],["practice.mjs",b["practice.mjs"]],
  ["authority.mjs",wireArmorAuthority(b.authority.toString(),ref)],
  ["core.mjs",swap(portable,JSON.stringify(CORE.kitSource),JSON.stringify(ref("folded-rib-armor.mjs")))],
  ["folded-rib-armor.mjs",b.kit],["stage4-receipt.mjs",wireFourthReceipt(b.fourth.toString(),ref("stage4-weapon.mjs"))],
  ["stage4-weapon.mjs",b.weapon],["input.mjs",transform.deriveKeyboardScopedInput(b.input.toString())],
  ["focus.mjs",b.focus],
  ["impact.mjs",swap(b.impact.toString(),'"../copper-rain-gallery-canvas-20261220/rain-gallery-view.mjs"',JSON.stringify(ref("rain-scene.mjs")))],
  ["rain-scene.mjs",b.art],["view.mjs",view]
 ].map(([name,bytes])=>[name,Buffer.from(bytes)]));
 for(const [name,asset] of assets){
  if(!name.endsWith(".mjs"))continue;
  const source=asset.toString();
  assert(!/^import .*['"](?:node:|data:|\.\.\/)/m.test(source),name);
 }
 return {assets,portableCoreSHA:sha(portable),
  inputs:Object.freeze(Object.fromEntries([...Object.entries({...files,...sourceMap}).map(([k,[p]])=>[p,sha(b[k])]),...CORE.inputs]))};
}
