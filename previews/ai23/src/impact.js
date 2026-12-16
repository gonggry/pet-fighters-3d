import * as T from "three";
import { clamp, ease } from "./sculpt.js";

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
  const joint = new T.Vector3(),
    col = new T.Color(),
    white = new T.Color(0xffffff);
  let last = -1,
    id = -1,
    dir = 0,
    clock = 0;
  return (actor, f, dt, menu, reset = false, reduced = false) => {
    if (reset || menu || reduced || id !== f.id || dir !== f.dir) {
      paths.forEach((path) => (path.length = 0));
      strip.visible = false;
    }
    id = f.id;
    dir = f.dir;
    if (menu || reduced || dt === 0) return;
    clock += dt;
    const phase = f.len - f.left,
      kick = f.act === "hit" && f.chain === 3;
    // Stop sampling at full extension. The recovery moves the glove back
    // along the same line and would fold a bright double ribbon over itself.
    const hand = f.act === "hit" && !kick && phase >= 2 && phase <= 6;
    const special =
      (f.act === "two" || f.act === "one" || f.act === "super") &&
      phase >= (f.act === "super" ? 24 : 4);
    const life = 0.108;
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
      const live = foot
        ? kick && phase >= 4 && phase <= 9
        : (hand && index === (f.chain === 2 ? 1 : 0)) ||
          (special && limb.position.x > 0.4);
      while (path.length && clock - path[0].time >= life) path.shift();
      if (live) {
        // Include parent turns, boss scaling and the glove's actual lane.
        // Keep the stroke behind the glove front, not painted over its logo.
        if (limb.parent) limb.getWorldPosition(joint);
        else joint.set(f.x + f.dir * limb.position.x, f.y + limb.position.y, actor.root.position.z);
        const { x, y, z } = joint, prev = path.at(-1);
        const dist = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
        if (!prev || dist > 0.035) {
          if (prev && (clock - prev.time > 0.072 || dist > 1.38)) path.length = 0;
          if (path.length >= capacity) path.shift();
          path.push({ x, y, z: z + 0.14, time: clock });
        }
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
          const z = a.z;
          positions.setXYZ(n, a.x - wx, a.y - wy, z);
          positions.setXYZ(n + 1, a.x, a.y, z);
          positions.setXYZ(n + 2, a.x + wx, a.y + wy, z);
          colors.setXYZW(n, col.r, col.g, col.b, 0);
          colors.setXYZW(
            n + 1,
            1,
            0.91,
            0.65,
            u * fade * alpha * 0.83,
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
// Presentation profiles are chosen only after a simulation event is confirmed.
// Keep guard / perfect guard / break legible even without color, particles or motion.
const punch = {
  shape: 0, color: 0xffa629, scale: 0.51, life: 0.198, tilt: -0.07,
  rays: 4, flash: 0.115, recoil: 0.66, push: 0.014,
};
const cross = { ...punch, scale: 0.56, tilt: 0.13, push: 0.018 };
const tap = {
  ...punch, scale: 0.42, life: 0.145, rays: 2, flash: 0.055,
  recoil: 0.43, push: 0.006,
};
const heavy = {
  ...punch, color: 0xff7930, scale: 0.81, life: 0.283, tilt: 0.09,
  rays: 6, flash: 0.19, recoil: 1, push: 0.036,
};
const kick = { ...heavy, shape: 1, color: 0xff8d1e, scale: 0.71, tilt: 0.41 };
const guard = {
  shape: 2, color: 0x49d6ff, scale: 0.64, life: 0.206, tilt: 0,
  rays: 3, flash: 0, recoil: 0, push: 0,
};
const perfect = {
  ...guard, shape: 3, color: 0x38ffca, scale: 0.78, life: 0.277, rays: 4,
};
const fracture = {
  ...heavy, shape: 4, color: 0xff6441, scale: 0.78, life: 0.325, tilt: 0, push: 0.038,
};
const counter = { ...heavy, shape: 5, color: 0xc684ff, tilt: 0 };
export function contactCue(e, source) {
  if (e.kind === "block") return e.n === 0 ? perfect : guard;
  if (e.kind === "break") return fracture;
  if (e.kind === "counter") return counter;
  if (e.kind !== "hit") return null;
  if (e.n <= 4) return tap;
  // A projectile can still land during wind-up; a big number alone isn't a kick.
  if (e.t >= 0 && source.act === "hit") {
    const phase = source.len - source.left;
    if (source.chain === 3 && phase === 9) return kick;
    if (source.chain === 2 && phase === 6 && e.n < 10) return cross;
  }
  return e.n >= 10 ? heavy : punch;
}

// Normal blending keeps the lower edge readable over the sunlit floor.
// Fresnel and two fixed, broken highlights leave the face and gear clear.
export function shieldMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { power: { value: 0 } },
    vertexShader: `
      varying vec3 normalView;
      void main() {
        normalView=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float power;
      varying vec3 normalView;
      void main() {
        vec3 n=normalize(normalView);
        float z=abs(n.z);
        float rim=1.-smoothstep(.112,.281,z);
        float shine=smoothstep(.68,.892,abs(dot(n.xy,vec2(-.65,.76))));
        float arc=shine*(1.-smoothstep(.008,.045,abs(z-.358)));
        vec3 glass=mix(vec3(.005,.221,.644),vec3(.023,.832,1.),.5+.5*n.y);
        vec3 color=mix(glass,vec3(.86,.984,1.),.86*arc+.69*shine*rim);
        float alpha=.022+.36*(1.-z)*(1.-z)+.58*rim+.52*arc;
        gl_FragColor=vec4(color,power*min(.90,alpha));
        #include <colorspace_fragment>
      }`,
  });
}

