import { pi, max, min, abs, ease, mix, sin, cos, clamp, V } from "./sculpt.js";
import { Quaternion } from "three";
import { ConvexHull } from "three/addons/math/ConvexHull.js";
import { specialHits, ultCount, extent, reach, K } from "./game.js";

// Preserve contact frames without bringing the limb to rest at every intermediate key.
function tangent(keys, i) {
  if (i <= 0 || i >= keys.length - 1) return 0;
  const [x, y] = keys[i],
    [a, b] = keys[i - 1],
    [c, d] = keys[i + 1];
  const l = (y - b) / (x - a),
    r = (d - y) / (c - x);
  return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
}
function path(t, keys) {
  for (let j = 1; j < keys.length; j++) {
    const [a, u] = keys[j - 1],
      [b, v] = keys[j];
    if (t <= b) {
      const s = clamp((t - a) / (b - a));
      return (
        mix(u, v, ease(s)) +
        (b - a) *
          s *
          (1 - s) *
          ((1 - s) * tangent(keys, j - 1) - s * tangent(keys, j))
      );
    }
  }
  return keys.at(-1)[1];
}
const jab = [
  [0, 0],
  [2, -0.12],
  [4, 0.19],
  [6, 1],
  [7, 0.97],
  [10, 0.55],
  [14, 0.06],
  [17, 0],
];
const cross = [
  [0, 0],
  [2.6, -0.19],
  [4.4, 0.3],
  [6, 1],
  [7.5, 0.97],
  [10, 0.74],
  [14, 0.19],
  [17, 0],
];
const shin = [
  [0, 0],
  [4, 0],
  [6, 0.12],
  [9, 1],
  [11, 0.94],
  [14, 0.33],
  [17, 0.02],
  [21, 0],
];
const knee = [
  [0, 0],
  [2, 0.07],
  [5, 1],
  [8, 0.96],
  [10, 0.95],
  [14, 0.84],
  [17, 0.64],
  [20, 0],
  [26, 0],
];
const anticipate = [
  [0, 0],
  [2, 0.88],
  [3.7, 0.49],
  [5.6, 0],
];
const handFollow = [
  [0, 0],
  [6, 0],
  [9, 1],
  [13, 0.44],
  [17, 0],
];
const footFollow = [
  [0, 0],
  [9, 0],
  [12, 1],
  [18, 0.36],
  [23, 0],
];
const landing = [
  [0, 0],
  [1.9, 1],
  [4.8, 0.12],
  [5.8, -0.09],
  [7, 0],
];
const castFrames = [12];
const kickPrep = [
  [0, 0],
  [3, 0.94],
  [5, 0.83],
  [8, 0],
];
const hitTimes = specialHits.map((_, i) =>
  Array.from(
    { length: ultCount[i] },
    (_, j) => 29 + j * Math.floor(24 / ultCount[i]),
  ),
);
export function motion(p, sub = 0) {
  const t = (p.len || 0) - (p.left || 0) + sub;
  const isHit = p.act === "hit",
    kick = isHit && p.chain === 3,
    crossing = isHit && p.chain === 2;
  const ult = p.act === "super",
    skill = p.act === "two",
    cast = p.act === "one",
    hands = [0, 0];
  let force = 0,
    wind = 0,
    chamber = 0,
    follow = 0;
  if (isHit) {
    force = path(t, kick ? shin : crossing ? cross : jab);
    wind = path(t, kick ? kickPrep : anticipate);
    if (kick) chamber = path(t, knee);
    else hands[crossing ? 1 : 0] = max(0, force);
    follow = path(t, kick ? footFollow : handFollow);
  } else if (ult || cast || skill) {
    const frames = ult
      ? hitTimes[p.id]
      : skill
        ? specialHits[p.id]
        : castFrames;
    const span = frames.length > 1 ? min(frames[1] - frames[0], 9) : 10;
    const go = frames[0];
    // Load the hips first. Let a longer special keep winding instead of holding a still pose.
    wind =
      (0.72 * ease(t / (ult ? 9 : 4)) + 0.28 * ease(t / (go - 4))) *
      (1 - ease((t - go + 6) / 5));
    for (let [j, f] of frames.entries()) {
      const reach =
        ease((t - f + min(4, span)) / min(4, span)) *
        (1 - ease((t - f) / min(8, span + 1)));
      const side = (j + (p.id === 0 || p.id === 7 ? 1 : 0)) % 2;
      hands[side] = max(hands[side], reach);
      if (
        cast ||
        ((p.id === 2 || p.id === 5 || p.id === 1) && frames.length === 1)
      )
        hands[1] = reach;
      force = max(force, reach);
    }
    const end = frames.at(-1),
      release = Math.min(16, p.len - end);
    follow =
      ease((t - end) / 3) *
      (1 - ease((t - end - 3) / Math.max(1, release - 3)));
  }
  return {
    t,
    force,
    wind,
    hands,
    kick: kick ? force : 0,
    chamber,
    follow,
    crossing,
    ult,
    skill,
    cast,
  };
}

// Critically damped response to a moving target. Preserve both position and
// velocity across a change of move, including a cancelled wind-up or a hit.
export function spring() {
  let x,
    v = 0;
  return (target, rate, dt, reset = false) => {
    if (x === undefined || reset) {
      x = target;
      v = 0;
    } else if (dt > 0) {
      const decay = Math.exp(-rate * dt);
      const offset = x - target;
      const w = v + rate * offset;
      x = target + (offset + w * dt) * decay;
      v = (v - rate * w * dt) * decay;
    }
    return x;
  };
}

