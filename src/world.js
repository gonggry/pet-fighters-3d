import * as T from "three";
import { trail, burst } from "./impact.js";
import spring from "./art/sun.webp";
import moon from "./art/moon.webp";
import coast from "./art/sea.webp";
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
  nextQuality,
  shadowsEnabled,
  SLOW_FRAME,
} from "./quality.js";
export const scenery = [spring, moon, coast];
const palettes = [
  ["#ae4d24", "#dc8743", "#ffce7a", "#ffaca8", "#d53a20"],
  ["#182953", "#305475", "#4ed1cc", "#74ffef", "#254774"],
  ["#7d3733", "#c56043", "#ffc259", "#fbd16f", "#982839"],
];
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
    for (let j = 0; j < 20; j++) {
      const y = j * 80;
      for (let i = -1; i < 5; i++) {
        const x = i * 512 + ((j % 3) - 1) * 176;
        c.fillStyle = wood;
        c.fillRect(x + 2, y + 3, 509, 77);
        c.fillStyle = "rgba(255,224,164," + rng() * 0.21 + ")";
        c.fillRect(x + 2, y + 3, 509, 77);
        c.fillStyle = "#ffffff48";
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
          c.strokeStyle = z % 2 ? "#340f260f" : "#ffffd524";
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
    c.globalAlpha = 0.71;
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
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 80);
  const sky = new T.HemisphereLight(0xfff8ff, 0xffdaeb, 1.61),
    sun = new T.DirectionalLight(0xffedd5, 2.24),
    rim = new T.DirectionalLight(0xfff7d7, 3.01);
  sun.position.set(-4, 7, 4);
  rim.position.set(2, 4, -5);
  scene.add(sun, rim, sky);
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
    actors = [null, null, null, null],
    levels = [];
  const photo = new T.OrthographicCamera(-0.975, 0.975, 0.93, -1.02, 0.01, 20);
  renderer.setSize(172, 172, false);
  renderer.shadowMap.enabled = false;
  for (let id = 0; id < pets.length; id++) {
    const a = animal(id);
    scene.add(a.root);
    a.pose({ x: 0, y: 0, act: "idle", dir: 1, id }, 0.42, true);
    const h = a.head.position.y + (id === 1 ? 0.195 : -0.052);
    photo.position.set(0, h + 0.46, 7);
    photo.lookAt(0, h, 0);
    renderer.render(scene, photo);
    portraits.push(canvas.toDataURL());
    scene.remove(a.root);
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
    const shield = mesh(
      scene,
      new T.SphereGeometry(1, 24, 18),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec3 n;void main(){float t=pow(1.-abs(normalize(n).z),2.);gl_FragColor=vec4(.22,.88,1.,.13+t*1.74);}",
      }),
    );
    shield.scale.set(0.976, 1.336, 0.98);
    const aura = sprite(0, 0, 0, 0xffea40, 1);
    const arc = mesh(
      scene,
      new T.TorusGeometry(0.56, 0.058, 6, 36, 2.75),
      new T.MeshBasicMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    return { shadow, shield, aura, arc, trace: trail(scene), flash: 0 };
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
    quality = 1.5,
    then = 0,
    focus = 0,
    zoom = 5,
    impulse = 0,
    frameIndex = 0,
    stage = null,
    isFight = false,
    frameCounter = 0,
    slowFrames = 0;
  let pushDir = 1,
    punch = 0;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const bg = document.getElementById("land");
  function rescale() {
    W = innerWidth;
    H = innerHeight;
    vertical = W <= H;
    ratio = W / H;
    renderer.setPixelRatio(pixelRatio(devicePixelRatio, W, H, quality));
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = shadowsEnabled(W, quality);
  }
  rescale();
  addEventListener("resize", rescale);

  function draw(g, ids, n, t, sound, paused = false, preview = null, sub = 0) {
    const dt = paused ? 0 : min(0.1, clamp(t - then));
    then = t;
    if (paused && g) t = g.tick / 60;
    if (dt > 0 && dt < 0.25 && !document.hidden) {
      slowFrames += dt > SLOW_FRAME ? 1 : 0;
      if (++frameCounter === 100) {
        const next = nextQuality(quality, slowFrames, frameCounter);
        if (next !== quality) {
          quality = next;
          rescale();
        }
        slowFrames = frameCounter = 0;
      }
    }
    if (map !== n) {
      if (stage) scene.remove(stage);
      stage = levels[n] ??= arena(n);
      scene.add(stage);
      map = n;
      bg.style.backgroundImage = "url(" + scenery[n] + ")";
      bits.material.color.set(palettes[n][3]);
      sky.color.set(n === 1 ? 0xbcdfff : 0xfff8ff);
      sun.color.set(n === 1 ? 0xe4eaff : 0xffedd5);
      rim.color.set(n === 1 ? 0x41f3ff : n === 2 ? 0xffb864 : 0xfff3bc);
    }
    const combat = !!g;
    if (!combat || g.serial < lastSerial || isFight !== combat) {
      lastSerial = 0;
      impulse = punch = 0;
      for (let o of slots) o.flash = 0;
      for (let f of pool) f.age = 999;
    }
    const ult = g?.p.find((p) => p.act === "super" && p.left >= 44);
    const energy = ult ? sin(((66 - ult.left) / 23) * pi) : 0;
    const zoomLight = 1 + energy * 0.36;
    rim.intensity = 3.01 * zoomLight;
    stage.children[0].material.color.setScalar(1 - energy * 0.71);
    bg.style.opacity = String(1 - energy * 0.75);
    for (let e of g?.fx || []) {
      if (e.key <= lastSerial) continue;
      lastSerial = e.key;
      const strong =
          ["ko", "power", "break", "counter"].includes(e.kind) || e.n >= 10,
        impact = e.kind === "hit" || e.kind === "counter" || e.kind === "break";
      if (e.kind !== "dust") sound(e.kind, e.n, g.p[e.i]?.id);
      if (e.kind === "swish") continue;
      const f = pool[frameIndex++ % pool.length],
        col =
          e.kind === "block"
            ? 0x54e5ff
            : impact
              ? 0xffba3c
              : pets[g.p[e.i].id][3];
      f.age = 0;
      f.x = e.x;
      f.y = e.y;
      f.m.color.set(col);
      f.flash.material.color.set(col);
      f.dust = e.kind === "dust";
      f.impact = impact || e.kind === "block";
      f.star.material.uniforms.shade.value.set(
        e.kind === "block" ? 0x43cafd : strong ? 0xff8517 : 0xffb625,
      );
      f.star.material.uniforms.phase.value = e.key * 1.357;
      f.direction = g.p[e.i].dir * (e.kind === "block" ? -1 : 1);
      f.strong = strong;
      const target = e.t ?? 1 - e.i;
      if (impact && slots[target])
        slots[target].flash = reduced.matches ? 0 : strong ? 0.34 : 0.205;
      f.scale = f.dust ? 0.26 : strong ? 1.56 : 0.77;
      f.life = f.dust ? 0.23 : strong ? 0.39 : 0.26;
      if ((impact || e.kind === "ko") && !reduced.matches) {
        impulse = Math.max(impulse, strong ? 0.073 : 0.028);
        pushDir = f.direction;
        punch = strong ? 0.035 : 0.011;
      }
    }
    for (let f of pool) {
      const { ring, flash, rays, m } = f;
      if (f.age > f.life || f.age === 999) {
        ring.visible = flash.visible = rays.visible = f.star.visible = false;
        continue;
      }
      const u = f.age / f.life,
        k = f.scale;
      ring.visible = !f.dust && (!f.impact || f.strong);
      f.star.visible = f.impact && u < 0.72;
      if (f.star.visible) {
        f.star.position.set(f.x, f.y + 0.078, 1.004);
        f.star.scale.setScalar(
          (f.strong ? 0.89 : 0.64) * (0.57 + 0.58 * ease(u * 3.1)),
        );
        f.star.material.uniforms.age.value = u;
      }
      rays.visible = flash.visible = true;
      m.opacity = (1 - u) ** 1.17;
      flash.material.opacity =
        m.opacity *
        (f.dust ? 0.19 : f.impact ? 0.49 : 0.74) *
        (reduced.matches ? 0.55 : 1);
      ring.position.set(f.x, f.y, 0.92);
      flash.position.copy(ring.position);
      ring.scale.setScalar(k * (0.12 + ease(u) * 0.99));
      flash.scale.setScalar(
        k * ((f.impact && f.strong ? 1.59 : 2.08) * (1 - 0.91 * u)),
      );
      for (let j = 0; j < 12; j++) {
        let a = (j * pi) / 6 + 0.21 + 0.17 * sin(8 * j + f.x),
          r = k * (0.154 + ease(u) * (j % 2 ? 0.88 : 1.41));
        dummy.position.set(
          f.x + r * cos(a) + (f.impact ? f.direction * u * 0.48 : 0),
          f.y + r * sin(a) - u * u * 0.29,
          0.93,
        );
        dummy.rotation.set(0, 0, a);
        dummy.scale.set(k * (1 - u) * (0.29 - 0.01 * j), 0.038 * k, 0.024);
        dummy.updateMatrix();
        rays.setMatrixAt(j, dummy.matrix);
      }
      rays.instanceMatrix.needsUpdate = true;
      if (!paused) f.age += dt;
    }
    let middle = 0,
      height = 5,
      floor = 0;
    if (g) {
      let minX = Infinity,
        maxX = -Infinity,
        h = 0;
      for (const p of g.p) {
        minX = min(minX, p.x);
        maxX = max(maxX, p.x);
        h = max(h, p.y);
      }
      const many = g.p.length > 2,
        spread = maxX - minX;
      middle = (minX + maxX) / 2;
      floor = (vertical ? 0.599 : H <= 540 ? 0.72 : 0.792) + 0.049 * min(1, h);
      height = max(
        (spread + (many ? (vertical ? 2.3 : 3.9) : vertical ? 2.39 : 3.52)) /
          ratio,
        (3.06 + h * 0.83) / (floor - (vertical ? 0.145 : 0.102)),
        vertical ? 5.96 : many ? 4.55 : 4.72,
      );
      const special = g.p.find((a) => a.act === "super" && a.left >= 49);
      if (special) {
        middle = special.x;
        height = max(
          3.95,
          3.46 / ratio,
          (3.04 + special.y) / (floor - (vertical ? 0.134 : 0.099)),
        );
      }
      if (g.phase === "round" && g.winner >= 0 && g.wait < 92) {
        const champ =
          g.p.find((p) => p.team === g.winner && p.hp > 0) ??
          g.p.find((p) => p.team === g.winner) ??
          g.p[0];
        middle = champ.x;
        height = max(4, 3.5 / ratio, 3.06 / (floor - 0.128));
      }
    } else {
      floor = vertical ? 0.557 : 0.833;
      height = vertical ? max(7.9, 4.33 / ratio) : max(4.23, 6.82 / ratio);
      middle = vertical ? 0 : -height * ratio * 0.183;
    }
    if (preview) {
      floor = vertical ? 0.47 : 0.82;
      height = vertical ? max(7.36, 3.05 / ratio) : max(4.05, 5.63 / ratio);
      middle = vertical ? 0 : height * ratio * 0.22;
    }
    if (isFight !== combat || !combat || abs(height - zoom) > 4 || paused) {
      zoom = height;
      focus = middle;
    } else {
      focus = mix(focus, middle, 1 - Math.exp(-dt * 19));
      zoom = mix(zoom, height, 1 - Math.exp(-dt * (height > zoom ? 22 : 9)));
    }
    isFight = combat;
    for (let i = 0; i < slots.length; i++) {
      let p = null;
      if (preview) {
        if (!i)
          p = { id: ids[0], dir: 1, x: 0, y: 0, act: "idle" };
      } else if (g) {
        if (i < g.p.length) p = g.p[i];
      } else if (i < 2) {
        p = {
          id: ids[i] ?? ids[0],
          dir: i ? -1 : 1,
          x: (i ? 1 : -1) * (vertical ? 0.93 : 1.057),
          y: 0,
          act: "idle",
        };
      }
      const slot = slots[i];
      if (!p) {
        if (actors[i]) actors[i].root.visible = false;
        slot.shadow.visible =
          slot.shield.visible =
          slot.aura.visible =
          slot.arc.visible =
            false;
        slot.trace(actors[i] || EMPTY_ACTOR, IDLE_PROBE, 0, 0xffffff, true);
        continue;
      }
      const key = p.id;
      if (!actors[i] || actors[i].dataId !== key) {
        if (actors[i]) scene.remove(actors[i].root);
        const fresh = animal(key);
        fresh.dataId = key;
        scene.add(fresh.root);
        actors[i] = fresh;
      }
      const a = actors[i];
      slot.shadow.visible = !(preview && i);
      a.root.visible = true;
      a.root.rotation.y = preview ? preview.angle : 0;
      const stop = paused;
      a.pose(
        p,
        combat ? g.tick / 60 : t,
        !combat,
        stop ? 0 : dt,
        g?.tick || 0,
        stop,
        sub,
      );
      slot.trace(a, p, g?.tick || 0, pets[p.id][3], !combat || paused);
      a.flash.value = slot.flash;
      slot.flash *= Math.exp(-dt * 28);
      if (!combat) a.root.position.z = i ? -0.312 : 0.27;
      else a.root.position.z = 0;
      const { shadow, shield, aura, arc } = slots[i];
      shadow.position.set(p.x, 0.012, a.root.position.z);
      shadow.material.opacity = 0.62 - p.y * 0.165;
      shield.visible = p.act === "guard" || (p.act === "two" && p.id === 1);
      shield.position.set(p.x, p.y + 1.23, 0);
      let ult = p.act === "super",
        skill = p.act === "two",
        swing = p.act === "hit" && p.chain === 3;
      aura.visible = ult || skill || p.act === "one";
      aura.position.set(p.x + p.dir * 0.56, p.y + 1.04, 0.76);
      aura.material.color.set(pets[p.id][3]);
      aura.scale.setScalar((ult ? 1.52 : 1.05) + 0.103 * sin(t * 37));
      aura.material.opacity = (ult ? 0.63 : 0.83) * (reduced.matches ? 0.6 : 1);
      arc.visible =
        ult || skill || (swing && p.len - p.left >= 6 && p.len - p.left <= 14);
      if (arc.visible) {
        const u = (p.len - p.left) / p.len;
        arc.position.set(p.x + p.dir * 0.826, p.y + 1.09, 0.74);
        arc.scale.set(p.dir * (ult ? 1.76 : 1.18), 1, 0.92);
        arc.rotation.set(0.32, 0, -2.62 + u * (ult ? 16 : 5));
        arc.material.opacity = sin(pi * u) * (swing ? 0.43 : ult ? 0.61 : 0.54);
        arc.material.color.set(ult ? 0xffc630 : pets[p.id][3]);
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
        dot.position.set(s.x, s.y, 0.154);
        dot.scale.x = Math.sign(s.v);
        dot.rotation.z = [1, 2, 5, 6].includes(id)
          ? g.tick * 0.137
          : sin(g.tick * 0.174) * 0.19;
        halo.position.copy(dot.position);
        stream.position.set(s.x - Math.sign(s.v) * 0.235, s.y, 0.1);
        stream.scale.set(0.97, 0.32, 1);
        halo.material.color.set(pets[g.p[s.i].id][3]);
        stream.material.color.copy(halo.material.color);
        halo.material.opacity = 0.67;
        halo.position.z = -0.19;
        stream.position.z = -0.18;
      }
    }
    for (let j = 0; j < bits.count; j++) {
      const z = ((j * 11) % 17) * 0.48 - 6;
      dummy.position.set(
        ((j * 3.73 + t * 0.495) % 17) - 8.5,
        6 - ((j * 3.436 + t * (0.38 + (j % 5) * 0.082)) % 6),
        z,
      );
      dummy.rotation.set(t + j * 1.14, j * 2.71, t * 0.93 + j);
      dummy.scale.set(0.049, 0.022, 0.011);
      dummy.updateMatrix();
      bits.setMatrixAt(j, dummy.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
    const j = pushDir * impulse * cos(t * 86);
    const half = zoom * 0.5 * (1 - punch),
      y = (floor - 0.5) * zoom + 0.013;
    cam.left = -half * ratio;
    cam.right = -cam.left;
    cam.top = half;
    cam.bottom = -half;
    cam.position.set(focus + j, y + 3.87 + j * 0.44, 17);
    cam.lookAt(focus + j, y + j * 0.44, 0);
    impulse *= Math.exp(-dt * 18);
    punch *= Math.exp(-dt * 16);
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  return { draw, portraits };
}