export function burst(scene) {
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      shade: { value: new T.Color() },
      shape: { value: 0 },
      opacity: { value: 0 },
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `
      varying vec2 v;
      uniform vec3 shade;
      uniform float shape, opacity;
      float lozenge(vec2 p, vec2 size) {
        return (dot(abs(p),1./size)-1.)*min(size.x,size.y);
      }
      float distanceToStroke(vec2 p, vec2 a, vec2 b) {
        vec2 ab=b-a;
        return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
      }
      float returnTip(vec2 p,float offset) {
        vec2 point=vec2(offset,0.);
        vec2 heel=vec2(offset+.37,.36);
        vec2 crease=vec2(offset+.28,0.);
        // A pair of folded arrow tips points back at the incoming attack.
        // The middle stays open; unlike the ordinary blue shield, this glyph
        // also reads without green hue or peripheral particles.
        p.y=abs(p.y);
        return min(distanceToStroke(p,point,heel),distanceToStroke(p,heel,crease))-.060;
      }
      float hexagon(vec2 p) {
        p=abs(p);
        return max(p.x, dot(p,vec2(.5,.8660254)))-.532;
      }
      void main() {
        vec2 p=v;
        vec2 diag=vec2(p.x+p.y,p.x-p.y)*.7071068;
        float d, highlight=.081;
        if (shape<.5) {
          // Flat, four-pointed pop with two shorter tapered glints.
          d=min(lozenge(p,vec2(.89,.226)),lozenge(p,vec2(.186,.66)));
          d=min(d,lozenge(diag,vec2(.525,.132)));
          d=min(d,lozenge(diag.yx,vec2(.473,.109)));
        } else if (shape<1.5) {
          // Swept double slash aligned with the upward arc of the shoe.
          p.y+=.174*p.x*p.x;
          d=lozenge(p,vec2(.919,.23));
          d=min(d,lozenge(p-vec2(-.155,.257),vec2(.627,.065)));
          d=min(d,lozenge(p+vec2(.194,.282),vec2(.516,.05)));
          d=min(d,lozenge(diag.yx,vec2(.483,.144)));
        } else if (shape<4.5) {
          // Hollow shield, a nested star for a timed block, or separated shards.
          float split=p.x+.46*p.y-.178*clamp(p.y*6.,-1.,1.);
          if (shape>3.5) p-=sign(split)*vec2(.137,.101);
          d=abs(hexagon(p))-.066;
          if (shape>3.5) {
            d=min(d,max(abs(split)-.19,hexagon(p)));
            d=max(d,.082-abs(split));
          } else if (shape>2.5) {
            d=min(returnTip(p,-.69),returnTip(p,-.20));
          }
          highlight=shape>2.5 && shape<3.5 ? .031 : .036;
        } else {
          d=min(lozenge(diag,vec2(.79,.123)),lozenge(diag.yx,vec2(.79,.123)));
          d=min(d,abs(lozenge(p,vec2(.635)))-.04);
          highlight=.057;
        }
        float aa=clamp(fwidth(d)*.67,.005,.066);
        float ink=smoothstep(-aa,aa,d);
        float core=1.-smoothstep(-highlight-aa,-highlight+aa,d);
        vec3 paint=mix(shade,vec3(1.,.975,.817),core);
        vec3 border=mix(vec3(.021,.012,.046),shade,.095);
        gl_FragColor=vec4(mix(paint,border,ink),opacity*(1.-smoothstep(.029-aa,.029+aa,d)));
        #include <colorspace_fragment>
      }`,
  });
  const obj = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  obj.visible = false;
  scene.add(obj);
  obj.renderOrder = 4;
  return obj;
}