// Remove the pose discontinuity, then release the residual over a short window.
// This is in skeleton space, before the arm and leg two-bone solvers.
function jointTransition() {
  const offset = V(),
    velocity = V(),
    carry = V(),
    prev = V();
  let age = 1;
  return (point, changed, duration, dt, reset, pin = 0, mirror = false) => {
    if (mirror) {
      prev.x *= -1;
      velocity.x *= -1;
    }
    if (reset) {
      age = 1;
      velocity.setScalar(0);
    } else if (dt === 0) return point.copy(prev);
    else {
      if (changed) {
        offset.subVectors(prev, point);
        carry.copy(velocity).clampLength(0, 4.2);
        age = 0;
      }
      age += dt;
      if (age < duration) {
        const u = age / duration,
          remain = 1 - ease(pin);
        point.addScaledVector(offset, (1 - ease(u)) * remain);
        point.addScaledVector(carry, age * (1 - u) ** 2 * remain);
      }
      velocity.subVectors(point, prev).multiplyScalar(1 / dt);
    }
    prev.copy(point);
    return point;
  };
}
// Support phase has constant world speed. The returning foot follows a cubic
// with matching velocity at lift-off and landing; no march when pressing a wall.
export function footfall(phase) {
  const u = (((phase / (pi * 2)) % 1) + 1) % 1;
  const support = 0.43;
  if (u < support) return { x: (support / 2 - u) * 1.64, lift: 0, pitch: 0 };
  const v = (u - support) / (1 - support);
  return {
    x: (support / 2 - u + ease(v)) * 1.64,
    lift: sin(v * pi) ** 2,
    pitch: sin(v * pi) * cos(v * pi) * 1.37,
  };
}
// An oval clearance volume follows the head instead of disabling collision
// protection at the first active strike frame. Add extra room on the cheeks;
// permit a close overhead guard without putting the glove through the face.
const cheekRadius = [.56,.39,.459,.391,.478,.521,.435,.427];
export function clearGloveFromFace(point, center, size, id, side) {
  const rx = size + cheekRadius[id];
  const ry = size + cheekRadius[id] * .86;
  const rz = size + cheekRadius[id] * .92;
  let x = point.x - center.x, y = point.y - center.y, z = point.z - center.z;
  let d = Math.hypot(x / rx, y / ry, z / rz);
  if (d >= 1) return point;
  if (d < .0001) { x = 0; y = 0; z = rz * -side; d = 1; }
  return point.set(center.x + x / d, center.y + y / d, center.z + z / d);
}

const rate = [3.7, 5.52, 3.15, 5.02, 5.37, 4.6, 4.91, 3.93];
const stance = [0.392, 0.343, 0.456, 0.423, 0.395, 0.323, 0.393, 0.456];
// The rebuilt tails extend behind -Z in their Blender bind pose. Rotate
// around the attached root towards the floor normal, including during a fall.
function clearTurnaroundTail(tail,balance) {
  const mesh=tail.children[0];
  if(!mesh)return ()=>{};
  const vertices=mesh.geometry.attributes.position.array;
  const q=new Quaternion(),v=V(),up=V(),axis=V(),tip=V();
  return height=>{
    up.set(0,1,0).applyQuaternion(q.copy(balance.quaternion).invert());
    const origin=height+balance.position.y+up.dot(tail.position);
    for(let iteration=0;iteration<6;iteration++) {
      v.copy(up).applyQuaternion(q.copy(tail.quaternion).invert());
      let low=Infinity,index=0;
      for(let i=0;i<vertices.length;i+=3) {
        const y=vertices[i]*v.x+vertices[i+1]*v.y+vertices[i+2]*v.z;
        if(y<low){low=y;index=i;}
      }
      if(low+origin>=.002)return;
      tip.fromArray(vertices,index).applyQuaternion(tail.quaternion);
      axis.crossVectors(tip,up);
      if(axis.lengthSq()<1e-8)return;
      const radius=tip.length();
      const angle=Math.asin(Math.max(-1,Math.min(1,(.009-origin)/radius)))-
        Math.asin(Math.max(-1,Math.min(1,low/radius)));
      tail.quaternion.premultiply(q.setFromAxisAngle(axis.normalize(),angle));
    }
  };
}
// At knockdown the body rolls onto the mat. The support point can move
// from the sole to the elbow or cheek in a single frame. Use the deformed
// vertices at that instant rather than sinking the body into a fixed pivot.
function settleOnMat(root,balance) {
  root.updateMatrixWorld(true);
  const v=V();
  let lowest=0;
  balance.traverse(o=>{
    if(!o.isMesh)return;
    const p=o.geometry.attributes.position;
    const m=o.matrixWorld.elements;
    for(let i=0;i<p.count;i++){
      if(o.isSkinnedMesh || o.morphTargetInfluences)o.getVertexPosition(i,v);
      else v.fromBufferAttribute(p,i);
      const y=m[1]*v.x+m[5]*v.y+m[9]*v.z+m[13];
      if(y<lowest)lowest=y;
    }
  });
  if(lowest<0)balance.position.y-=lowest/root.scale.y;
}
// Keep the same convex hull used for collision clearance. For a linear
// projection on a convex hull, a vertex with no increasing incident edge
// is a global support point. Walk its original edges instead of scanning
// every hull vertex for each proposed separating plane.
const surfaceCache=new WeakMap(), shapeCache=new Map();
function surfacePoints(mesh,id) {
  if(surfaceCache.has(mesh))return surfaceCache.get(mesh);
  const key=id+":"+mesh.name+":"+(mesh.userData.side??0);
  let surface=shapeCache.get(key);
  if(!surface){
    const source=mesh.geometry.attributes.position;
    const all=Array.from({length:source.count},(_,i)=>V().fromBufferAttribute(source,i));
    const hull=new ConvexHull().setFromPoints(all);
    const index=new Map(), links=[];
    function add(p) {
      let k=index.get(p);
      if(k===undefined){k=index.size;index.set(p,k);links.push(new Set());}
      return k;
    }
    for(const f of hull.faces){
      let e=f.edge;
      do{
        const a=add(e.head().point),b=add(e.tail().point);
        links[a].add(b);links[b].add(a);e=e.next;
      }while(e!==f.edge);
    }
    const offsets=new Uint32Array(links.length+1), neighbors=new Uint32Array(links.reduce((n,row)=>n+row.size,0));
    let next=0;
    for(let i=0;i<links.length;i++){
      offsets[i]=next;
      for(const v of links[i])neighbors[next++]=v;
    }
    offsets[links.length]=next;
    const points=Float32Array.from(index.size?[...index.keys()].flatMap(p=>p.toArray()):source.array);
    surface={points,offsets,neighbors,last:0};
    shapeCache.set(key,surface);
  }
  surfaceCache.set(mesh,surface);
  return surface;
}
function far(surface,{x,y,z}) {
  const {points,offsets,neighbors}=surface;
  if(offsets.length>1){
    let index=surface.last, p=index*3;
    let edge=points[p]*x+points[p+1]*y+points[p+2]*z;
    for(;;){
      let next=index,best=-Infinity;
      for(let j=offsets[index],end=offsets[index+1];j<end;j++){
        const k=neighbors[j],p=k*3;
        const v=points[p]*x+points[p+1]*y+points[p+2]*z;
        if(v>best){best=v;next=k;}
      }
      if(best<=edge){
        surface.last=index;
        // Near a face or edge normal, roundoff can hide a strictly
        // increasing edge. Retain the exact previous full scan there.
        if(edge-best>16*Number.EPSILON*(Math.abs(x)+Math.abs(y)+Math.abs(z)))return edge;
        break;
      }
      index=next;edge=best;
    }
  }
  let edge=-Infinity;
  for(let i=0;i<points.length;i+=3){
    const v=points[i]*x+points[i+1]*y+points[i+2]*z;
    if(v>edge)edge=v;
  }
  return edge;
}

