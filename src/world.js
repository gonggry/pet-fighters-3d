import * as T from "three";
import {
  group,
  mesh,
  egg,
  box,
  tube,
  bake,
  pi,
  sin,
  cos,
  animal,
} from "./pets.js";
import { pets } from "./game.js";
function landscape(index) {
  let seed = 331;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const land = group(),
    ground = group(),
    sea = index === 2,
    bamboo = index === 1,
    wood = 0x723734,
    red = 0xc03321,
    roof = 0x273751;
  const cloud = new T.IcosahedronGeometry(1, 1);
  const tuft = (p, c, ...args) => mesh(p, cloud, c, ...args);
  for (let i = 0; i < 30; i++) {
    let x = rand() * 76 - 38,
      y = rand() * 6,
      z = -20 - rand() * 20;
    tuft(land, bamboo ? 0x317269 : 0x536295, x, -4, z, 6 + y, y + 7, 5);
    tuft(land, 0xfff8e6, x, 4 + y, z, 3 + rand() * 3, 0.24 + rand(), 2);
  }
  box(land, sea ? 0x3589ab : 0x64babc, 0, -0.56, -14, 85, 0.35, 28);
  for (let n = 0; n < 96; n++)
    box(
      land,
      0xffebcf,
      rand() * 32 - 16,
      -0.37,
      -4 - rand() * 15,
      rand() * 1.5,
      0.018,
      0.067,
    );
  box(ground, wood, 0, -0.19, 0, 32, 0.2, 8);
  for (let j = -5; j < 6; j++)
    for (let i = -9; i < 10; i++)
      box(
        ground,
        sea
          ? [0xb5734a, 0xc5784b, 0xda9862][Math.floor(rand() * 3)]
          : [0xbfa599, 0xd4b8a1, 0xc7ad9e, 0xe3c5aa][Math.floor(rand() * 4)],
        i * 1.5 + (j % 2) * 0.75,
        -0.066,
        j * 0.73,
        1.488,
        0.132,
        0.722,
      );
  const rail = sea ? wood : red;
  for (let i = -10; i <= 10; i++) {
    box(land, rail, i * 1.31, 0.48, -3.26, 0.17, 0.98, 0.17);
    box(land, roof, i * 1.31, 1, -3.26, 0.225, 0.195, 0.225);
    box(land, 0xf2ae51, i * 1.31, 1.11, -3.26, 0.237, 0.05, 0.237);
  }
  for (let j of [0.32, 0.78]) box(land, rail, 0, j, -3.26, 28, 0.124, 0.13);
  if (index === 0) {
    for (let i = -15; i <= 15; i++) {
      let y = 1.2 - i * i * 0.006;
      box(land, red, i * 0.42, y, -8, 0.48, 0.46, 2.4);
      for (let z of [-7, -9]) {
        if (i % 2 === 0)
          box(land, red, i * 0.42, y + 0.66, z, 0.118, 0.96, 0.12);
        box(land, red, i * 0.42, y + 1, z, 0.48, 0.12, 0.16).rotation.z =
          -i * 0.029;
      }
    }
    for (let n = 0; n < 4; n++) {
      let x = 3.65,
        h = 1 + n * 1.97,
        w = 2.68 - n * 0.31;
      box(land, red, x, h, -15, w * 1.28, 1.96, w * 1.28);
      for (let j = -2; j <= 2; j++)
        box(
          land,
          0xffca76,
          x + j * w * 0.24,
          h,
          -15 + w * 0.647,
          w * 0.16,
          0.91,
          0.05,
        );
      tube(
        land,
        roof,
        x,
        h + 1.44,
        -15,
        w * 0.432,
        w * 1.485,
        1.06,
        4,
      ).rotation.y = pi / 4;
      tube(
        land,
        0xdaa057,
        x,
        h + 0.94,
        -15,
        w * 1.46,
        w * 1.49,
        0.108,
        4,
      ).rotation.y = pi / 4;
    }
    tube(land, roof, 3.65, 9.72, -15, 0.024, 0.192, 2);
  }
  for (let s of [-1, 1]) {
    if (!sea) {
      for (let n = 0; n < 4; n++) {
        let x = s * (3.2 + n * 2.68),
          z = -5 - rand() * 5,
          h = 4 + rand() * 1.9;
        tube(land, wood, x, h / 2, z, 0.189, 0.46, h).rotation.z = -0.085 * s;
        for (let a of [-1, 1])
          tube(
            land,
            wood,
            x + a * 0.79,
            h * 0.71,
            z,
            0.145,
            0.25,
            2.94,
          ).rotation.z = -0.74 * a;
        for (let k = 0; k < 58; k++) {
          let u = rand() * 2 * pi,
            r = rand() * 3.38;
          tuft(
            land,
            bamboo
              ? [0x99c659, 0x35936b, 0x78b64b][k % 3]
              : [0xf7829c, 0xffb5ca, 0xffdae3, 0xf26992][k % 4],
            x + cos(u) * r,
            h + 0.44 - r * 0.3 + rand() * 1.48,
            z + sin(u) * r,
            0.54 + rand() * 0.87,
            0.4 + rand() * 0.53,
            0.89,
          );
        }
      }
      for (let i of [3, 6, 9]) {
        const x = s * i;
        tube(land, roof, x, 0.82, -3, 0.086, 0.123, 2.78);
        tube(land, 0xff7a31, x, 1.75, -3, 0.292, 0.293, 0.72, 12);
        for (let j of [1.36, 2.13])
          tube(land, roof, x, j, -3, 0.316, 0.354, 0.108, 8);
        tube(land, roof, x, 2.38, -3, 0.048, 0.517, 0.411, 4).rotation.y = 0.8;
        for (let k = -1; k <= 1; k++)
          box(land, 0xffec9c, x + k * 0.14, 1.75, -2.712, 0.055, 0.61, 0.052);
      }
    } else {
      for (let i = 0; i < 3; i++) {
        let x = s * (4 + i * 3),
          z = -5 - rand() * 4;
        tube(land, wood, x, 2, z, 0.148, 0.299, 6).rotation.z = 0.18 * s;
        for (let j = 0; j < 12; j++) {
          let q = (j * pi) / 6;
          tuft(
            land,
            j % 2 ? 0x16886b : 0x65ba6a,
            x - 0.5 * s + cos(q) * 1.14,
            4.8 + rand(),
            z + sin(q) * 1.14,
            1.87,
            0.154,
            0.36,
          ).rotation.set(0, -q, rand() - 0.5);
        }
      }
    }
  }
  if (bamboo) {
    for (let k = 0; k < 100; k++) {
      let x = rand() * 38 - 19,
        z = -9 - rand() * 10;
      const cane = group(land, x, 0, z);
      cane.rotation.z = rand() * 0.32 - 0.16;
      tube(cane, k % 2 ? 0x387952 : 0x7aab40, 0, 4, 0, 0.094, 0.18, 11, 6);
      for (let j = 1; j < 8; j++)
        tube(cane, 0x255b49, 0, j * 1.18, 0, 0.164, 0.17, 0.064, 6);
      bake(cane);
    }
  }
  if (sea) tuft(land, 0xffef98, 2, 2.12, -18, 2.65, 2.65, 2.65);
  for (let k = 0; k < 173; k++)
    tuft(
      ground,
      [0xff86ad, 0x93ce60, 0xffc681][index],
      rand() * 18 - 9,
      0.012,
      rand() * 6 - 3,
      0.052,
      0.012,
      0.031,
    ).rotation.y = rand() * 6;
  bake(land);
  bake(ground);
  if (!sea) {
    const blooms = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshLambertMaterial(),
      6800,
    );
    const o = new T.Object3D();
    for (let j = 0; j < blooms.count; j++) {
      let q = rand() * pi * 2,
        r = Math.sqrt(rand()) * 3.42,
        x = (3.72 + (j % 4) * 2.68) * (j % 8 < 4 ? 1 : -1),
        h = 0.04 + rand() * 0.115;
      o.position.set(
        x + r * cos(q),
        5.55 - r * 0.42 + rand() * 1.65,
        -6.38 + r * sin(q),
      );
      o.scale.set(h * 1.42, h, h * 0.97);
      o.rotation.z = rand() * pi;
      o.updateMatrix();
      blooms.setMatrixAt(j, o.matrix);
      blooms.setColorAt(
        j,
        new T.Color(
          (bamboo
            ? [0xb9e362, 0x558941, 0x1b944e]
            : [0xfc7a9a, 0xffc2da, 0xffe8e4])[j % 3],
        ),
      );
    }
    land.add(blooms);
  }
  return { land, ground };
}
function radial() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d"),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "white");
  g.addColorStop(0.48, "rgba(255,255,255,.68)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export function world(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.1, 70);
  const hemi = new T.HemisphereLight(0xfff6ef, 0xffceb8, 1.42),
    sun = new T.DirectionalLight(0xfff0db, 2.36),
    rim = new T.DirectionalLight(0xffe7ac, 2.65);
  sun.position.set(-4, 8, 5);
  rim.position.set(3, 6, -6);
  scene.add(hemi, sun, rim);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -7,
    right: 7,
    top: 4,
    bottom: -4,
    near: 0.5,
    far: 26,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.021;
  sun.shadow.intensity = 0.58;
  sun.position.set(-4, 8, 5);
  sun.target.position.set(0, 1, 0);
  scene.add(sun.target);
  const back = new T.Scene(),
    bgCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fill = sun.clone();
  fill.castShadow = false;
  back.add(hemi.clone(), fill, rim.clone());
  const target = new T.WebGLRenderTarget(900, 540, { depthBuffer: true });
  const backdrop = new T.Scene();
  const blur = new T.ShaderMaterial({
    uniforms: {
      frame: { value: target.texture },
      stepSize: { value: new T.Vector2() },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `uniform sampler2D frame;uniform vec2 stepSize;varying vec2 v;
 void main(){
  vec4 c=texture2D(frame,v)*2.;
  for(int i=0;i<12;i++){
   float j=float(i),a=j*2.39996;
   c+=texture2D(frame,v+vec2(cos(a),sin(a))*stepSize*sqrt(.5+j)*.38);
  }
  c/=14.;
  c.rgb=mix(c.rgb,vec3(.94,.63,.44)*c.a,.064);
  c.rgb/=max(c.a,.001);
  gl_FragColor=c;
  #include <colorspace_fragment>
 }`,
    transparent: true,
  });
  mesh(backdrop, new T.PlaneGeometry(2, 2), blur, 0, 0, 0);
  renderer.autoClear = false;
  const rescale = () => {
    const w = innerWidth,
      h = innerHeight;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.75, Math.sqrt(2300000 / (w * h))),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  rescale();
  addEventListener("resize", rescale);
  const cast = pets.map((_, i) => animal(i)),
    twins = [],
    portraits = [];
  const map = radial(),
    plane = new T.PlaneGeometry(),
    ring = new T.TorusGeometry(1, 0.024, 6, 56),
    orb = new T.SphereGeometry(1, 24, 16);
  const glow = (p, col, size, opacity = 1) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: col,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.scale.setScalar(size);
    p.add(s);
    return s;
  };
  const decks = [],
    deco = [],
    balls = [],
    sparks = [];
  let env = -1,
    seen = 0,
    shake = 0,
    focus = 0,
    zoom = 4.34;
  const trail = new T.Group();
  scene.add(trail);
  const fan = [];
  for (let j = 0; j < 12; j++) {
    let m = mesh(
      trail,
      new T.TorusGeometry(1, 0.033, 5, 40, pi * 1.16),
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
      0,
      0,
      0,
    );
    fan.push(m);
  }
  // Thumbnails are renders of the same models.
  const portrait = new T.PerspectiveCamera(30, 1, 0.1, 20);
  portrait.position.set(0, 1.64, 4.32);
  portrait.lookAt(0, 1.58, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(148, 148, false);
  for (let [i, h] of cast.entries()) {
    scene.add(h.root);
    h.pose({ x: 0, y: 0, dir: 1, act: "idle" }, 0.46, true);
    renderer.clear();
    renderer.render(scene, portrait);
    portraits[i] = canvas.toDataURL();
    scene.remove(h.root);
  }
  rescale();
  for (let i = 0; i < 2; i++) {
    const shadow = mesh(
      scene,
      plane,
      new T.MeshBasicMaterial({
        color: 0x301428,
        map,
        transparent: true,
        depthWrite: false,
        opacity: 0.64,
      }),
      0,
      0.025,
      0,
      2.62,
      1.42,
      1,
    );
    shadow.rotation.x = -pi / 2;
    const shield = group(scene),
      field = mesh(
        shield,
        orb,
        new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        }),
        0,
        0,
        0,
        1.25,
        1.39,
        1.24,
      );
    const arc = mesh(
      shield,
      ring,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.95 }),
      0,
      0,
      0,
      1.26,
      1.39,
      1,
    );
    const energy = glow(scene, 0xffdf89, 2.5);
    deco.push({ shadow, shield, field, arc, energy });
    const ball = group(scene),
      core = mesh(
        ball,
        orb,
        new T.MeshBasicMaterial({ color: 0xfff8ae }),
        0,
        0,
        0,
        0.28,
        0.28,
        0.28,
      ),
      halo = glow(ball, 0xffffff, 1.78);
    for (let j = 0; j < 3; j++)
      mesh(
        ball,
        ring,
        new T.MeshBasicMaterial({ color: 0xfffbd9 }),
        0,
        0,
        0,
        0.46,
        0.46,
        0.46,
      ).rotation.x = j;
    balls.push({ ball, core, halo });
  }
  const flecks = new T.InstancedMesh(
      new T.OctahedronGeometry(0.068),
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
      115,
    ),
    tmp = new T.Object3D();
  flecks.frustumCulled = false;
  scene.add(flecks);
  function stage(n) {
    if (n === env) return;
    if (env >= 0) {
      scene.remove(decks[env].ground);
      back.remove(decks[env].land);
    }
    env = n;
    const d = (decks[n] ??= landscape(n));
    scene.add(d.ground);
    back.add(d.land);
    d.ground.traverse((o) => {
      if (o.isMesh) o.receiveShadow = true;
    });
    const sky = ["#ffdfcf", "#dbf7da", "#ffae86"][n];
    back.fog = new T.FogExp2(sky, 0.04);
    canvas.style.background =
      "linear-gradient(" +
      ["#61caff", "#4cbcb7", "#a474bb"][n] +
      "," +
      sky +
      " 60%)";
    hemi.color.set(n === 2 ? 0xffdacf : 0xfff6ef);
    flecks.material.color.set([0xffbfd1, 0xbcf37b, 0xffdf8d][n]);
  }
  function burst(e, g) {
    let c = pets[g.p[e.i].id][3],
      color = e.kind === "hit" ? 0xffb328 : e.kind === "dust" ? 0xf8e8ca : c;
    let blast = group(scene, e.x, e.y, 0.69),
      flash = glow(blast, color, 3);
    const pulse = mesh(
      blast,
      ring,
      new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
      0,
      0,
      0,
    );
    const pieces = [];
    for (let j = 0; j < 15; j++) {
      let s = mesh(
        blast,
        new T.OctahedronGeometry(),
        j % 2 ? color : 0xfffae7,
        0,
        0,
        0,
      );
      s.rotation.z = j * 2.4;
      pieces.push(s);
    }
    if (["hit", "break", "ko", "counter"].includes(e.kind)) shake = 0.083;
    sparks.push({
      blast,
      flash,
      pulse,
      pieces,
      start: performance.now(),
      size:
        e.kind === "dust"
          ? 0.38
          : e.kind === "wave" || e.kind === "power"
            ? 1.84
            : 1,
    });
  }
  function draw(g, ids, n, t, sound) {
    stage(g ? g.map : n);
    if (!g) seen = 0;
    if (g)
      for (let e of g.fx)
        if (e.key > seen) {
          seen = e.key;
          burst(e, g);
          sound(e.kind);
        }
    for (let i = sparks.length - 1; i >= 0; i--) {
      let s = sparks[i],
        u = (performance.now() - s.start) / 396;
      if (u >= 1) {
        scene.remove(s.blast);
        s.pulse.material.dispose();
        s.flash.material.dispose();
        s.pieces.forEach((o) => o.geometry.dispose());
        sparks.splice(i, 1);
        continue;
      }
      s.pulse.scale.setScalar((0.3 + u * 1.9) * s.size);
      s.pulse.material.opacity = 1 - u;
      s.flash.material.opacity = 1 - u;
      s.flash.scale.setScalar(s.size * (4 - 4 * u));
      s.pieces.forEach((o) => {
        let a = o.rotation.z,
          r = (0.16 + u * 2.09) * s.size;
        o.position.set(cos(a) * r, sin(a) * r - u * u * 0.5, 0);
        o.scale.set(0.42, 0.069, 0.083).multiplyScalar(1 - u);
      });
    }
    const ratio = camera.aspect,
      vertical = ratio <= 0.8;
    const pair = g ? g.p.map((p) => p.id) : ids;
    for (let a of [...cast, ...twins.filter(Boolean)]) a.root.visible = false;
    for (let i = 0; i < 2; i++) {
      let id = pair[i],
        model = i && id === pair[0] ? (twins[id] ??= animal(id)) : cast[id];
      if (!model.root.parent) {
        scene.add(model.root);
        model.root.traverse((o) => {
          if (o.isMesh && o.geometry.index) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
      }
      let p = g
        ? g.p[i]
        : {
            x: (i ? 1 : -1) * (vertical ? 0.96 : 1.067),
            y: 0,
            dir: i ? -1 : 1,
            act: "idle",
          };
      model.root.visible = true;
      model.pose(p, t, !g);
      if (!g) model.root.position.z = i ? -0.16 : 0.22;
      if (p.act === "ko") {
        let u = Math.min(1, (138 - g.wait) / 44);
        model.root.position.y = sin(u * pi) * 0.88;
        model.root.rotation.z = p.dir * (1 - u) * 0.68;
      } else model.root.rotation.z = 0;
      const { shadow, shield, field, arc, energy } = deco[i],
        c = pets[id][3];
      shadow.position.set(p.x, 0.023, model.root.position.z);
      shadow.material.opacity = 0.68 - 0.18 * p.y;
      shield.visible =
        p.act === "guard" ||
        (p.act === "two" && id === 1) ||
        (p.act === "super" && id === 1);
      shield.position.set(p.x, p.y + 1.19, 0);
      field.material.color.set(c);
      arc.material.color.set(c);
      energy.visible = ["super", "one", "two"].includes(p.act);
      energy.material.color.set(c);
      energy.position.set(p.x + p.dir * 0.78, p.y + 1.22, 0.6);
      energy.scale.setScalar((p.act === "super" ? 4 : 2) + sin(t * 30) * 0.46);
      const { ball, halo } = balls[i],
        s = g?.shots[i];
      ball.visible = !!s;
      if (s) {
        ball.position.set(s.x, s.y, 0);
        ball.rotation.y = t * 6;
        halo.material.color.set(pets[pair[s.i]][3]);
      }
    }
    const star = g?.p.find(
      (a) =>
        a.act === "super" ||
        a.act === "two" ||
        (a.act === "hit" && a.chain === 3),
    );
    trail.visible = !!star && g.phase === "fight";
    if (trail.visible) {
      let f = 1 - star.left / star.len,
        ul = star.act === "super";
      const dir = star.dir,
        id = star.id;
      trail.position.set(star.x + dir * 0.59, star.y + 1.18, 0.45);
      trail.scale.set(dir, 1, 1);
      fan.forEach((o, j) => {
        const q = (j + 1) / 12,
          burst = ul ? Math.min(1, Math.max(0, (f - 0.42) * 6)) : 0;
        o.visible = ul || j < 5;
        o.material.color.set(j % 3 === 0 ? 0xffedbe : pets[id][3]);
        o.material.opacity = sin(f * pi) * (0.95 - q * 0.54);
        o.rotation.set(
          (id % 3) * 0.27 + q * 0.4,
          0.22 * sin(j + t * 5),
          f * 7.5 - 3.6 + j * 0.165,
        );
        o.position.set(
          (id === 2 ? 0.43 : 1) * burst * q * 4,
          -0.26 * cos(q * 6 + f * 9),
          0.29 * sin(j),
        );
        o.scale.setScalar((0.91 + q * 0.42) * sin(f * pi) * (ul ? 1.54 : 1.05));
        if (id === 5 || id === 2) o.rotation.x = 1.16;
        if (id === 3 || id === 4) o.rotation.y = sin(j) * 0.94;
      });
    }
    for (let i = 0; i < flecks.count; i++) {
      tmp.position.set(
        ((i * 3.713 + t * 0.45) % 19) - 9.5 + sin(i + t) * 0.47,
        7 - ((i * 3.617 + t * (0.56 + (i % 7) * 0.059)) % 7),
        ((i * 7.7) % 11) - 8,
      );
      tmp.scale.set(1.24, 0.47, 0.29);
      tmp.rotation.set(t + i, t * 0.83, i + t * 0.3);
      tmp.updateMatrix();
      flecks.setMatrixAt(i, tmp.matrix);
    }
    flecks.instanceMatrix.needsUpdate = true;
    let x = 0,
      y = 1.36,
      height = 4.34;
    if (g) {
      const [a, b] = g.p,
        ult = g.p.find((p) => p.act === "super" && p.left > 38);
      let span = Math.abs(a.x - b.x);
      height = Math.max(
        5.25,
        (span + 5.14) / ratio,
        5.07 + Math.max(a.y, b.y) * 0.82,
      );
      x = (a.x + b.x) * 0.5;
      y = height * 0.275 + 0.29;
      if (ult || g.phase === "end") {
        x = (ult || g.p[g.winner]).x;
        height = 3.9;
        y = 1.46;
      }
    } else if (vertical) {
      height = Math.max(7.8, 4.4 / ratio);
      y = 1.49 - height * 0.022;
    } else {
      height = Math.max(4.34, 6.48 / ratio);
      x = -height * ratio * 0.171;
      y = 1.36;
    }
    if (g?.phase === "round" && g.wait > 90) {
      const u = (138 - g.wait) / 48;
      x += (g.p[1 - g.winner].x - x) * sin(pi * u) * 0.66;
      height -= sin(pi * u) * 1.19;
    }
    if (!g) {
      focus = x;
      zoom = height;
    } else {
      focus += (x - focus) * 0.22;
      zoom += (height - zoom) * 0.192;
    }
    height = zoom;
    shake *= 0.84;
    const j = shake * sin(t * 124);
    camera.position.set(focus + j, y + height * 0.194 + j, height * 1.565);
    camera.lookAt(focus, y, 0);
    target.setSize(Math.round(460 * ratio), 460);
    blur.uniforms.stepSize.value.set(
      (g ? 1.54 : 2.36) / target.width,
      (g ? 1.54 : 2.36) / target.height,
    );
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(back, camera);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(backdrop, bgCamera);
    renderer.render(scene, camera);
  }
  return { portraits, draw };
}