// Reuse the existing nine effect slots. The current hit cannot leave another
// shield or flash on the same target when a rapid multi-hit arrives.
export function beginContact(f, cue, e, slot, age, reduced) {
  f.target = e.t >= 0 ? e.t : e.i;
  f.life = cue.life;
  f.age = age;
  f.m.color.set(cue.color);
  const { shade, shape } = f.star.material.uniforms;
  shade.value.set(cue.color);
  shape.value = cue.shape;
  f.star.rotation.z = f.direction * cue.tilt;
  if (slot && cue.recoil > 0) {
    if (!reduced)
      slot.flash = Math.max(slot.flash, cue.flash * Math.exp(-age * 25));
    slot.recoil = Math.max(slot.recoil, cue.recoil * Math.exp(-age * 18) * (reduced ? 0.36 : 1));
  }
  // Don't start a second, out-of-time camera cue on late network snapshots.
  return reduced || age > 0.05 ? 0 : f.direction * cue.push;
}

export function drawContact(f, u, dummy, reduced, many) {
  const { cue, star, ring, flash, rays, direction } = f;
  const size = cue.scale * (many ? 0.88 : 1);
  const opacity = reduced ? 0.76 : 0.94;
  const pop = clamp(u / 0.27);
  const scale = size * (reduced ? 0.74 : 0.67 + 0.33 * (1 - (1 - pop) ** 3));
  // Undo the camera's vertical projection of the offset from the contact plane.
  const y = f.y + (many ? 4.65 : 3.87) / 17 * 1.04;
  const timed = cue === perfect;
  // Leave the defender's eyes free and keep the accent outside the body.
  star.position.set(f.x - (timed ? .10 * direction : 0), y - (timed ? .06 : 0), f.z + 1.04);
  star.scale.set(direction * scale, timed ? scale * .91 : scale, 1);
  star.material.uniforms.opacity.value = opacity * (1 - ease((u - 0.20) / 0.56));
  star.visible = star.material.uniforms.opacity.value > 0.005;
  ring.visible = flash.visible = false;
  rays.visible = !reduced && u < 0.97;
  if (!rays.visible) return;
  // A small fan travels forward on attack, back on guard; no per-frame RNG.
  const bounce = cue === guard || cue === perfect;
  const sign = bounce ? -direction : direction;
  const travel = 1 - (1 - u) ** 3;
  f.m.opacity = (1 - ease((u - 0.24) / 0.73)) * 0.89;
  rays.count = many ? Math.min(cue.rays, 3) : cue.rays;
  for (let j = 0; j < rays.count; j++) {
    const spread = (j / (rays.count - 1) - 0.5) * 2.78;
    const a = spread + (bounce ? 0 : cue.tilt);
    const radius = size * (0.38 + (0.62 + 0.097 * (j % 3)) * travel);
    dummy.position.set(
      f.x + sign * radius * Math.cos(a),
      y + radius * Math.sin(a) - 0.14 * u * u,
      f.z + 1.015,
    );
    dummy.rotation.set(0, 0, sign * a);
    dummy.scale.set(size * (0.18 - 0.11 * u), size * 0.041, 0.017);
    dummy.updateMatrix();
    rays.setMatrixAt(j, dummy.matrix);
  }
  rays.instanceMatrix.needsUpdate = true;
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
