import { ArenaGraphicsUnavailable } from "./startup-error.js";
import {isNative,audit} from "./native-only/pins.js";
import {draftNativePortraits} from "./draft-native-portraits.js";
import {pullNative,nativeAuditFrame} from "./native-only/slots.js";
import {markersFor} from "./markers.js";
import { combatAccents } from "./combat-ink.js";
import {createFightFeedback,fightVoice,localFeedback} from "./fight-feedback-v1.js";
import {isOnlineContact} from "./online-contact-audio.js";
import { cameraRig } from "./director.js";
import * as T from "three";
import {makeLiveCalibration} from "./live-calibration.js";
import {
  trail, burst, sweep, shieldMaterial, contactCue, beginContact, drawContact,
} from "./impact.js";
import {scenery, palettes, architecture, retire} from "./venues.js";
import { projectile } from "./shots.js";
import { animal } from "./pets.js";
import {
  group,
  mesh,
  oval,
  cord,
  profile,
  weld,
  clamp,
  mix,
  ease,
  pi,
  sin,
  cos,
  abs,
  min,
  max,
} from "./sculpt.js";
import { pets } from "./game.js";
import {
  pixelRatio,
  qualityGovernor,
  shadowsEnabled,
} from "./quality.js";
export {scenery};
function canvasMap(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  let m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  return m;
}
function floorMap(id) {
  return canvasMap(2048, 1536, (c, w, h) => {
    let seed = 219;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let [edge, wood, gold] = palettes[id];
    c.fillStyle = edge;
    c.fillRect(0, 0, w, h);
    if(id>=3) {
      const panel = id===3 ? 154 : id===7 ? 110 : 240;
      c.fillStyle=wood;
      c.fillRect(0,0,w,h);
      c.strokeStyle=edge+"69";
      c.lineWidth=4;
      for(let y=0;y<=h+panel;y+=panel) for(let x=0;x<=w+panel;x+=panel) {
        if(id===7) {
          c.fillStyle=(x+y)%(panel*2)?gold+"3a":edge+"15";
          c.fillRect(x,y,panel,panel);
        } else if(id===3 || id===8 || id===10) {
          c.beginPath();
          for(let n=0;n<=6;n++){
            const t=n*Math.PI/3;
            c.lineTo(x*1.73+Math.cos(t)*panel*.98+(y/panel%2)*panel*.865,
              y*1.5+Math.sin(t)*panel*.98);
          }
          c.strokeStyle=gold+"55"; c.stroke();
        } else {
          c.strokeRect(x+3,y+3,panel-6,panel-6);
          c.fillStyle=gold+"72";
          c.fillRect(x+20,y+14,id===4?105:40,5);
        }
      }
      for(let side of [-1,1]){
        c.fillStyle=gold+"6a";
        c.fillRect(w/2+side*610,0,10,h);
      }
    } else for (let j = 0; j < 20; j++) {
      const y = j * 80;
      for (let i = -1; i < 5; i++) {
        const x = i * 512 + ((j % 3) - 1) * 176;
        c.fillStyle = wood;
        c.fillRect(x + 2, y + 3, 509, 77);
        c.fillStyle = id === 0 ? "rgba(243,226,202," + rng() * 0.115 + ")"
          : "rgba(255,224,164," + rng() * 0.21 + ")";
        c.fillRect(x + 2, y + 3, 509, 77);
        c.fillStyle = id === 0 ? "#fff7ef21" : "#ffffff48";
        c.fillRect(x + 2, y + 3, 509, 3);
        for (let z = 0; z < 5; z++) {
          const a = x + 10 + rng() * 215,
            b = y + 9 + rng() * 57;
          c.beginPath();
          c.moveTo(a, b);
          c.bezierCurveTo(
            a + 51,
            b + 9,
            a + 131,
            b - 8,
            a + 142 + rng() * 111,
            b + 1,
          );
          c.strokeStyle = z % 2 ? "#340f260f" : (id === 0 ? "#fff6dc14" : "#ffffd524");
          c.lineWidth = rng() * 4;
          c.stroke();
        }
        for (const dx of [10, 501]) {
          c.fillStyle = "#391e2744";
          c.beginPath();
          c.arc(x + dx, y + 39, 4, 0, 2 * pi);
          c.fill();
        }
      }
    }
    c.translate(w / 2, h / 2);
    c.strokeStyle = gold;
    c.fillStyle = gold;
    c.globalAlpha = id === 0 ? 0.53 : 0.71;
    for (const r of [182, 195, 430, 454, 469]) {
      c.lineWidth = r === 454 ? 15 : 4;
      c.beginPath();
      c.arc(0, 0, r, 0, 2 * pi);
      c.stroke();
    }
    for (let i = 0; i < 48; i++) {
      c.rotate(pi / 24);
      c.beginPath();
      c.moveTo(-11, 410);
      c.lineTo(11, 410);
      c.lineTo(0, i % 3 ? 388 : 357);
      c.fill();
    }
    c.save();
    c.scale(1, 1.47);
    for (const [x, y, s] of [
      [0, 25, 66],
      [-85, -13, 26],
      [-34, -51, 28],
      [34, -51, 28],
      [85, -13, 26],
    ]) {
      c.beginPath();
      c.ellipse(x, y, s, s * 0.77, 0, 0, 2 * pi);
      c.fill();
    }
    c.restore();
    for (let s of [-1, 1])
      for (let i of [0, 1]) {
        c.fillRect(-1024, s * (564 + i * 28), 2048, 7 + i * 4);
      }
  });
}
function arena(index) {
  let base = group();
  const [low, wood, gold, petal, post] = palettes[index];
  const g = new T.PlaneGeometry(69, 60).rotateX(-pi / 2),
    map = floorMap(index);
  map.anisotropy = 4;
  map.wrapS = T.MirroredRepeatWrapping;
  map.wrapT = T.MirroredRepeatWrapping;
  map.repeat.set(3, 3);
  map.offset.set(-1, 0);
  let floor = mesh(
    base,
    g,
    new T.MeshStandardMaterial({ map, roughness: 0.92 }),
    0,
    0,
    24.91,
  );
  floor.receiveShadow = true;
  architecture(base,index);
  if(index>=3) return base;
  const fence = group(base);
  for (let i = -12; i <= 12; i++) {
    let x = i * 1.89;
    profile(
      fence,
      [
        [0, 0.099, 0.1],
        [0.12, 0.099, 0.1],
        [0.15, 0.074, 0.073],
        [0.56, 0.074, 0.073],
        [0.59, 0.102, 0.102],
        [0.646, 0.102, 0.102],
        [0.69, 0.066, 0.066],
        [0.705, 0.001, 0.001],
      ],
      (a, b, d, j) => new T.Color([0, 1, 4, 5].includes(j) ? low : post),
      10,
    ).position.set(x, 0, -4.8);
    oval(fence, gold, x, 0.696, -4.8, 0.087, 0.089, 0.085, 0, 12);
    if (i < 12) {
      for (const [dy, col, r] of [
        [0.5, post, 0.053],
        [0.192, low, 0.04],
      ])
        cord(
          fence,
          col,
          [
            [x, dy, -4.8],
            [x + 0.93, dy - 0.072, -4.8],
            [x + 1.89, dy, -4.8],
          ],
          r,
          10,
          7,
        );
    }
  }
  weld(fence);
  return base;
}
const plane = (scene, material, w, h) =>
  mesh(scene, new T.PlaneGeometry(w, h).rotateX(-pi / 2), material);
