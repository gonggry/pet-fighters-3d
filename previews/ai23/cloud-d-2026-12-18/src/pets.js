import * as T from "three";
import {isNative,audit} from "./native-only/pins.js";
import { group, V } from "./sculpt.js";
import { palette } from "./faces.js";
import { material } from "./atelier.js";
import { expressions } from "./expression.js";
import { gaze } from "./gaze.js";
import { feedback } from "./impact.js";
import { rig } from "./motion.js";
import { meshes, isRebuilt } from "./cartridge.js";
import { landmarks, bindLimb, support } from "./retarget.js";

function finish(id,roughness,metalness=0) {
  const coat=material(id),m=coat.clone();
  m.onBeforeCompile=coat.onBeforeCompile;
  m.vertexColors=true;m.roughness=roughness;m.metalness=metalness;
  return m;
}
function attach(parent,name,g,pivot,material) {
  const t=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z);
  g.attributes.position.applyMatrix4(t);
  const o=new T.Mesh(g,material);
  o.name=name;
  o.castShadow=o.receiveShadow=true;
  parent.position.copy(pivot);parent.add(o);
  return o;
}
export function animal(id) {
  if(isNative(id)){audit("legacy-refused",{role:id,phase:"construct"});throw Error("native-only: forbidden legacy constructor "+id);}
  audit("legacy-construct",{role:id});
  if(!isRebuilt(id))throw Error("Missing Blender roster entry: "+id);
  const parts=meshes(id),rest=landmarks(id);
  const [, , , , , , h, , width, legs] = palette[id];
  const root=group(),balance=group(root),trunk=group(balance),head=group(balance);
  root.userData.rig="blender21";root.userData.legacyRole=id;
  const tail=group(balance),ribbon=group(balance);
  const fabric=finish(id,.82);
  const jacket=attach(trunk,"jacket",parts.torso,rest.torso,finish(id,.76));
  const skull=attach(head,"skull",parts.head,rest.head,fabric);
  // Sweep only the whiskers back in the raised fighting stance; their tips
  // should flex around the glove instead of defining an invisible hit zone.
  let whiskers;
  if(parts.whiskers){
    whiskers=attach(head,"whiskers",parts.whiskers,rest.head,fabric);
    const g=whiskers.geometry,p=g.attributes.position.clone();
    for(let i=0;i<p.count;i++){
      const d=Math.max(0,Math.abs(p.getX(i))-(id===0?.38:.23));
      p.setZ(i,p.getZ(i)-d*(id===0?.43:.67));
    }
    g.morphAttributes.position=[p];whiskers.updateMorphTargets();
  }
  const emote=expressions(skull,id,rest.cx,rest.scale);
  const look=gaze(skull,id,rest.cx);
  function animateFace(t,{attack,hurt,winner,guard,ko,menu},turn,lean) {
    emote(t,hurt,guard,attack,winner,ko);
    look(t,{hurt,guard,attack,win:winner,ko},turn,lean);
    if(whiskers)whiskers.morphTargetInfluences[0]=menu?0:.94+.06*Math.sin(4*t+id);
    skull.scale.y=1-.03*hurt+.012*winner;
  }
  if(parts.tail)attach(tail,"continuous-tail",parts.tail,rest.tail,fabric);
  if(parts.ribbon)attach(ribbon,"scarf",parts.ribbon,rest.ribbon,fabric);
  const limbs=[];
  for(const [i,suffix] of ["L","R"].entries()) {
    const side=i?1:-1;
    const mirror=p=>V(side*p.x,p.y,p.z);
    const hand=group(balance),shoe=group(balance);
    const glove=parts["glove"+suffix],sole=parts["shoe"+suffix];
    sole.computeBoundingBox();glove.computeBoundingBox();
    const heel=sole.boundingBox.getCenter(V());heel.y=.165;
    const wrist=mirror(rest.wrist),ankle=mirror(rest.ankle);
    const palm=mirror(rest.glove),shoulder=mirror(rest.shoulder),hip=mirror(rest.hip);
    const size=Math.max(.175,glove.boundingBox.getSize(V()).x*.48);
    const arm=bindLimb(balance,"arm"+i,parts["arm"+suffix],fabric,shoulder,wrist);
    const leg=bindLimb(balance,"leg"+i,parts["leg"+suffix],fabric,hip,ankle);
    attach(hand,"boxing-glove",glove,palm,finish(id,.38,.07)).userData.side=side;
    attach(shoe,"sneaker",sole,heel,finish(id,.59,.04)).userData.side=side;
    limbs.push({side,size,hand,shoe,arm,leg,palm,heel,shoulder,hip,
      cuff:wrist.sub(palm),sock:ankle.sub(heel),
      gloveEdge:support(glove),soleEdge:support(sole)});
  }
  const pose=rig({id,root,balance,trunk,head,expressions:animateFace,limbs,tail,ribbon,width,legs,h,rest});
  const flash=feedback(root);
  skull.material.customProgramCacheKey=()=>"portrait-rig21";
  const cloth=jacket.material;
  const gloves=limbs.map(l=>l.hand.children[0].material);
  function dress(wear){
    cloth.color.setHex(wear.includes("skin")?0x508bff:0x888888);
    cloth.emissive.setHex(wear.includes("skin")?0x83c4ff:0xffffff);
    for(const m of gloves) {
      m.color.setHex(wear.includes("gloves")?0xffbd42:0x888888);
      m.emissive.setHex(wear.includes("gloves")?0x9b5414:0xffffff);
    }
  }
  return { root,head,pose,limbs,flash,dress };
}
