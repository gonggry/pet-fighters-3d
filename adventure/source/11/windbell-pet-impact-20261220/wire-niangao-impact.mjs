// Factory for a distinct candidate snapshot only. The v1/v2 launchers and their pins stay untouched.
import assert from 'node:assert/strict';
export function wireNiangaoImpactWorkbench(source){
 assert(!source.includes('createNiangaoImpact'),'Already wired');
 const once=(a,b)=>{assert.equal(source.split(a).length,2,'Impact UI anchor changed: '+a);source=source.replace(a,()=>b);};
 once('const byId=id=>','const petImpact=createNiangaoImpact();\nconst reducedPetImpact=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");\nconst byId=id=>');
 once('function readEvents(events){','function readEvents(events){\n  petImpact.consume(state,events);');
 once('function panel(next,tag,title,note,button){','function panel(next,tag,title,note,button){\n  if(next!=="running")petImpact.dismiss();');
 once('for(const a of [p,...state.enemies]){','const echo=petImpact.sample(state,mode);\n  if(echo)paintNiangaoImpact(cx,echo,{camera,floor:G,reducedMotion:reducedPetImpact?.matches===true});\n  for(const a of [p,...state.enemies]){');
 return 'import {createNiangaoImpact} from "./pet-impact-state.mjs";\nimport {paintNiangaoImpact} from "./pet-impact-art.mjs";\n'+source;
}