function redGlow() {
  return canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "white");
    g.addColorStop(0.31, "#ffffffe5");
    g.addColorStop(0.7, "#ffffff50");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export function world(canvas) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    throw new ArenaGraphicsUnavailable();
  }
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 130);
  const sky = new T.HemisphereLight(0xfff8ff, 0xffdaeb, 1.61),
    sun = new T.DirectionalLight(0xffedd5, 2.24),
    rim = new T.DirectionalLight(0xfff7d7, 3.01);
  sun.position.set(-4, 7, 4);
  rim.position.set(2, 4, -5);
  scene.add(sun, rim, sky);
  const cal=makeLiveCalibration(scene,document.getElementById("calStatus"),document.getElementById("luluObsModel"));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -8,
    right: 8,
    bottom: -4,
    top: 5,
    near: 0.25,
    far: 21,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.031;
  sun.shadow.bias = -0.0005;
  sun.shadow.intensity = 0.48;
  const portraits = [],
    markers = [],
    spare = pets.map(() => []),
    actors = [null, null, null, null],
    levels = new Map();
  const photo = new T.OrthographicCamera(-0.975, 0.975, 0.93, -1.02, 0.01, 20);
  renderer.setSize(172, 172, false);
  renderer.shadowMap.enabled = false;
  for (let id = 0; id < pets.length; id++) {
    if(isNative(id)){
      const still=draftNativePortraits[id];
      portraits.push(still.avatar);
      let brush;
      function baseBadge(c){
        c.clearRect(0,0,96,96);
        c.fillStyle="#14213b";c.beginPath();c.arc(48,48,46,0,2*pi);c.fill();
        c.fillStyle="#fff0cf";c.beginPath();c.arc(48,48,40,0,2*pi);c.fill();
      }
      const marker=canvasMap(96,96,c=>{brush=c;baseBadge(c);});
      const image=new Image();
      image.onload=()=>{
        brush.save();baseBadge(brush);
        brush.beginPath();brush.arc(48,48,40,0,2*pi);brush.clip();
        brush.drawImage(image,5,5,86,86);
        brush.restore();marker.needsUpdate=true;
      };
      image.src=still.avatar;
      markers.push(marker);
      continue;
    }
    const a = animal(id);
    scene.add(a.root);
    a.pose({ x: 0, y: 0, act: "idle", dir: 1, id }, 0.42, true);
    const h = a.head.position.y + (id === 1 ? 0.195 : -0.052);
    photo.position.set(0, h + 0.46, 7);
    photo.lookAt(0, h, 0);
    renderer.render(scene, photo);
    portraits.push(canvas.toDataURL());
    markers.push(
      canvasMap(96, 96, (c) => {
        c.beginPath();
        c.arc(48, 48, 46, 0, 2 * pi);
        c.fillStyle = "#14213b";
        c.fill();
        c.beginPath();
        c.arc(48, 48, 40, 0, 2 * pi);
        c.clip();
        c.fillStyle = "#fff0cf";
        c.fill();
        c.drawImage(canvas, 3, 6, 90, 90);
      }),
    );
    scene.remove(a.root);
    spare[id].push(a);
  }
  const orb = redGlow();
  function sprite(x, y, z, c, size) {
    let o = new T.Sprite(
      new T.SpriteMaterial({
        map: orb,
        blending: T.AdditiveBlending,
        color: c,
        depthWrite: false,
      }),
    );
    o.position.set(x, y, z);
    o.scale.setScalar(size);
    scene.add(o);
    return o;
  }
  const accents = combatAccents(scene), feedback=createFightFeedback();
  const curve = sweep();
  const slots = [0, 1, 2, 3].map(() => {
    const shadow = plane(
      scene,
      new T.MeshBasicMaterial({
        color: 0x28122c,
        map: orb,
        transparent: true,
        depthWrite: false,
      }),
      2.75,
      2.55,
    );
    const shield = mesh(scene, new T.SphereGeometry(1, 40, 24), shieldMaterial());
    shield.scale.set(0.976, 1.336, 0.98);
    const aura = sprite(0, 0, 0, 0xffea40, 1);
    const arc = mesh(
      scene,
      curve,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        forceSinglePass: true,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const badge = mesh(
      scene,
      new T.ConeGeometry(0.116, 0.176, 4).rotateZ(pi),
      new T.MeshBasicMaterial({
        color: 0xffef61,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    );
    badge.renderOrder = 6;
    const tag = new T.Sprite(
      new T.SpriteMaterial({
        map: markers[0],
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    tag.renderOrder = 7;
    scene.add(tag);
    return {
      shadow,
      shield,
      aura,
      arc,
      badge,
      tag,
      trace: trail(scene),
      flash: 0,
      cover: 0,
      recoil: 0,
    };
  });
  const shapes = pets.map((_, i) => projectile(i));
  const missiles = Array.from({ length: 6 }, () => {
    const dot = group(scene);
    return {
      dot,
      halo: sprite(0, 0, 0, 0xffbbbb, 0.91),
      stream: sprite(0, 0, 0, 0xff8833, 1),
    };
  });
  // A flat award ring faces +Z throughout. Use the existing front-face
  // shader variant, not a first-time back-face pass on the knockout tick.
  const awardRing = new T.MeshBasicMaterial({transparent:true, depthWrite:false});
  const pool = Array.from({ length: 9 }, () => {
    let m = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const ring = mesh(scene, new T.RingGeometry(0.941, 1, 48), m),
      flash = sprite(0, 0, 0, 0xffdd92, 1);
    const rays = new T.InstancedMesh(new T.OctahedronGeometry(1), m, 12);
    rays.frustumCulled = false;
    scene.add(rays);
    ring.visible = flash.visible = rays.visible = false;
    return { ring, flash, rays, m, star: burst(scene), age: 999 };
  });
  const bits = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial(),
      65,
    ),
    dummy = new T.Object3D();
  bits.frustumCulled = false;
  scene.add(bits);
  const IDLE_PROBE = { id: 0, act: "idle", chain: 0, dir: 1, len: 0, left: 0 },
    EMPTY_ACTOR = { limbs: [] };
  let lastSerial = 0,
    map = -1,
    ratio,
    vertical,
    W,
    H,
    quality,
    then = 0,
    focus = 0,
    zoom = 5,
    sceneTime = 0,
    lastTick = -1,
    lastRound = -1,
    frameIndex = 0,
    stage = null,
    isFight = false;
  const pickups=[0,1,2,3].map(()=>mesh(scene,new T.OctahedronGeometry(.19),new T.MeshStandardMaterial()));
  const zone=mesh(scene,new T.RingGeometry(1.29,1.4,48),new T.MeshBasicMaterial({side:T.DoubleSide}));
  zone.rotation.x=-Math.PI/2;zone.position.y=.045;
  const direct = cameraRig();
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const bg = document.getElementById("land");
  const budget = qualityGovernor();
  function rescale() {
    const resized = W !== innerWidth || H !== innerHeight;
    W = innerWidth;
    H = innerHeight;
    vertical = W <= H;
    ratio = W / H;
    if (resized) quality = budget.resize(W);
    const dpr = pixelRatio(devicePixelRatio, W, H, quality);
    // setPixelRatio 本身会调用 setSize；一次更新即可，单独切换阴影不重设画布。
    if (resized || renderer.getPixelRatio() !== dpr)
      renderer.setDrawingBufferSize(W, H, dpr);
    renderer.shadowMap.enabled = shadowsEnabled(W, quality);
  }
  rescale();
  addEventListener("resize", rescale);

  function draw(
    g,
    ids,
    n,
    t,
    sound,
    paused = false,
    preview = null,
    sub = 0,
    self = 0, wear = [],calContext = null, nativeContext = null,
  ) {
    const renderNative = [], host=nativeContext?.authority;
    cal.dormant();
    const elapsed = t - then;
    const dt = paused ? 0 : min(0.1, clamp(elapsed));
    then = t;
    sceneTime += dt;
    t = sceneTime;
    const next = budget.sample(elapsed, g?.phase, paused || document.hidden);
    if (next !== quality) {
      quality = next;
      rescale();
    }
    if (map !== n) {
      if (stage) scene.remove(stage);
      stage = levels.get(n) ?? arena(n);
      levels.delete(n);
      levels.set(n,stage);
      if (levels.size>2) {
        const first = levels.keys().next().value;
        retire(levels.get(first));
        levels.delete(first);
      }
      scene.add(stage);
      map = n;
      bg.style.backgroundImage = "url(" + scenery[n] + ")";
      bits.material.color.set(palettes[n][3]);
      sky.color.set([1,3,6,8,10].includes(n) ? 0xbcdfff : 0xfff8ff);
      sun.color.set(n === 5 ? 0xffc995 : [1,3,6,8,10].includes(n) ? 0xe4eaff : 0xffedd5);
      rim.color.set(palettes[n][3]);
    }
    if(g?.phase==="ready" && g.wait<96 && !reduced.matches) {
      const sweep=Math.sin(Math.PI*clamp(g.wait/96));
      sun.intensity=2.24+sweep*.63;
    }else sun.intensity=2.24;
    stage.userData.animate(reduced.matches ? 0 : t,g);
    const combat = !!g;
    const reset =
      isFight !== combat ||
      (combat &&
        (g.serial < lastSerial || g.tick < lastTick || g.round !== lastRound));
    if (reset) {
      lastSerial = 0;
      for (const o of slots) o.flash = o.cover = o.recoil = 0;
      for (const f of pool) f.age = 999;
    }
    lastTick = g?.tick;
    lastRound = g?.round;
    const many = g?.p.length > 2;
    // Depth is for readability only. Contact and motion stay on the common X axis.
    const depth = (i) => (many ? (i % 2 === self % 2 ? 0.78 : -0.78) : 0);
    const exact=host&&!nativeContext?.online&&localFeedback(host)?host:null;
    if(reset)feedback.clear();
    const read=feedback.update(exact,depth);
    const hot=exact?.fx.filter(e=>e.tick===exact.tick&&(e.kind==="hit"||e.kind==="block"||e.kind==="break"))??[];
    const level=new Set(hot.map(e=>e.t)).size>1?.81:1;
    for(const v of read.released)sound(v.kind,v.n,v.id,hot.length?.68:1);
    let impactKick = 0;
    const ult = g?.p.find((p) => p.act === "super" && p.left >= 40);
    const energy = ult
      ? ease((66 - ult.left + sub) / 11) *
        ease((ult.left - 40 - sub) / 15) *
        (reduced.matches ? 0.27 : 1)
      : 0;
    rim.intensity = 3.01 + energy * 0.77;
    stage.children[0].material.color.setScalar(1 - energy * 0.46);
    bg.style.opacity = String(1 - energy * 0.48);
    for (const f of pool) if (f.age < 999) f.age += dt;
    for (const slot of slots) {
      slot.flash = reduced.matches ? 0 : slot.flash * Math.exp(-dt * 25);
      slot.recoil *= Math.exp(-dt * 18);
    }
    for (const e of g?.fx || []) {
      if (e.key <= lastSerial) continue;
      lastSerial = e.key;
      if (g.tick - e.tick > 18) continue;
      const source = g.p[e.i];
      if (e.kind !== "dust" && !(nativeContext?.onlineContacts && isOnlineContact(e))) {
        const real=exact?.fx.some(a=>a.key===e.key&&a.tick===e.tick&&a.kind===e.kind);
        const label=real?fightVoice(e):e.kind;
        if(label) sound(label,e.n,source?.id,label===e.kind?1:level);
      }
      if (e.kind === "swish" || !source) continue;
      const cue = contactCue(e, source);
      const lag = max(0, g.tick - e.tick) / 60;
      if (cue) {
        if (lag >= cue.life) continue;
        const target = e.t >= 0 ? e.t : e.i;
        // Only the strongest accent survives simultaneous contacts on one pet.
        const older = pool.find(o => o.cue && o.target === target && o.age < o.life);
        if (older) {
          if (older.age - lag < 0.05 && older.cue.scale > cue.scale) continue;
          older.age = 999;
        }
      }
      const f = pool[frameIndex++ % pool.length];
      f.cue = cue;
      f.sourceIndex = e.i; // renderer-only owner, including recycled contact slots
      // Protocol already tags the exact positive-height -> floor transition
      // with ground dust at y=.04. Kickoff / dash / spring dust is y=.10.
      // Event keys and world reset/rollback handling already deduplicate.
      f.sole = e.kind === "dust" && e.y === .04;
      // Presentation consumes the already de-duplicated result event, not a
      // prediction from low health, the timeout or a control-zone point.
      f.floorWin = e.kind === "ko" && g.phase === "round" && g.p.length === 2 &&
        source.team === g.winner && source.hp > 0 && g.p.some(p => p.team !== g.winner && p.hp === 0);
      // Only a confirmed classic team knockout can leave a victory seal.
      // Match the winning side's contact in this update, not an older hit
      // or an unrelated control-zone award, and expire before its ink does.
      f.sealEnd = 0;
      if (e.kind === "ko" && g.phase === "round" && g.p.length === 4 &&
          !g.bench && !g.drill && !g.boss && !g.timeout && (!g.mode || g.mode === "classic") &&
          g.tick >= e.tick && g.winner >= 0 && source.team === g.winner && source.hp > 0 &&
          g.p.every(p => p.team === g.winner || p.hp === 0)) {
        for (const hit of pool) if (hit.cue && hit.age === lag && g.p[hit.sourceIndex].team === g.winner)
          f.sealEnd = max(f.sealEnd, hit.life * .91);
      }
      f.travel = 0;
      // A fox super fires exactly one direct hit or guard event after its first wave.
      // Same caster, tick and adjacent serial exclude subsequent projectile contacts.
      f.foxBurst = source.id === 3 && source.act === "super" && e.kind === "hit" && g.fx.some(w =>
        w.key === e.key - 1 && w.i === e.i && w.tick === e.tick && w.kind === "wave");
      f.x = e.kind === "ko" ? source.x : e.x;
      f.y = e.y;
      f.z = depth(cue && e.t >= 0 ? e.t : e.i);
      f.direction = e.t >= 0 ? Math.sign(g.p[e.t].x - source.x) || source.dir : source.dir;
      if (cue) {
        const push = beginContact(f, cue, e, slots[e.t], lag, reduced.matches);
        if (abs(push) > abs(impactKick)) impactKick = push;
        continue;
      }
      f.age = lag;
      if(f.sole){
        // Carry the horizontal momentum at the confirmed event into the
        // trailing stroke. Its world anchor stays where contact occurred.
        const vx = source.vx || 0,run = source.run || 0;
        f.travel = min(1,abs(vx)*6.0+abs(run)*.26);
        f.direction = abs(vx)>.025 ? Math.sign(vx) : run || source.dir;
      }
      f.pet = source.id;
      f.wave = e.kind === "wave";
      f.ultimate = f.wave && source.act === "super";
      f.dust = e.kind === "dust";
      f.charge = e.kind === "power";
      f.launch = e.kind === "wave" || e.kind === "cast";
      if (f.launch) {
        f.x += f.direction * (e.kind === "wave" ? 1.07 : 0.79);
        f.y = source.y + 1.18;
      }
      const col = f.dust ? 0xffe3ba : pets[source.id][3];
      f.m.color.set(col);
      f.flash.material.color.set(col);
      const strong = e.kind === "ko" || f.charge;
      f.scale = f.dust ? 0.56 : strong ? 1.22 : 0.83;
      f.life = f.sole ? 0.172 : f.dust ? 0.27 : strong ? 0.345 : 0.244;
      if (e.kind === "ko" && !reduced.matches && lag <= 0.05 && abs(impactKick) < 0.038)
        impactKick = f.direction * 0.038;
    }
    const flarePressure = reduced.matches ? null : accents.crowd(g, sub);
    for (const f of pool) {
      const { ring, flash, rays, m, star } = f;
      if (f.age >= f.life || f.age === 999) {
        ring.visible = flash.visible = rays.visible = star.visible = false;
        continue;
      }
      // Do not stack the old round puff on the new grounded sole cue.
      if(f.sole || f.floorWin){
        ring.visible = flash.visible = rays.visible = star.visible = false;
        continue;
      }
      const u = f.age / f.life;
      if (f.cue) {
        drawContact(f, u, dummy, reduced.matches, many);
        continue;
      }
      const k = f.scale,
        out = 1 - (1 - u) ** 3;
      star.visible = false;
      ring.visible = !f.dust && !f.launch;
      rays.visible = !reduced.matches;
      flash.visible = !reduced.matches || !f.dust;
      m.opacity =
        (1 - u) ** 1.38 * (f.dust ? 0.59 : 1) * (reduced.matches ? 0.55 : 1);
      if (f.sealEnd) {
        awardRing.color.copy(m.color);
        awardRing.opacity = m.opacity;
        ring.material = awardRing;
      } else ring.material = m;
      const z = f.z + (f.dust ? 0.23 : 0.96);
      ring.position.set(f.x, f.y, z);
      const radius = k * (f.charge ? 1.2 - out : 0.11 + 0.92 * out);
      ring.scale.set(radius, radius, 1);
      flash.position.copy(ring.position);
      const stacked = f.ultimate && f.launch ? (flarePressure?.[f.sourceIndex] || 0) : 0;
      flash.material.opacity = m.opacity * (f.dust ? 0.22 : 0.49) * (1 - 0.68 * stacked);
      m.opacity *= 1 - 0.22 * stacked; // decorative rays only, never a contact cue
      flash.scale.set(k * (2.06 - u), k * (f.dust ? 0.56 : 1.41 - u), 1);
      if (!rays.visible) continue;
      rays.count = f.launch ? 7 : f.dust ? 8 : 12;
      for (let j = 0; j < rays.count; j++) {
        const seed = sin(3.8 * j + f.x * 6.14);
        const a = (2 * pi * j) / rays.count + 0.21 + 0.22 * seed;
        const r = radius * (0.74 + seed * 0.31 + 0.27 * (j % 2));
        if (f.launch) {
          const dy = (j - 3) / 3;
          dummy.position.set(
            f.x + f.direction * (out * (0.63 + 0.26 * seed) - 0.14),
            f.y + dy * (0.12 + 0.28 * out),
            z - 0.36,
          );
          dummy.rotation.set(0, 0, f.direction * dy * 0.33);
          dummy.scale.set((0.18 + seed * 0.1) * (1 - u), 0.024 * (1 - u), 0.02);
        } else if (f.dust) {
          const d = j % 2 ? -1 : 1;
          dummy.position.set(
            f.x + d * (0.13 + out * (0.48 + 0.195 * seed)),
            f.y + (0.1 + 0.09 * seed) * 4 * u * (1 - u),
            z + seed * 0.16,
          );
          dummy.rotation.set(0.3, 0, d * 0.24);
          dummy.scale.set(0.06 + out * 0.19, 0.035 + out * 0.06, 0.084);
        } else {
          dummy.position.set(
            f.x + r * cos(a),
            f.y + r * sin(a) - u * u * 0.25,
            z,
          );
          dummy.rotation.set(0, 0, a - u * 0.25 * cos(a));
          dummy.scale.set(
            k * (1 - u) * (0.21 + 0.08 * seed),
            k * (1 - u) * 0.034,
            0.023,
          );
        }
        dummy.updateMatrix();
        rays.setMatrixAt(j, dummy.matrix);
      }
      rays.instanceMatrix.needsUpdate = true;
    }
    let floor,
      j = 0,
      punch = 0;
    if (g) {
      ({ focus, zoom, floor, j, punch } = direct(
        g,
        ratio,
        H,
        dt,
        reset,
        impactKick,
        reduced.matches,
      ));
    } else if (preview) {
      floor = vertical ? 0.47 : 0.82;
      zoom = vertical ? max(7.36, 3.05 / ratio) : max(4.05, 5.63 / ratio);
      focus = vertical ? 0 : zoom * ratio * 0.22;
    } else {
      floor = vertical ? 0.557 : 0.833;
      zoom = vertical ? max(7.9, 4.33 / ratio) : max(4.23, 6.82 / ratio);
      focus = vertical ? 0 : -zoom * ratio * 0.183;
    }
    if(g?.phase==="ready" && g.wait<98 && !reduced.matches){
      const reveal=Math.sin(Math.PI*g.wait/98);
      zoom*=1+.14*reveal;
      focus+=.27*reveal;
    }
    isFight = combat;
    const markerUnit=vertical ? max(.39,zoom*22/H) : max(.33,zoom*17/H);
    const marks=many ? markersFor(g.p,markerUnit) : [];
    for (let i = 0; i < slots.length; i++) {
      let p = null;
      if (preview) {
        if (!i) p = { id: ids[0], dir: 1, x: 0, y: 0, act: "idle", showAngle: 0 };
      } else if (g) {
        if (i < g.p.length) p = g.p[i];
      } else if (i < 2) {
        p = {
          id: ids[i] ?? ids[0],greet:true,
          dir: i ? -1 : 1,
          x: (i ? 1 : -1) * (vertical ? 0.93 : 1.057),
          y: 0,
          act: "idle",
        };
      }
      const slot = slots[i];
      // No protected role silhouette is created while the menu is still on screen.
      if(p&&isNative(p.id)&&!host)p=null;
      if (!p) {
        if (actors[i]) actors[i].root.visible = false;
        slot.shadow.visible =
          slot.shield.visible =
          slot.aura.visible =
          slot.arc.visible =
          slot.badge.visible =
          slot.tag.visible =
            false;
        slot.trace(actors[i] || EMPTY_ACTOR, IDLE_PROBE, 0, true);
        continue;
      }
      const probe=calContext && i===self && combat && !preview ? calContext:null;
      // When explicitly calibrating, snap both visuals to the same solved arena
      // pose rather than mixing a presentation extrapolation with the truth.
      if(probe)p={...p,x:probe.x,y:probe.y,dir:probe.dir,act:probe.action};
      const key = p.id;
      const pick = isNative(key) ? pullNative(i,key) : null;
      if(isNative(key)&&!pick){
        if(actors[i])actors[i].root.visible=false;
        slot.shadow.visible=slot.shield.visible=slot.aura.visible=slot.arc.visible=slot.badge.visible=slot.tag.visible=false;
        slot.trace(EMPTY_ACTOR,IDLE_PROBE,0,true);
        audit("pose-gap",{role:key,slot:i,tick:host?.tick,motion:"native-unvalidated",reason:"no prepared native actor"});
        continue;
      }
      const swapped = !actors[i] || (pick ? actors[i]!==pick : actors[i].dataId!==key);
      if (swapped) {
        if (actors[i]) {
          scene.remove(actors[i].root);
          const pool=spare[actors[i].dataId];
          if(actors[i].native){/* Native manager owns uniquely prepared instances; never enter the legacy pool. */}
          else if(pool.length<1)pool.push(actors[i]);
          else{
            // Dispose only per-rig buffers and instance materials, never shared textures.
            const retired=new Set();
            actors[i].root.traverse(o=>{
              o.geometry?.dispose();
              o.skeleton?.dispose();
              if(o.material?.vertexColors || ["jacket","sneaker","boxing-glove","face"].includes(o.name))retired.add(o.material);
            });
            for(const m of retired)m.dispose();
          }
        }
        const fresh = pick ?? (spare[key].pop() ?? animal(key));
        audit("slot-bind",fresh.native?{...fresh.identity,tick:host?.tick,backend:"native-authored-v1"}:{slot:i,role:key,tick:host?.tick,backend:"legacy-six"});
        fresh.dataId = key;
        fresh.tint = pets[key][3];
        scene.add(fresh.root);
        actors[i] = fresh;
        slot.tag.material.map = markers[key];
      }
      const a = actors[i];
      slot.shadow.visible = !(preview && i);
      const kit=i===self?wear:[];
      const z = combat ? depth(i) : i ? -0.312 : 0.27;
      let sample;
      if(a.native){
        a.drawn.clear();
        sample=a.paint(p,host,z,!!nativeContext?.online,scene,paused,sub);
        slot.trace(EMPTY_ACTOR,IDLE_PROBE,0,true);
        renderNative.push(a);
      } else {
      if(a.outfit!==kit.join(",")){
        a.dress(kit);
        a.outfit=kit.join(",");
      }
      a.root.visible = true;
      a.root.scale.y = a.root.scale.z = g?.boss && i===2 ? 1.23 : 1;
      a.root.rotation.y = preview ? preview.angle : 0;
      if(!reduced.matches && kit.includes("intro") && g?.phase==="ready" && g.wait<108 && g.wait>42)
        a.root.rotation.y=2*Math.PI*ease((108-g.wait)/66);
      if(!reduced.matches && kit.includes("pose") && p.act==="win")
        a.root.rotation.y=.5*Math.sin(t*7);
      const bow = g?.phase==="ready" && !reduced.matches ? Math.sin(Math.PI*clamp((90-g.wait)/76)) : 0;
      if(bow>0)a.root.rotation.y+=bow*[.45,-.48,.29,1.04,.62,-.7,-.96,.35][key]*p.dir;
      sample = a.pose(
        p,
        t,
        !combat,
        dt,
        g?.tick || 0,
        paused,
        sub,
        reset || swapped,
        slot.recoil,
      );
      a.root.scale.x *= a.root.scale.y;
      a.root.position.z = z;
      slot.trace(a, p, dt, !combat, reset, reduced.matches);
      if(probe && cal.update(probe,a,z))a.root.visible=false;
      a.flash.value = slot.flash;
      }
      const { shadow, shield, aura, arc, badge, tag } = slot;
      const reception=a.native&&p.hp===0?a.root.userData.koReception:null;
      // Follow only the presentation of this already-out seat.
      shadow.position.set(reception?.root[0]??p.x,0.012,reception?.root[2]??z);
      if(reception?.phase==='stowed')shadow.visible=false;

      shadow.material.opacity = max(0.12, 0.62 - p.y * 0.165);
      const mark=marks[i];
      const crowded=mark?.alpha || 0;
      badge.visible = many && (i === self || crowded > 0) && p.hp > 0;
      tag.visible = crowded > 0;
      if (badge.visible) {
        const unit=markerUnit;
        const x=mark?.x ?? p.x;
        const tagY=p.y+2.93;
        badge.position.set(x, tagY, 0);
        badge.scale.setScalar(unit / 0.39);
        badge.material.opacity = i === self ? 1 : crowded;
        badge.material.color.set(
          i === self
            ? 0xffef61
            : g.mode==='brawl' ? [0xff7575,0x5cefff,0x99ff85,0xea9eff][i]
            : p.team === g.p[self]?.team
              ? 0x63eaff
              : 0xff5f63,
        );
        tag.position.set(x, tagY + unit * 0.71, 0);
        tag.scale.setScalar(unit);
        tag.material.opacity = crowded;
      }
      const guard =
        p.act === "guard" || (p.act === "two" && p.id === 1 && sample.t < 31);
      slot.cover = mix(
        slot.cover,
        +guard,
        1 - Math.exp(-dt * (guard ? 47 : 24)),
      );
      shield.visible = slot.cover > 0.008;
      shield.position.set(p.x, p.y + 1.23, z);
      shield.material.uniforms.power.value =
        slot.cover * (reduced.matches ? 0.76 : 0.9 + 0.1 * clamp((p.parry || 0) / 6));
      const { ult, skill, cast, wind, force, follow, kick } = sample;
      const power = clamp(wind * 0.52 + max(0, force) + follow * 0.33);
      aura.visible = (ult || skill || cast) && power > 0.005;
      if (aura.visible) {
        aura.position.set(
          p.x + p.dir * (0.24 + 0.64 * force),
          p.y + 1.12 + wind * 0.14,
          z + 0.58,
        );
        aura.material.color.set(a.tint);
        aura.scale.setScalar((ult ? 1.32 : 0.94) * (0.82 + 0.34 * power));
        aura.material.opacity = power * (reduced.matches ? 0.25 : 0.58);
      }
      arc.visible =
        (ult || skill || kick > 0) && (force > 0.012 || follow > 0.012);
      if (arc.visible) {
        const reach = clamp(force + 0.53 * follow);
        const tilt = kick
          ? 0.57
          : p.id === 2
            ? -0.53
            : 0.34 * (sample.hands[0] - sample.hands[1]);
        arc.position.set(
          p.x + p.dir * 0.44,
          p.y + 1.11 - tilt * 0.65,
          z + 0.58,
        );
        arc.scale.set(
          p.dir * (0.48 + reach * (ult ? 0.79 : 0.66)),
          0.84 + 0.25 * reach,
          0.92,
        );
        arc.rotation.set(0.29, 0, p.dir * (tilt + 0.28 * follow));
        arc.material.opacity =
          reach * (reduced.matches ? 0.29 : ult ? 0.81 : 0.74);
        arc.material.color.set(ult ? 0xffc630 : a.tint);
      }
    }
    for (let [i, { dot, halo, stream }] of missiles.entries()) {
      const s = g?.shots[i];
      dot.visible = halo.visible = stream.visible = !!s;
      if (s) {
        const id = g.p[s.i].id;
        if (dot.userData.type !== id) {
          dot.clear();
          dot.add(shapes[id].clone());
          dot.userData.type = id;
        }
        const x = s.x + s.v * sub;
        const z = depth(s.i);
        dot.position.set(x, s.y, z + 0.154);
        dot.scale.x = Math.sign(s.v);
        dot.rotation.z = [1, 2, 5, 6].includes(id)
          ? t * 8.22
          : sin(t * 10.44) * 0.19;
        halo.position.copy(dot.position);
        stream.position.set(x - Math.sign(s.v) * 0.235, s.y, 0.1);
        stream.scale.set(0.97, 0.32, 1);
        halo.material.color.set(pets[g.p[s.i].id][3]);
        stream.material.color.copy(halo.material.color);
        halo.material.opacity = 0.67;
        halo.position.z = z - 0.19;
        stream.position.z = z - 0.18;
      }
    }
    const receipt=[];
    if(host&&!host.ot&&!nativeContext?.online)for(const native of renderNative){
      const i=native.identity.slot,q=host.p[i],m=native.root.userData.koReception;
      if(!native.root.visible||q?.hp!==0||q.act!=='ko'||!m||m.round!==host.round||m.authorityTick!==host.tick)continue;
      if(!['receive','dock','depart'].includes(m.phase))continue;
      const journey=m.phase==='receive'?Math.min(1,m.progress/.18):m.phase==='depart'?.88*(1-.53*m.departProgress):.88;
      if(journey<=.022)continue;
      receipt.push({slot:i,phase:m.phase,x:m.root[0],z:m.root[2],strength:journey});
    }
    accents(g, pool, depth, sub, t, reduced.matches, quality, W, receipt, read.marks);
    if(exact&&globalThis.__fightFeedbackWitness)globalThis.__fightFeedbackWitness({tick:exact.tick,round:exact.round,marks:read.marks.map(x=>({...x})),released:read.released,stats:accents.fightStats()});
    if(host&&receipt.length)audit("ko-ground-readback",{tick:host.tick,round:host.round,receipt,vertices:accents.koGroundCount()});
    const rising = [5,8,10].includes(n);
    for (let j = 0; j < bits.count; j++) {
      const z = ((j * 11) % 17) * 0.48 - 6;
      dummy.position.set(
        ((j * 3.73 + t * 0.495) % 17) - 8.5,
        (rising ? 0 : 6) + (rising ? 1 : -1) * ((j * 3.436 + t * (0.38 + (j % 5) * 0.082)) % 6),
        z,
      );
      dummy.rotation.set(t + j * 1.14, j * 2.71, t * 0.93 + j);
      dummy.scale.set(n === 3 ? .025 : .049, n === 4 ? .09 : .022, .014);
      dummy.updateMatrix();
      bits.setMatrixAt(j, dummy.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
    const half = zoom * 0.5 * (1 - punch),
      y = (floor - 0.5) * zoom + 0.013;
    cam.left = -half * ratio;
    cam.right = -cam.left;
    cam.top = half;
    cam.bottom = -half;
    // Move along the viewing ray so the near plane cannot cut through the
    // foreground when the orthographic frame widens on a portrait screen.
    const distance = max(1, zoom * 0.116);
    cam.position.set(
      focus + j,
      y + (many ? 4.65 : 3.87) * distance + j * 0.44,
      17 * distance,
    );
    cam.lookAt(focus + j, y + j * 0.44, 0);
    cam.updateProjectionMatrix();
    zone.visible=!!g?.capScore;
    if(zone.visible) zone.material.color.setHex(g.hold<0?0xffe8ab:g.hold===0?0x48eaff:0xff5c76);
    pickups.forEach((item,i)=>{
      const drop=g?.drops?.[i];
      item.visible=!!drop;
      if(!drop)return;
      item.position.set(drop.x,.38+.075*sin(4*t),.43);
      item.rotation.y=t*3;
      item.material.color.setHex([0x25f57a,0xffc31c,0xfa3555,0x318cff][drop.kind]);
      item.material.emissive.copy(item.material.color).multiplyScalar(.37);
    });
    cam.updateMatrixWorld(true);
    if(host)for(const native of renderNative){
      native.finalizeReception?.(host,cam);
      if(native.root.userData.koReception?.phase==='stowed'){const shot=slots[native.identity.slot];shot.shadow.visible=false;}
    }
    renderer.render(scene, cam);
    if(host&&renderNative.length)nativeAuditFrame(host,renderNative.map(a=>a.frame()),nativeContext?.scope);
  }
  return { draw, portraits, fighterCards:draftNativePortraits,calibrate:on=>cal.activate(on),get calibrationOpen(){return cal.open;} };
}