// Both body and face are fixed convex support shapes in this query. Find
// the minimum outward shift accepted by any separating plane; evaluating
// alternatives avoids discontinuities when the nearest plane changes.
const sections=[1,.52,1.68,.16,0];
const slopes=[0,.34,.85,1.75];
function blocker(control,name,id,margin) {
  const body=control.getObjectByName(name),a=surfacePoints(body,id);
  const n=V(),axis=V(),invBody=new Quaternion(),invGear=new Quaternion(),delta=V();
  let gear;
  function gap(x,y,z){
    n.set(x,y,z);
    const lead=far(a,axis.copy(n).applyQuaternion(invBody).multiply(body.scale));
    const trail=far(gear,axis.copy(n).negate().applyQuaternion(invGear));
    return lead+trail+margin*n.length()-n.dot(delta);
  }
  function prepare(b,group){
    delta.subVectors(b,control.position);
    if(delta.lengthSq()>3.55)return false;
    invBody.copy(control.quaternion).invert();
    invGear.copy(group.quaternion).invert();
    gear=surfacePoints(group.children[0],id);
    return true;
  }
  function radial(b,group){
    if(!prepare(b,group))return;
    const {x,y,z}=delta,len=Math.hypot(y,z);
    const yy=len>.001?y/len:-1, zz=len>.001?z/len:0,xx=x/Math.max(len,.1);
    let push=Infinity;
    for(const ratio of sections){
      const need=gap(xx*ratio,yy,zz);
      if(need<=0)return;
      push=Math.min(push,need);
    }
    b.y+=yy*push;b.z+=zz*push;
  }
  function tangent(b,group,outX,outZ) {
    if(!prepare(b,group))return 0;
    const {x,y,z}=delta;
    const sx=x<0?-1:1,sy=y<0?-1:1,sz=z<0?-1:1;
    // Common cases: already above, below, or extended in front.
    if(gap(sx,0,0)<=0||gap(0,sy,0)<=0||gap(0,0,sz)<=0)return 0;
    let push=gap(outX,0,outZ);
    if(push<=0)return 0;
    // sample planes around and through the chosen outward ray
    const probe=(x,y,z)=>{
      if(push<=0)return;
      const projection=x*outX+z*outZ,need=gap(x,y,z);
      if(need<=0)push=0;
      else if(projection>.035)push=Math.min(push,need/projection);
    };
    for(const k of slopes){
      probe(sx*k,sy,outZ);
      probe(sx,sy*k,outZ);
      probe(sx,sy*k,0);
      probe(outX,sy*k,outZ);
      probe(sx,sy*k,sz);
    }
    // A radial support normal is often nearly tangent to a rounded belly.
    const r=Math.hypot(x,y,z);
    if(r>.01)probe(x/r,y/r,z/r);
    return push;
  }
  return {radial,tangent};
}
export function rig({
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
  rest,
}) {
  let prior,
    priorTick = 0,
    oldX = 0,
    oldDir = 1,
    oldMove,
    oldChain,
    bodyTwist = 0,
    bodyLean = 0;
  let blend = {
    travel: 0,
    run: 0,
    guard: 0,
    air: 0,
    hurt: 0,
    win: 0,
    ko: 0,
    dash: 0,
  };
  const heavy = id === 2 || id === 7 || id === 0;
  const heading = spring(),
    runDrive = spring(),
    torso = spring(),
    yaw = spring(),
    tailDrag = spring(),
    scarfDrag = spring(),
    nod = spring(),
    drop = spring(),
    moveHip = jointTransition(),
    moveHead = jointTransition();
  const face=blocker(head,"skull",id,.026);
  const body=blocker(trunk,"jacket",id,.018);
  const clearTailFloor=clearTurnaroundTail(tail,balance);
  const clearScarfFloor=clearTurnaroundTail(ribbon,balance);
  const anchors=limbs.map(()=>({hand:V(),shoe:V()}));
  const wrists = limbs.map(jointTransition),
    heels = limbs.map(jointTransition),
    wristRoll = limbs.map(spring),
    anklePitch = limbs.map(spring);
  const guardDistance = [
    0.363, 0.326, 0.351, 0.305, 0.304, 0.313, 0.347, 0.371,
  ][id];
  return (
    p,
    time,
    menu = false,
    dt = 1 / 60,
    tick = 0,
    paused = false,
    sub = 0,
    resetPose = false,
    reaction = 0,
  ) => {
    const a = p.act,
      sample = motion(p, sub);
    const {
      t,
      force,
      wind,
      hands,
      kick,
      chamber,
      follow,
      crossing,
      ult,
      skill,
      cast,
    } = sample;
    const isHit = a === "hit",
      blow = isHit || ult || skill || cast;
    const reset =
      resetPose ||
      prior === undefined ||
      prior !== menu ||
      abs(p.x - oldX) > 2.6 ||
      tick < priorTick;
    const mirror = !reset && p.dir !== oldDir;
    const changed = mirror || oldMove !== a || (isHit && oldChain !== p.chain);
    const dtPose = paused ? 0 : min(dt, 0.075);
    const headingLocal = max(
      -1,
      min(1, heading(p.dir, blow ? 66 : 37, dtPose, reset) * p.dir),
    );
    const front = 1 - abs(headingLocal);
    const runDir = runDrive((p.run || 0) * p.dir, 35, dtPose, reset);
    const transfer =
      isHit && p.chain < 3 && p.prev & K.hit
        ? ease((t - 11) / 6) * (crossing ? -1 : 1)
        : 0;
    const release = a === "hurt" ? 0.058 : blow ? 0.092 : 0.115;
    const active = a === "hurt" || a === "ko",
      jump = p.y > 0.002 || p.vy > 0 || a === "jump";
    const target = {
      travel:
        !jump && !active && !menu && a !== "dash" && a !== "two" && !ult
          ? (p.gait ?? (p.run ? 1 : 0))
          : 0,
      run:
        !jump && !active && !menu && !blow && a !== "dash"
          ? (p.gait ?? (p.run ? 1 : 0))
          : 0,
      air: +jump,
      guard: +(a === "guard" || (skill && id === 1 && t < 31)),
      hurt: +(a === "hurt"),
      dash: +(a === "dash"),
      win: +(a === "win"),
      ko: +(a === "ko"),
    };
    const weight = (r) => (reset ? 1 : paused ? 0 : 1 - Math.exp(-dt * r));
    for (const k in blend)
      blend[k] = mix(
        blend[k],
        target[k],
        weight(
          k === "ko"
            ? 7
            : k === "hurt"
              ? target[k]
                ? 60
                : 19
              : k === "run"
                ? 19
                : 26,
        ),
      );
    const { travel, run, air, guard, dash, hurt, win, ko } = blend;
    // Root motion is owned by the simulation. Keep arm swing separate from
    // foot placement so fighters can advance through the first two punches.
    const walk = travel * (1 - chamber) * (1 - front);
    const signature = skill || ult;
    const slam = signature && id === 2 ? clamp(force + 0.46 * follow) : 0;
    const low = signature && (id === 3 || id === 4) ? wind + 0.46 * force : 0;
    const rising = signature && (id === 0 || id === 7) ? force : 0;
    const roll = signature && id === 6 ? hands[0] - hands[1] : 0;
    const fan = signature && id === 5 ? wind : 0;
    oldMove = a;
    oldChain = p.chain;
    prior = menu;
    priorTick = tick;
    oldX = p.x;
    oldDir = p.dir;
    const clock = time * rate[id] + 0.83 * id;
    const still = clamp(
      1 - run - air - guard - dash - hurt - ko - abs(force) - wind,
    );
    const beat = sin(clock),
      rhythm = sin(clock - 0.62);
    const bob =
      (0.026 * beat + 0.012 * sin(clock * 2 + 0.22)) *
      (heavy ? 0.79 : 1) *
      still;
    const step = p.stride || 0,
      swing = sin(step + 0.33) * run;
    const settle = p.landed ? path(7 - p.landed + sub, landing) : 0;
    const lift = clamp((p.vy || 0) * 5),
      fall = clamp(-(p.vy || 0) * 5);
    const rock = (heavy ? 0.032 : 0.068) * rhythm * still;
    const strength = p.trauma ?? 0.65;
    const stagger =
      hurt *
      (0.53 + strength * 0.6) *
      (1 - 0.64 * ease((t - 2) / 11) + reaction * 0.35);
    const brace = p.parry ? sin((p.parry * pi) / 6) : 0;
    const recoil = stagger * 0.212 + brace * 0.122;
    const flourish = !menu && a === "idle" ? still * (.5 + .5 * sin(clock * .42)) ** 5 : 0;
    const hop = win * [.09,.22,.062,.16,.12,.165,.135,.084][id] *
      abs(sin(time * [3.5,6,3,5.4,5.7,4,5.2,3.8][id]));
    const prep = a==="charge" ? ease(t/30) : ult || skill ? wind : 0;
    const coil = prep * (ult ? sin(pi * clamp(t / 24)) : 0.52);
    const drive = force * (heavy ? 1.1 : 0.94);
    const turnSign = crossing ? -1 : 1;
    const lean =
      (menu ? 0.018 : 0.078) +
      [.14,.18,.12,.29,.24,.16,.222,.194][id] * run * runDir +
      0.18 * slam +
      0.21 * low -
      0.137 * rising +
      dash * 0.384 +
      0.095 * guard +
      0.076 * air +
      0.105 * settle +
      0.067 * follow +
      0.18 * drive -
      0.168 * wind -
      0.219 * kick -
      0.188 * stagger;
    const twist =
      hands[0] * 0.97 -
      hands[1] * 0.924 -
      wind * 0.393 * turnSign +
      0.153 * follow * turnSign -
      0.43 * chamber +
      0.17 * roll +
      0.19 * transfer -
      0.26 * coil;
    bodyTwist = yaw(twist, force > 0.65 ? 142 : 54, dtPose, reset);
    bodyLean = torso(lean, force > 0.5 ? 94 : 48, dtPose, reset);
    const faceAngle = menu ? (p.showAngle ?? 0.3) : 0.982;
    const turn =
      faceAngle -
      (menu ? 0.032 : 0.064) +
      bodyTwist +
      0.193 * swing +
      0.087 * sin(clock * 0.49) * still +
      guard * 0.19 -
      stagger * 0.36;
    const go =
      (heavy ? 0.194 : 0.218) * force -
      0.176 * wind +
      0.125 * follow +
      dash * 0.27;
    const shift =
      rock +
      go -
      recoil +
      0.09 * run * runDir -
      0.09 * chamber +
      0.145 * kick +
      0.06 * transfer -
      0.078 * coil;
    const floor = legs + (menu ? [.03,.152,.038,.14,.153,.032,.119,.129][id] : 0);
    const hipTarget =
      floor +
      bob +
      0.084 * walk * abs(sin(step - 0.3)) +
      0.087 * rising -
      0.093 * slam -
      0.081 * low +
      0.047 * fan -
      0.098 * wind -
      0.105 * guard -
      0.139 * dash -
      0.162 * settle +
      0.051 * kick -
      0.056 * stagger +
      hop -
      0.061 * prep -
      0.09 * coil +
      0.044 * lift -
      0.058 * fall;
    const hipY = drop(hipTarget, force > 0.5 ? 106 : 66, dtPose, reset);
    const shoulderY =
      hipY + 0.521 - 0.105 * abs(bodyLean) + 0.071 * force + 0.042 * chamber;
    root.position.set(p.x, p.y || 0, 0);
    root.scale.x = p.dir;
    balance.position.set(-ko * 0.18, ko * 0.557, 0);
    balance.rotation.set(0, ko*[.32,-.45,.16,-.19,.48,-.36,.24,-.12][id], ko * 1.545);
    const torsoX = shift * 0.8 + bodyLean * 0.221;
    trunk.position.set(torsoX, hipY + 0.313 - 0.044 * abs(bodyLean), 0);
    trunk.position.x *= headingLocal;
    moveHip(trunk.position, changed, release, dtPose, reset, force, mirror);
    trunk.rotation.order = "ZXY";
    trunk.rotation.set(
      0.038 + 0.1 * run + 0.165 * force + 0.03 * rhythm + 0.189 * roll,
      turn * headingLocal,
      (-bodyLean + 0.095 * follow + 0.175 * stagger) * headingLocal,
    );
    const headY = hipY + 0.60 + h * 0.855 + (id === 5 ? 0.052 : 0);
    head.position.set(
      shift * 0.708 + bodyLean * 0.495 - 0.045 * kick - 0.124 * stagger,
      headY +
        0.012 * rhythm -
        0.105 * dash -
        0.103 * guard -
        0.072 * force -
        0.042 * run -
        0.089 * chamber,
      0.027 - 0.042 * swing + flourish * .042 * sin(clock*.97),
    );
    head.position.x *= headingLocal;
    moveHead(
      head.position,
      changed,
      release,
      dtPose,
      reset,
      0.5 * force,
      mirror,
    );
    const counterNod = nod(
      -0.19 * stagger + 0.145 * settle + 0.1 * drive - 0.076 * follow,
      35,
      dtPose,
      reset,
    );
    head.rotation.order = "ZXY";
    head.rotation.set(
      (menu ? 0.018 : 0.112) +
        0.035 * beat +
        0.137 * guard +
        0.094 * wind -
        0.114 * stagger +
        counterNod +
        0.117 * run +
        0.06 * force -
        0.074 * win,
      (faceAngle +
        0.061 * sin(time * 2.2 + id) +
        0.074 * bodyTwist +
        0.077 * run -
        0.268 * stagger -
        0.18 * win) *
        headingLocal,
      -0.041 * rhythm -
        0.075 * force -
        0.168 * dash +
        0.315 * stagger +
        0.146 * win +
        0.095 * chamber,
    );
    // Retarget the authored movement onto each fighter's measured proportions.
    // The unrotated inspection pose coincides with its Blender coordinates.
    const stillPose=menu&&!p.greet;
    const displayYaw=menu?(p.showAngle??.18):0;
    const breathe=menu?.012*(beat-sin(.42*rate[id]+.83*id)):0;
    if(rest){
      if(menu){
        trunk.position.copy(rest.torso);trunk.position.y+=breathe;
        trunk.rotation.set(0,displayYaw,0);
        head.position.copy(rest.head).applyQuaternion(trunk.quaternion);
        head.position.y+=breathe;
        head.rotation.set(p.greet?.04*beat:0,displayYaw,p.greet?-.032*rhythm:0);
      }else{
        const settleY=hipY-floor-.035;
        trunk.position.y=rest.torso.y+settleY-.044*abs(bodyLean);
        head.position.x-=[.023,0,0,0,.066,.046,.025,0][id]*headingLocal;
        head.position.y=rest.head.y+settleY+.012*rhythm-.057*dash-.055*guard-.044*force-.023*run-.048*chamber;
      }
    }
    expressions(
      time,
      {
        hurt,
        menu,
        guard,
        attack: max(force, wind * 0.77),
        winner: win,
        ko: ko > 0.47,
      },
      turn,
      0.082 * beat - 0.17 * run - 0.148 * follow,
    );
    tail.position.set(
      (shift * 0.66 - (menu ? 0 : .127)) * headingLocal,
      hipY + 0.049,
      -0.139 - 0.21 * front,
    );
    const lag = tailDrag(
      0.31 * runDir * run +
        0.4 * dash +
        0.29 * wind -
        0.38 * drive +
        0.46 * lift -
        0.32 * fall +
        0.3 * stagger -
        0.27 * settle,
      heavy ? 16 : 21,
      dtPose,
      reset,
    );
    tail.rotation.set(
      0.117,
      menu
        ? (id===6?-1.52:id===3?-2.38:id===1?-1.57:-1.31)
        : -Math.acos(headingLocal) +
            0.174 +
            0.157 * sin(time * 4) +
            0.162 * bodyTwist,
      (id===6?(menu?.98:.71):id===7?.81:id===4?.65:id===3?-.39:0) - (id===6&&menu?.044:.144) * sin(clock - 0.85) + lag,
    );
    if(!menu){
      tail.rotation.y+=ko*(-Math.PI/2-tail.rotation.y);
      tail.rotation.z+=ko*(.92-tail.rotation.z);
      if(id===3)tail.rotation.z=Math.min(.1,Math.max(-.11,tail.rotation.z));
    }
    ribbon.position.set(
      (torsoX - 0.112) * headingLocal,
      shoulderY + 0.013,
      -0.218,
    );
    ribbon.rotation.y = menu ? Math.PI-.23 : -Math.acos(headingLocal);
    ribbon.rotation.z =
      0.106 * sin(time * 6) +
      (menu?0:.145) +
      scarfDrag(
        -0.32 * run -
          0.38 * dash -
          0.32 * drive +
          0.22 * stagger -
          0.23 * lift +
          0.19 * fall,
        25,
        dtPose,
        reset,
      );

    const socket=point=>point.clone().sub(rest.torso).applyQuaternion(trunk.quaternion).add(trunk.position);
    if(rest){
      tail.position.copy(socket(rest.tail));
      ribbon.position.copy(socket(rest.ribbon));
      tail.rotation.set(menu?0:.084*sin(clock-.85)-lag*.46,
        menu?displayYaw:headingLocal*((id===3?2.06:.99)+.15*sin(time*4)+.16*bodyTwist),
        menu?0:.083*sin(clock)+.17*lag);
      ribbon.rotation.y=menu?displayYaw:headingLocal*(2.66+.11*sin(clock));
      ribbon.rotation.z=menu?0:ribbon.rotation.z;
      clearTailFloor(root.position.y);
      clearScarfFloor(root.position.y);
    }
    for (const [
      i,
      { side: s, hand, arm, shoe, leg, size },
    ] of limbs.entries()) {
      const limb=limbs[i];
      const lead = i === 1,
        hit = hands[i];
      const A = V(
        torsoX + bodyLean * 0.147 + s * width * (menu ? .76 : .91) * cos(turn),
        shoulderY - 0.049 * s * bodyTwist,
        -s * width * 0.85 * sin(turn),
      );
      A.x = A.x * headingLocal + s * width * front;
      const guardX = guardDistance + s * 0.135;
      let B = V(
        guardX + 0.012 * rhythm + rock * 0.242,
        shoulderY + 0.008 - s * 0.071 + 0.021 * beat,
        -s * (width * 0.76 + 0.034),
      );
      if(menu) {
        B.set(s*(width+[.318,.213,.29,.219,.301,.262,.245,.259][id]),shoulderY-[.542,.535,.518,.574,.553,.516,.546,.531][id]+.018*beat,.104-s*.017);
      }
      B.lerp(
        V(
          0.086 + s * swing * 0.47,
          shoulderY - 0.149 + s * 0.244 * swing,
          -s * width * 0.846,
        ),
        run,
      );
      B.lerp(
        V(
          [.76,.59,.74,.653,.71,.727,.678,.731][id] + .095 * s - brace * .059,
          1.467 + 0.123 * s - 0.047 * brace,
          -s * .356,
        ),
        guard,
      );
      B.lerp(
        V(
          -0.129 + s * 0.555 + fall * 0.15,
          shoulderY + s * 0.24 - 0.119 * fall,
          -s * 0.372,
        ),
        air * 0.914,
      );
      B.lerp(
        V(-0.37 + s * 0.418, shoulderY - 0.147 + s * 0.116, -s * 0.286),
        dash,
      );
      B.lerp(
        V(lead ? 0.14 : -0.574, shoulderY + 0.14 - s * 0.22, -s * 0.55),
        hurt,
      );
      B.lerp(
        V(0.024 + s * 0.57, shoulderY + 0.534 + beat * 0.108, -s * 0.261),
        win,
      );
      if (blow) {
        const pulling = i === (crossing ? 1 : 0);
        B.lerp(
          V(
            pulling ? -0.234 : 0.614,
            shoulderY + (pulling ? -0.072 : 0.148),
            -s * 0.394,
          ),
          wind,
        );
        B.lerp(
          V(0.29 - s * 0.043, shoulderY + 0.021, -s * 0.324),
          force * (1 - hit),
        );
        if (id === 2) B.lerp(V(0.092 + s * 0.194, 1.97, -s * 0.52), prep);
        if (id === 5)
          B.lerp(V(0.055 + s * 0.69, 1.463 + s * 0.186, -s * 0.47), fan);
        if (id === 0)
          B.lerp(V(0.14 + s * 0.32, 1.04 + 0.287 * s, -s * 0.31), prep);
        if (id === 3 || id === 4)
          B.lerp(
            V(-0.34 + s * 0.353, 0.716 + s * 0.085, -s * 0.391),
            prep * 0.84,
          );
        if (id === 7)
          B.lerp(V(0.25 + s * 0.53, 1.345 + s * 0.1, -s * 0.25), prep);
        if (ult && id === 6)
          B.lerp(V(0.576, 1.093 + s * 0.212, s * 0.281), prep);
        B.lerp(
          V(0.03 + s * 0.54 - 0.38 * kick, shoulderY + s * 0.135, -s * 0.41),
          chamber,
        );
        const curl = sin(hit * pi);
        B.lerp(
          V(
            extent(p) - size * 1.141,
            1.24 + (lead ? 0.086 : 0) + (ult ? 0.123 * sin(t * 0.79) : 0),
            -s * 0.179,
          ),
          hit,
        );
        B.z -= s * curl * (crossing ? 0.315 : 0.092);
        B.y += curl * (crossing ? 0.153 : -0.074);
        B.x -= s * transfer * 0.095;
        B.y += 0.088 * abs(transfer) - 0.08 * follow * (1 - hit);
        if (signature) {
          B.y +=
            hit *
              (0.319 * rising - 0.365 * slam + s * 0.154 * low + 0.102 * roll) +
            curl *
              (id === 2
                ? 0.346
                : id === 7 || id === 0
                  ? -0.259
                  : id === 4
                    ? s * 0.242
                    : 0);
          B.z -= s * hit * (0.125 * slam + 0.13 * fan);
          if (id === 6) B.z -= s * curl * 0.295;
          if (id === 1) {
            B.y += s * wind * 0.193 + 0.2 * curl;
            B.z -= s * (0.26 * wind + 0.17 * follow);
          }
          if (id === 2) {
            B.y -= 0.29 * follow;
            B.x += 0.18 * follow;
          }
          if (id === 5) B.z -= s * (0.19 * wind + 0.42 * follow);
          if (id === 7) B.y += s * 0.23 * curl;
          if (id === 3 || id === 4) B.y += s * (0.12 * curl - 0.12 * follow);
        }
        B.x -= (1 - hit) * follow * 0.14;
      }
      if(rest){
        A.copy(socket(limb.shoulder));
        if(menu)B.copy(socket(limb.palm));
      }
      if(menu && p.greet){
        const wave=Math.sin(time*4+id);
        if(id===0) B.y+=.12*(1+wave);
        if(id===1 && s===1) B.set(.63,1.59+.1*wave,.32);
        if(id===2) B.set(.18*s,1.08,.64);
        if(id===3) B.z+=.12*wave*s;
        if(id===4 && s<0) B.set(-.58,1.34+.08*wave,.26);
        if(id===5) B.x+=s*.15*(.5+.5*wave);
        if(id===6 && s>0) B.set(.6,1.6+.09*wave,.24);
        if(id===7) B.set(.46*s,1.27,.42);
      }
      if (flourish) {
        const tip = id===1 || id===4 ? .19 : .09;
        B.y += tip * flourish * sin(clock + s * 1.45);
        B.x += flourish * (heavy ? .05 : .09) * cos(clock+s*.54);
      }
      if(a==="charge")B.lerp(V(.06,.82,-s*.42),ease(t/24));
      if(win){
        const wave=sin(clock*1.5);
        const cheers=[[.36,1.23,.49],[.44,1.94,.17],[.17,1.04,.58],[.67,1.52,.19],[.44,1.62,.4],[.83,1.18,.04],[.65,1.54,.26],[.55,1.83,.19]];
        const [x,y,z]=cheers[id];
        B.lerp(V(s*x,y+(id%2?.18*s:.09)*wave,z),win);
      }
      B.lerp(V(-0.104 + s * 0.329, 0.371, -s * 0.371), ko);
      B.x = B.x * headingLocal + front * s * 0.39;
      B.z += front * 0.41;
      if (!reset && !mirror && hit < 0.993)
        B.lerp(
          anchors[i].hand,
          (1 - weight(hit > 0 ? 96 : 47)) * (1 - ease(hit)),
        );
      wrists[i](B, changed, release, dtPose, reset, hit, mirror);
      anchors[i].hand.copy(B);
      if (!menu && ko < .4) clearGloveFromFace(B, head.position, size, id, s);
      hand.position.copy(B);
      const rollTarget =
        (menu ? -1.57 + s*.21 : .895) * (1 - hit) +
        0.06 * beat - 0.04 * hit - 0.423 * run * swing * s - 0.403 * stagger;
      hand.rotation.set(
        0.118 + hit * s * 0.39,
        0.114 * s + 0.183 * s * curlValue(hit),
        mix(wristRoll[i](rollTarget, hit > .42 ? 106 : 66, dtPose, reset), rollTarget, ease((hit - .65) / .35)),
      );
      if(rest){
        if(menu && !p.greet)hand.rotation.set(0,displayYaw,0);
        else{
          const bend=menu?Math.max(0,Math.min(1,(B.y-limb.palm.y)*1.75)):1;
          hand.rotation.z=(hand.rotation.z+pi*.5-s*.21)*bend;
          if(menu){
            hand.rotation.z=-s*bend*1.50;
            hand.rotation.y=displayYaw;
          }
        }
        if(!menu){
          const lock=ease((hit-.53)/.47);
          if(lock>0 && isHit)B.x=mix(B.x,extent(p)-limb.gloveEdge(hand),lock);
          else if(i===1 && still>.5 && !blow && a==="idle") {
            const cap=reach[id]-limb.gloveEdge(hand);
            B.x=mix(B.x,cap+rock*.36,still);
          }
          if(ko<.4)clearGloveFromFace(B,head.position,size,id,s);
          face.radial(B,hand);
          const lateral=-s;
          const correction=body.tangent(B,hand,0,lateral);
          if(correction>0) {
            B.z+=lateral*correction;
            // The body deflection may put a raised glove closer to its cheek.
            B.z+=lateral*face.tangent(B,hand,0,lateral);
          }
        }
        hand.position.copy(B);
      }
      const wrist = B.clone().add(
        V(-0.094 * cos(hand.rotation.z), -0.094 * sin(hand.rotation.z), 0),
      );
      if(rest)wrist.copy(limb.cuff).applyQuaternion(hand.quaternion).add(B);
      arm(A, wrist, menu ? V(s*.144,-.15,-.89) : V(-0.536, -1, -s * 0.617), menu);
      const L = V(
        0.025 + shift * 0.629 + s * width * 0.398 + kick * 0.145,
        hipY + 0.034,
        -s * width * 0.46,
      );
      L.x = L.x * headingLocal + s * width * 0.45 * front;
      if(menu)L.set(s*width*.46,hipY+.085,0);
      const gait = footfall(step + (lead ? 0 : pi));
      const neutral = s * (stance[id] - (menu ? 0.073 : 0));
      let F = V(
        mix(neutral, gait.x, walk),
        0.165 + gait.lift * walk * 0.254 + hop,
        -s * (menu ? 0.192 : 0.179),
      );
      F.lerp(
        V(
          s * 0.351 - 0.191 * lift,
          0.39 + s * 0.16 + 0.22 * lift - 0.068 * fall,
          -s * 0.206,
        ),
        air,
      );
      F.lerp(
        V(s * 0.477 - 0.209, 0.175 + (lead ? 0.143 : 0), -s * 0.235),
        dash,
      );
      F.lerp(V(0.414 * s, 0.163, -s * 0.231), ko);
      if (lead) {
        F.x += 0.085 * slam;
        F.y += 0.179 * (id === 2 ? prep : 0);
        F.lerp(V(0.435 + shift, 0.79 + 0.079 * wind, 0.122), chamber);
        F.lerp(V(1.237, 1.171, 0.047), kick);
        F.z += sin(kick * pi) * 0.171;
      } else {
        // The rear foot pivots on the toe instead of floating off the mat.
        F.x += chamber * 0.147 + 0.055 * force;
        F.y += max(0, force) * 0.028;
      }
      F.x = F.x * headingLocal + s * front * 0.27;
      if(menu) F.set(s*(width*.57+.115),.165,-s*.015);
      if(rest){
        L.copy(socket(limb.hip));
        if(menu)F.copy(limb.heel).applyQuaternion(trunk.quaternion);
      }
      F.y += front * (lead ? 0.082 : 0);
      if (!reset && !mirror && kick < 0.995)
        F.lerp(
          anchors[i].shoe,
          (1 - weight(walk > 0.42 || chamber > 0.6 ? 93 : 55)) *
            (1 - ease(kick)),
        );
      heels[i](F, changed, release, dtPose, reset, kick, mirror);
      anchors[i].shoe.copy(F);
      F.y = max(0.155, F.y);
      const yaw =
        (menu ? -1.57+s*.25 : lead ? -0.227 : -0.695) * (1 - kick);
      const ankle = F.clone().add(
        V(-0.087 * cos(yaw), 0.139, 0.087 * sin(yaw)),
      );
      if(!rest)leg(L, ankle, menu?V(s*.07,0,1):V(1, 0.285, -s * 0.516), menu);
      shoe.position.copy(F);
      const pitchTarget =
        walk * gait.pitch - 0.34 * air +
        (lead ? kick * 0.66 - 0.323 * (chamber - kick) : -force * 0.215);
      // Preserve the reach at the exact impact frame, while letting the toe
      // ease into and out of the strike on the adjacent frames.
      shoe.rotation.set(
        0,
        yaw,
        mix(anklePitch[i](pitchTarget, kick > .36 ? 98 : 60, dtPose, reset), pitchTarget, lead ? ease((kick - .6) / .4) : 0),
      );
      if(rest){
        shoe.rotation.order="ZXY";
        shoe.rotation.y=menu?displayYaw:yaw+pi*.5-s*.19;
        if(!menu){
          if(lead&&kick>.53)F.x=mix(F.x,extent(p)-limb.soleEdge(shoe),ease((kick-.53)/.47));
          F.y=max(F.y,limb.soleEdge(shoe,true))+(lead?.024*slam:0);
          // Let a lifted foot pass around the abdomen; the exact kick contact
          // keeps its authored horizontal reach. A planted foot stays on mat.
          const phase=lead?ease(Math.min(1,1.25*Math.max(chamber,kick))):0;
          const angle=mix(1.41,-pi*.5,phase);
          const outX=cos(angle);
          const outZ=-s*sin(angle);
          const correction=body.tangent(F,shoe,outX,outZ);
          F.x+=outX*correction;F.z+=outZ*correction;
          shoe.position.copy(F);
        }
        ankle.copy(limb.sock).applyQuaternion(shoe.quaternion).add(F);
        leg(L,ankle,menu?V(s*.07,0,1):V(1,.285,-s*.516),menu);
      }
    }
    if(ko>.001)settleOnMat(root,balance);
    return sample;
  };
}
function curlValue(x) {
  return sin(x * pi);
}
