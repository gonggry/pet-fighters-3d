import * as T from "three";
const { cos, sin, PI, abs, exp, pow } = Math;
const V = T.Vector3,
  C = T.Color;
const mix = (a, b, w) => a + (b - a) * w,
  clamp = (n) => Math.min(1, Math.max(0, n));
const velvet = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.91,
});
// Grazing light catches the edges of each fibre. The fine nap stays object-locked.
velvet.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec3 furPos;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nfurPos=position;",
    );
  s.fragmentShader =
    "varying vec3 furPos;\n" +
    s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 float rim=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),2.6);
 vec3 p3=fract(floor(furPos*vec3(210.,147.,220.))*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 float grain=fract((p3.x+p3.y)*p3.z);
 outgoingLight*=.91+grain*.16;
 outgoingLight+=rim*(diffuseColor.rgb+.13)*vec3(1.12,.93,.76);
 #include <opaque_fragment>
 `,
    );
};
export function cloth(parent, fn, nu = 72, nv = 32, material = velvet) {
  const pts = [],
    rgb = [],
    uv = [],
    index = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv,
        [x, y, z, c] = fn(2 * PI * u, v);
      pts.push(x, y, z);
      rgb.push(c.r, c.g, c.b);
      uv.push(u, v);
      if (i < nu && j < nv) {
        let a = j * (nu + 1) + i;
        index.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
      }
    }
  const geo = new T.BufferGeometry();
  for (let [name, data, n] of [
    ["position", pts, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, n));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, material);
  parent.add(m);
  return m;
}
let seed = 34273;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fibreMaterial = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
fibreMaterial.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace("normal *= faceDirection;", "");
};
// Sample by triangle area so that the muzzle and curved silhouettes have equal fur density.
function fur(surface, count, len) {
  const g = surface.geometry,
    ix = g.index.array,
    { position: pos, normal: n, color: c } = g.attributes;
  const a = new V(),
    b = new V(),
    d = new V(),
    v = new V(),
    nm = new V(),
    side = new V(),
    tip = new V(),
    tint = new C();
  const area = [];
  let total = 0;
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(pos, ix[i]);
    b.fromBufferAttribute(pos, ix[i + 1]);
    d.fromBufferAttribute(pos, ix[i + 2]);
    total += b.sub(a).cross(d.sub(a)).length();
    area.push(total);
  }
  const xyz = new Float32Array(count * 9),
    norm = new Float32Array(count * 9),
    color = new Float32Array(count * 9);
  for (let i = 0; i < count; i++) {
    let t = rnd() * total,
      lo = 0,
      hi = area.length - 1;
    while (lo < hi) {
      let mid = (lo + hi) >> 1;
      if (area[mid] < t) lo = mid + 1;
      else hi = mid;
    }
    let j = lo * 3,
      r = Math.sqrt(rnd()),
      s = rnd();
    const at = (vec, attr) =>
      vec
        .fromBufferAttribute(attr, ix[j])
        .multiplyScalar(1 - r)
        .addScaledVector(b.fromBufferAttribute(attr, ix[j + 1]), r * (1 - s))
        .addScaledVector(d.fromBufferAttribute(attr, ix[j + 2]), r * s);
    at(v, pos);
    at(nm, n).normalize();
    at(a, c);
    let l = len * (0.48 + 0.74 * rnd()),
      w = 0.00132 + rnd() * 0.00114;
    side
      .set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
      .cross(nm)
      .normalize()
      .multiplyScalar(w);
    tip.copy(v).addScaledVector(nm, l);
    tip.y -= l * (0.24 + rnd() * 0.47);
    tip.x += l * (v.x * 0.51 + rnd() * 0.42 - 0.21);
    tip.z -= l * rnd() * 0.27;
    let k = i * 9;
    v.add(side).toArray(xyz, k);
    v.addScaledVector(side, -2).toArray(xyz, k + 3);
    tip.toArray(xyz, k + 6);
    tint.setRGB(a.x, a.y, a.z).multiplyScalar(0.86 + rnd() * 0.23);
    nm.addScaledVector(side, 42).normalize();
    for (let z = 0; z < 3; z++) {
      nm.toArray(norm, k + 3 * z);
      if (z === 2) tint.multiplyScalar(1.2);
      tint.toArray(color, k + 3 * z);
    }
  }
  const geo = new T.BufferGeometry();
  for (let [key, arr] of [
    ["position", xyz],
    ["color", color],
    ["normal", norm],
  ])
    geo.setAttribute(key, new T.BufferAttribute(arr, 3));
  surface.add(new T.Mesh(geo, fibreMaterial));
}
const power = (x, n) => Math.sign(x) * pow(abs(x), n);
export function plush(
  p,
  col,
  x,
  y,
  z,
  w,
  h,
  d,
  count = 2000,
  length = 0.017,
  round = 0.96,
) {
  const color = new C(col);
  const m = cloth(
    p,
    (a, v) => {
      let b = (v - 0.5) * PI,
        r = power(cos(b), round);
      return [
        w * r * power(sin(a), round),
        h * power(sin(b), round),
        d * r * power(cos(a), round),
        color
          .clone()
          .multiplyScalar(
            (0.76 + v * 0.29) *
              (h > 0.49 ? 1 - clamp((v - 0.43) * 2) * 0.61 : 1),
          ),
      ];
    },
    36,
    22,
  );
  m.position.set(x, y, z);
  if (count) fur(m, count, length);
  return m;
}
export function sculptHead(p, id, body) {
  const base = new C(body),
    snout = new C(id === 1 ? 0xf99932 : 0xef7814),
    cheek = new C(id === 1 ? 0xff7876 : 0xfa7940);
  const capy = id < 2;
  const face = cloth(
    p,
    (a, v) => {
      const phi = (v - 0.5) * PI,
        h = power(sin(phi), 0.91),
        r = power(cos(phi), 0.91);
      let x = 0.789 * power(sin(a), 0.948) * r * (1 - h * 0.122),
        y = 0.695 * h,
        z = 0.695 * power(cos(a), 0.948) * r;
      const front = clamp(z * 3),
        dx = abs(x),
        eye =
          exp(-(((dx - 0.418) / 0.135) ** 2 + ((y - 0.094) / 0.146) ** 2)) *
          front;
      const muzzle =
        exp(-((x / 0.518) ** 4 + ((y + 0.217) / 0.328) ** 4) * 0.84) * front;
      let blush =
        exp(-(((dx - 0.542) / 0.165) ** 2 + ((y + 0.084) / 0.096) ** 2)) *
        front;
      let c = base.clone();
      z += 0.036 * blush - 0.026 * eye;
      if (capy) {
        z +=
          0.283 * muzzle +
          0.049 * front * exp(-((x / 0.39) ** 2 + ((y + 0.23) / 0.26) ** 2));
        c.lerp(snout, clamp((muzzle - 0.21) * 1.55));
        for (let s of [-1, 1]) {
          let f =
            exp(
              -(((x - 0.136 * s) / 0.043) ** 2 + ((y + 0.131) / 0.031) ** 2),
            ) * front;
          z -= 0.031 * f;
          c.lerp(new C(0x83412a), f);
        }
      } else if (id === 3 || id === 4) {
        let f =
          exp(-(((dx - 0.207) / 0.3) ** 2 + ((y + 0.21) / 0.19) ** 2)) * front;
        z += f * 0.116;
        c.lerp(new C(0xfff4d8), clamp(f * 2.1));
        if (id === 4 && y > 0.23 && dx < 0.37)
          c.lerp(
            new C(0xb95212),
            exp(-((sin(14 * x) / 0.59) ** 2 + ((y - 0.58) / 0.25) ** 2)) *
              front,
          );
      } else if (id === 2) {
        c.lerp(
          new C(0x271b2b),
          clamp(
            2.1 -
              ((dx - 0.352) / 0.224) ** 2 -
              ((y - 0.041 + (dx - 0.352) * 0.52) / 0.274) ** 2,
          ) * front,
        );
        z +=
          0.082 * front * exp(-((dx / 0.28) ** 2 + ((y + 0.086) / 0.23) ** 2));
      } else {
        let mask = exp(
          -(((dx - 0.264) / 0.438) ** 2 + ((y + 0.05) / 0.49) ** 2),
        );
        c.lerp(new C(0xfff8dc), clamp(mask * 3.7 - 1.1) * front);
      }
      c.lerp(cheek, blush * (id === 2 ? 0.17 : 0.57)).multiplyScalar(
        (1 - 0.25 * eye) * (0.605 + 0.43 * clamp(v * 1.36)),
      );
      if (id === 1) c.multiplyScalar(1 - 0.19 * clamp((y - 0.32) * 4));
      return [x, y, z, c];
    },
    120,
    76,
  );
  fur(face, innerWidth < 900 ? 20700 : 36500, capy ? 0.016 : 0.023);
}
export function dress(p) {
  const seam = new C(0xffefd9);
  const fabric = (a, v) => {
    const flute = cos(a * 12) * (0.034 + 0.014 * cos(3 * a)) * (1 - v) ** 2;
    const r = 0.671 - 0.185 * v + 0.048 * sin(v * PI) + flute;
    let y = -0.468 + 0.915 * v + 0.022 * sin(a * 6) * (1 - v) ** 4;
    const hem = v < 0.072 || (v > 0.098 && v < 0.121);
    const c = hem ? seam.clone() : new C(0xf581a7);
    c.multiplyScalar(
      (0.85 + 0.12 * cos(a * 12) * (1 - v)) * (1 - 0.44 * v ** 4),
    );
    return [sin(a) * r, y, cos(a) * r * 0.895, c];
  };
  cloth(p, fabric, 120, 44);
}
export function bonnet(head) {
  const ivory = new C(0xfff6ef);
  cloth(
    head,
    (a, v) => {
      let b = v * 2.04,
        r = sin(b);
      return [
        0.811 * r * sin(a),
        0.125 - 0.695 * r * cos(a),
        -0.763 * cos(b) - 0.08,
        ivory.clone().multiplyScalar(0.79 + 0.21 * v),
      ];
    },
    84,
    52,
  );
  cloth(
    head,
    (a, v) => {
      const q = v * PI,
        fold = cos(16 * a),
        r = 0.105 * cos(q);
      let x = sin(a) * (0.749 + r + 0.018 * fold);
      let y = 0.122 - cos(a) * (0.621 + r + 0.021 * fold);
      let z = 0.319 + 0.112 * sin(q) + 0.058 * fold;
      return [x, y, z, ivory.clone().multiplyScalar(0.886 + 0.11 * fold)];
    },
    224,
    26,
  );
}
