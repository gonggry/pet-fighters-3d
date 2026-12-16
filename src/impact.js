import * as T from "three";
import { clamp } from "./sculpt.js";

// A tapered translucent strip in stage space. It follows the glove/boot even
// when the fighter is in the air. Points reset at a change of facing or strike.
export function trail(scene) {
  const N = 8,
    p = new Float32Array(N * 6),
    rgb = new Float32Array(N * 8),
    idx = [];
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage),
  );
  geo.setAttribute(
    "color",
    new T.BufferAttribute(rgb, 4).setUsage(T.DynamicDrawUsage),
  );
  for (let i = 1; i < N; i++) {
    const a = i * 2;
    idx.push(a - 2, a - 1, a, a - 1, a + 1, a);
  }
  geo.setIndex(idx);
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
  scene.add(strip);
  const history = [],
    point = new T.Vector3(),
    col = new T.Color();
  let prior = "",
    last = -1;
  return (actor, f, tick, c, menu) => {
    const kick = f.act === "hit" && f.chain === 3,
      phase = f.len - f.left;
    const live =
      !menu &&
      ((f.act === "hit" &&
        phase >= (kick ? 5 : 2) &&
        phase < (kick ? 15 : 12)) ||
        (f.act === "two" && phase > 6 && phase < 29) ||
        (f.act === "super" && phase > 25));
    const key = [f.id, f.act, f.chain, f.dir].join(".");
    if (!live || key !== prior || tick < last) {
      strip.visible = false;
      history.length = 0;
    }
    prior = key;
    if (!live || tick === last) return;
    last = tick;
    const limbs = actor.limbs;
    const limb = kick
      ? limbs[1].shoe
      : f.act === "hit"
        ? limbs[f.chain === 2 ? 1 : 0].hand
        : limbs[limbs[0].hand.position.x > limbs[1].hand.position.x ? 0 : 1]
            .hand;
    point.copy(limb.position);
    point.x = f.x + point.x * f.dir;
    point.y += f.y;
    if (!history.length || point.distanceToSquared(history[0].v) > 0.0006)
      history.unshift({ v: point.clone(), tick });
    while (
      history.length &&
      (history.length > N || tick - history.at(-1).tick > 6)
    )
      history.pop();
    strip.visible = history.length > 1;
    if (!strip.visible) return;
    col.set(c).lerp(new T.Color(0xffffff), 0.22);
    for (let i = 0; i < N; i++) {
      const a = history[Math.min(i, history.length - 1)],
        u = 1 - i / (history.length - 1),
        width = (kick ? 0.185 : 0.114) * Math.max(0, u);
      for (let j = 0; j < 2; j++) {
        const k = i * 2 + j;
        p.set([a.v.x, a.v.y + (j ? width : -width), 0.593], 3 * k);
        rgb.set(
          [
            j ? 1 : col.r,
            j ? 0.97 : col.g,
            j ? 0.8 : col.b,
            Math.max(0, u) * (j ? 0.82 : 0.09) * clamp(1 - (tick - a.tick) / 7),
          ],
          4 * k,
        );
      }
    }
    geo.attributes.position.needsUpdate =
      geo.attributes.color.needsUpdate = true;
  };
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
