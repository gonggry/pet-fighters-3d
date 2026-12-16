import { group, color, oval, cord, tuft, weld, limb, ease } from "./sculpt.js";
import { face, jacket } from "./atelier.js";
import { palette } from "./faces.js";
import { glove, shoe as boot } from "./gear.js";
import { feedback } from "./impact.js";
import { rig } from "./motion.js";
const honey = 0xffc040,
  vanilla = 0xffedcb;
function train(parent, id, base, coat, ink) {
  const tail = group(parent);
  if (id === 3 || id === 4 || id === 7 || id === 6) {
    const bushy = id === 3,
      otter = id === 6;
    const path = [
      [-0.16, 0.02, 0],
      [-0.4, -0.12, 0.01],
      [-0.74, -0.01, 0.012],
      [-1.025, 0.286, 0.015],
      [-1.06, 0.612, 0.055],
      [-0.92, 0.783, 0.107],
    ];
    if (otter) {
      path.splice(3);
      path.push([-1.06, 0.092, 0], [-1.16, 0.22, 0]);
    }
    const w = bushy ? 0.313 : otter ? 0.134 : 0.084;
    if (bushy || otter) {
      oval(
        tail,
        (x, y, z) =>
          color(base).lerp(
            color(bushy ? vanilla : 0x442139),
            ease((y - 0.32) * 6),
          ),
        -0.677,
        0.114,
        -0.052,
        w,
        bushy ? 0.713 : 0.58,
        w * 1.02,
        0.959,
        28,
        (v) => {
          v.x += v.y * v.y * 0.78;
          v.z *= 1 + 0.26 * v.y;
        },
      );
      if (bushy)
        tuft(
          tail,
          vanilla,
          -1.078,
          0.674,
          -0.035,
          0.132,
          0.26,
          0.108,
          0.19,
          0.56,
        );
    } else {
      cord(tail, base, path, w, 22, 10);
      oval(tail, vanilla, ...path.at(-1), w, w, w);
      for (let i of [2, 3, 4])
        oval(
          tail,
          id === 7 ? ink : 0xcc5f16,
          ...path[i],
          w * 1.13,
          w * 1.13,
          w * 1.13,
        );
    }
  } else if (id === 1) oval(tail, vanilla, -0.29, 0.016, 0, 0.14, 0.14, 0.14);
  if(id===1)tail.visible=false;
  weld(tail);
  const ribbon = group(parent);
  if (id === 3) {
    for (let i = 0; i < 2; i++) {
      const flap = tuft(
        ribbon,
        coat,
        -0.595,
        0.048 - i * 0.18,
        0,
        0.12,
        0.728 - i * 0.08,
        0.051,
        1.3 + i * 0.64,
      );
      flap.rotation.x = 0.19;
    }
    weld(ribbon);
  }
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
          ? 0.191
          : fox
            ? 0.208
            : 0.215;
    const sleeve = [0xffdfad,0xf6dae1,paws,0xd86a36,0xf89132,0x4489ce,0x965d46,0xe6dff5][id];
    const arm = limb(
      balance,
      "arm" + i,
      size * 0.714,
      sleeve,
      coat,
      id===7 ? ink : honey,
      0.738,
    );
    const leg = limb(
      balance,
      "leg" + i,
      width * 0.406,
      [paws,base,ink,ink,base,base,base,base][id],
      ink,
      coat,
      legs - 0.196,
    );
    glove(hand, id, size, -side);
    boot(shoe, id);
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
  for(const m of gloves){m.roughness=.49;m.metalness=.07}
  const original=gloves.map(m=>m.color.clone());
  function dress(wear){
    cloth.color.setHex(wear.includes("skin")?0x508bff:0x888888);
    cloth.emissive.setHex(wear.includes("skin")?0x83c4ff:0xffffff);
    gloves.forEach((m,i)=>{
      if(wear.includes("gloves")){m.color.setHex(0xffbd42);m.emissive.setHex(0x9b5414)}
      else {m.color.copy(original[i]);m.emissive.setHex(0)}
    });
  }
  return { root, head, pose, limbs, flash,dress };
}
