import * as T from "three";
import { clamp } from "./sculpt.js";

// Three independent tapered ribbons, packed into one dynamic mesh per fighter.
// Sample distance and lifetime in stage space and seconds, not in display frames.
export function trail(scene) {
  const capacity = 16,
    geo = new T.BufferGeometry();
  const triangles = [];
  for (let i = 0; i < 3 * (capacity - 1); i++) {
    const a = 6 * i;
    triangles.push(
      a,
      a + 3,
      a + 1,
      a + 3,
      a + 4,
      a + 1,
      a + 1,
      a + 4,
      a + 2,
      a + 4,
      a + 5,
      a + 2,
    );
  }
  // Each strip segment owns two edges, allowing independent trails in one draw.
  const vertices = 6 * (capacity - 1) * 3;
  const positions = new T.BufferAttribute(
    new Float32Array(vertices * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(
    new Float32Array(vertices * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", positions);
  geo.setAttribute("color", colors);
  geo.setIndex(triangles);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const strip = new T.Mesh(geo, mat);
  strip.frustumCulled = false;
  strip.visible = false;
  strip.renderOrder = 2;
  scene.add(strip);
  const paths = Array.from({ length: 3 }, () => []);
  const col = new T.Color(),
    white = new T.Color(0xffffff);
  let last = -1,
    id = -1,
    dir = 0,
    clock = 0;
  return (actor, f, dt, menu, reset = false, reduced = false) => {
    if (reset || menu || id !== f.id || dir !== f.dir) {
      paths.forEach((path) => (path.length = 0));
      strip.visible = false;
    }
    id = f.id;
    dir = f.dir;
    if (menu || dt === 0) return;
    clock += dt;
    const phase = f.len - f.left,
      kick = f.act === "hit" && f.chain === 3;
    const hand = f.act === "hit" && !kick && phase >= 2 && phase <= 9;
    const special =
      (f.act === "two" || f.act === "one" || f.act === "super") &&
      phase >= (f.act === "super" ? 24 : 4);
    const life = reduced ? 0.065 : 0.114;
    const tint = actor.tint;
    if (last !== tint) {
      col.set(tint).lerp(white, 0.22);
      last = tint;
    }
    let n = 0;
    for (let index = 0; index < 3; index++) {
      const foot = index === 2,
        path = paths[index];
      const limb = foot ? actor.limbs[1].shoe : actor.limbs[index].hand;
      const x = f.x + limb.position.x * f.dir,
        y = f.y + limb.position.y;
      const live = foot
        ? kick && phase >= 4 && phase <= 13
        : (hand && index === (f.chain === 2 ? 1 : 0)) ||
          (special && limb.position.x > 0.4);
      while (path.length && clock - path[0].time >= life) path.shift();
      const prev = path.at(-1);
      if (live && (!prev || Math.hypot(x - prev.x, y - prev.y) > 0.035)) {
        if (
          prev &&
          (clock - prev.time > 0.064 ||
            Math.hypot(x - prev.x, y - prev.y) > 1.38)
        )
          path.length = 0;
        if (path.length >= capacity) path.shift();
        path.push({ x, y, time: clock });
      }
      if (path.length < 2) continue;
      const alpha = clamp(1 - (clock - path.at(-1).time) / life);
      for (let i = 1; i < path.length; i++) {
        for (let j = i - 1; j <= i; j++) {
          const a = path[j],
            b = path[Math.max(j - 1, 0)],
            c = path[Math.min(j + 1, path.length - 1)];
          const dx = c.x - b.x,
            dy = c.y - b.y;
          const u = j / (path.length - 1),
            fade = clamp(1 - (clock - a.time) / life);
          const width =
            ((foot ? 0.124 : 0.087) * (0.17 + 0.83 * u) * fade) /
            Math.max(0.001, Math.hypot(dx, dy));
          const wx = -dy * width,
            wy = dx * width;
          const z = actor.root.position.z + 0.61;
          positions.setXYZ(n, a.x - wx, a.y - wy, z);
          positions.setXYZ(n + 1, a.x, a.y, z);
          positions.setXYZ(n + 2, a.x + wx, a.y + wy, z);
          colors.setXYZW(n, col.r, col.g, col.b, 0);
          colors.setXYZW(
            n + 1,
            1,
            0.91,
            0.65,
            u * fade * alpha * (reduced ? 0.42 : 0.89),
          );
          colors.setXYZW(n + 2, col.r, col.g, col.b, 0.19 * u * fade * alpha);
          n += 3;
        }
      }
    }
    strip.visible = n > 0;
    if (n) {
      geo.setDrawRange(0, 2 * n);
      positions.needsUpdate = colors.needsUpdate = true;
    }
  };
}
// The tapered outer edge carries the light, the inner edge fades into the glove.
export function sweep() {
  const positions = [],
    colors = [],
    indices = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30,
      t = u * 2 - 1,
      width = Math.sin(Math.PI * u) ** 1.3;
    for (const k of [0, 0.82, 1]) {
      positions.push(
        1 - 0.61 * t * t - (1 - k) * width * 0.225,
        t * 0.8,
        0.14 * t,
      );
      const alpha = k === 0 ? 0 : k === 1 ? 0.2 : 1;
      colors.push(1, 1, 1, alpha * width);
    }
    if (i)
      for (let a = i * 3 - 3; a < i * 3 - 1; a++)
        indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  return geo;
}
export function burst(scene) {
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      shade: { value: new T.Color() },
      age: { value: 0 },
      phase: { value: 0 },
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform vec3 shade;uniform float age,phase;
   void main(){
     vec2 q=v;q.x*=.91;
     float r=length(q);float a=atan(q.y,q.x)+phase;
     float star=pow(.5+.5*cos(a*9.+sin(5.*a)*1.3),6.)*.32+pow(.5+.5*cos(5.*a+.3),14.)*.36;
     float z=r/(.244+star);
     float edge=1.-smoothstep(.91,1.,z);
     float inner=1.-smoothstep(.54,.71,z);
     float core=1.-smoothstep(.25,.51,z);
     float fade=(1.-smoothstep(.27,.71,age)) * smoothstep(age*1.32-.19,age*1.32+.04,r+.17);
     gl_FragColor=vec4(mix(mix(.85*shade,shade+vec3(.18,.16,.07),inner),vec3(1.,.98,.83),core),fade*edge);
     #include <colorspace_fragment>
   }`,
  });
  const obj = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  obj.visible = false;
  scene.add(obj);
  obj.renderOrder = 4;
  return obj;
}
export function feedback(root) {
  // Only the active character receives the short hit-flash. Keep the original
  // uniforms per material so the two copies in a mirror match are independent.
  const flash = { value: 0 },
    materials = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.material.vertexColors) return;
    const m = o.material;
    if (!materials.has(m)) {
      const local = m.clone();
      local.onBeforeCompile = (s) => {
        m.onBeforeCompile(s);
        s.uniforms.uContact = flash;
        s.fragmentShader =
          "uniform float uContact;\n" +
          s.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
        outgoingLight=mix(outgoingLight,vec3(1.,.74,.42),uContact);
        #include <opaque_fragment>`,
          );
      };
      materials.set(m, local);
    }
    o.material = materials.get(m);
  });
  return flash;
}
