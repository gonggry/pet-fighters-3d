// Build-time source overlay. Nothing is loaded or enabled by the frozen site.
export const simulationSHA='0b652578681b2e624356cb164232d1b46d8503fafa09441ffa975906f56846d5';
export const cueSHA='edd1e002d429225bdf993369ccc1dd895f53aac21a6623a2b2fdc4ef07b6d6d7';
const sub=(s,a,b)=>{if(!s.includes(a)||s.lastIndexOf(a)!==s.indexOf(a))throw new Error('Source mismatch: '+a);return s.replace(a,()=>b);};
export function simulationSource(src){
 let s=sub(src,'import { K, LEVEL }','import {enableFirstGuardStyle,latchPetMove,petMoveFor,notePetBlock,petHitVelocity} from "./pet-combat-kit.mjs";\nimport { K, LEVEL }');
 s=sub(s,'if (actor.act !== act','if (act !== "hit" && actor.petMove) delete actor.petMove;\n  if (actor.act !== act');
 s=sub(s,'function createLevel({heroId=0}={})','function createLevel({heroId=0,petStyleTrial}={})');
 s=sub(s,'version:1, levelId:LEVEL.id,','...(enableFirstGuardStyle(petStyleTrial,heroId)?{petStyleTrial}:{}),\n    version:1, levelId:LEVEL.id,');
 s=sub(s,'action(p,"hit",17);p.chain=1;','const m=latchPetMove(s,p);action(p,"hit",m?.lock??17);p.chain=1;');
 s=sub(s,'p.act==="hit"?dir*3:','p.act==="hit"?petHitVelocity(p,dir):');
 s=sub(s,'if(p.age===2) fire(s,out,"swish",{seat:p.seat});\n  if(p.age!==6) return;','const active=petMoveFor(p);const mark=active?{moveId:active.id}:{};\n  if(p.age===2) fire(s,out,"swish",{seat:p.seat,...mark});\n  if(p.age!==(active?.activeAt??6)) return;');
 s=sub(s,'Math.abs(a.x-p.x)<=107','Math.abs(a.x-p.x)<=(active?.reach??107)');
 s=sub(s,'outcome:e?"armored":"miss",target:','...mark,outcome:e?"armored":"miss",target:');
 s=sub(s,'outcome:"hit",target:e.key,damage','...mark,outcome:"hit",target:e.key,damage');
 return sub(s,'if(outcome==="hit"){\n    p.hp','notePetBlock(s,p,e,outcome);\n  if(outcome==="hit"){\n    p.hp');
}
export function cueSource(src){
 let s='import {nextPetMove} from "./pet-combat-kit.mjs";\n'+src;
 s=sub(s,'const recovering=state.enemies','const style=nextPetMove(state,p,state.tick+1);\n  const recovering=state.enemies');
 s=sub(s,'e.until-state.tick>=7','e.until-state.tick>=((style?.activeAt??6)+1)');
 s=sub(s,'Math.abs(recovering.x-p.x)<=107','Math.abs(recovering.x-p.x)<=((style?.reach??107)+(style?.approach??0))');
 return sub(s,'text:p.act==="guard"?"反打机会','text:style?(p.act==="guard"?"松开防御，按 J":"按 J")+" · "+style.caption:p.act==="guard"?"反打机会');
}
