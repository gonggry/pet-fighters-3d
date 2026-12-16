import { group, oval, weld, limb } from "./sculpt.js";
import { face, jacket, foxTrain } from "./atelier.js";
import { palette } from "./faces.js";
import { glove, shoe as boot } from "./gear.js";
import { feedback } from "./impact.js";
import { rig } from "./motion.js";
import { sculptTail } from "./tails.js";
const honey = 0xffc040,
  vanilla = 0xffedcb;
function train(parent, id, base, coat, ink) {
  const tail = group(parent), ribbon = group(parent);
  if(id===3){foxTrain(tail,ribbon);return {tail,ribbon};}
  if(id===4 || id===6 || id===7) sculptTail(tail,id,base,ink);
  else if(id===1) oval(tail,vanilla,-.193,.016,0,.14,.14,.14);
  if(id===1){tail.scale.setScalar(1.13);}
  if(id!==4 && id!==6 && id!==7) weld(tail);
  return { tail, ribbon };
}
export function animal(id) {
  const [base, coat, ink, paws, , , h, , width, legs] = palette[id];
  const panda = id === 2,
    fox = id === 3,
    bun = id === 1,
    tiger = id === 7;
  const root = group(),
    balance = group(root),
    trunk = group(balance),
    head = group(balance);
  const expressions = face(id, head);
  jacket(id,trunk);
  const { tail, ribbon } = train(balance, id, base, coat, ink);
  const limbs = [];
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1,
      hand = group(balance),
      shoe = group(balance);
    const size = panda
      ? 0.246
      : tiger
        ? 0.237
        : bun
          ? 0.207
          : fox
            ? 0.208
            : id===5 ? .246 : id===0 ? .243 : .224;
    const sleeve = [0xffdfad,0xf6dae1,paws,0xd86a36,0xf89132,0x4489ce,0x965d46,0xe6dff5][id];
    const arm = limb(
      balance,
      "arm" + i,
      size * 0.714,
      sleeve,
      coat,
      id===7 ? ink : honey,
      0.738,
      j => {
        if(id===7)return [6,7,11,12].includes(j)?0x482e50:0xffedeb;
        if(id===3)return j>=8?0x332837:sleeve;
        if(id===4)return j<6?0xa72d36:j===6?0xffe1b0:sleeve;
        if(id===1)return j<6?0x913768:j===6?0xffebe2:sleeve;
        if(id===5)return j<7?sleeve:j===7?0xffeeee:0x48456c;
        if(id===0)return j===7?0xff6524:j===8?0x391d40:sleeve;
        return sleeve;
      },
    );
    const leg = limb(
      balance,
      "leg" + i,
      width * 0.406,
      [paws,base,ink,ink,base,base,base,base][id],
      ink,
      coat,
      legs - 0.196,
      j => {
        if(id===7)return [6,7,10,11].includes(j)?0x493550:0xffebf0;
        return [0x986048,0xffede5,0x302430,0x36222a,0xffdab6,0xfcddcb,0x684136][id];
      },
    );
    glove(hand, id, size, -side);
    boot(shoe, id, side);
    limbs.push({ hand, shoe, arm, leg, side, size });
  }
  const pose = rig({
    id,
    root,
    balance,
    trunk,
    head,
    expressions,
    limbs,
    tail,
    ribbon,
    width,
    legs,
    h,
  });
  const flash=feedback(root);
  const cloth=trunk.getObjectByName("jacket").material;
  const gloves=limbs.map(({hand})=>hand.children.find(x=>x.isMesh).material);
  for(const m of gloves){m.roughness=.38;m.metalness=.07}
  const original=gloves.map(m=>m.color.clone());
  function dress(wear){
    cloth.color.setHex(wear.includes("skin")?0x508bff:0x888888);
    cloth.emissive.setHex(wear.includes("skin")?0x83c4ff:0xffffff);
    gloves.forEach((m,i)=>{
      if(wear.includes("gloves")){m.color.setHex(0xffbd42);m.emissive.setHex(0x9b5414)}
      else {m.color.copy(original[i]);m.emissive.setHex(0xffffff)}
    });
  }
  return { root, head, pose, limbs, flash,dress };
}
