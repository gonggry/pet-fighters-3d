// Smooth parametric shapes, weighted articulated limbs and hand-painted materials.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export const { sin, cos, PI: pi, sqrt, abs, pow, max, min } = Math;
export const clamp = (x) => min(1, max(0, x)),
  ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  mix = (a, b, t) => a + (b - a) * t;
export const V = (...a) => new T.Vector3(...a),
  color = (c) => new T.Color(c);
export function group(p, x = 0, y = 0, z = 0) {
  const n = new T.Group();
  n.position.set(x, y, z);
  p?.add(n);
  return n;
}
export const mat = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.89,
});
mat.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec3 vLocal;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvLocal = position;",
    );
  s.fragmentShader =
    "varying vec3 vLocal;\n" +
    s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    float rim = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.0);
    float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5;
    outgoingLight=outgoingLight*.88 + diffuseColor.rgb*vec3(.119,.072,.083);
    outgoingLight+=rim*(.19+lum*.32)*vec3(1.,.80,.66)*(.5+.5*normal.y);
    outgoingLight*=1.+noise*.039;
    #include <opaque_fragment>`,
    );
};
const materials = new Map();
export function finish(c, kind = "coat") {
  const key = kind + c;
  if (materials.has(key)) return materials.get(key);
  let m =
    kind === "light"
      ? new T.MeshBasicMaterial({ color: c })
      : new T.MeshStandardMaterial({
          color: c,
          roughness: kind === "glass" ? 0.23 : kind === "gold" ? 0.33 : 0.63,
          metalness: kind === "gold" ? 0.37 : 0,
        });
  materials.set(key, m);
  return m;
}
export function mesh(parent, geo, m, x = 0, y = 0, z = 0) {
  let o = new T.Mesh(geo, m);
  parent.add(o);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = m === mat;
  return o;
}
export function paint(g, brush) {
  const pos = g.attributes.position,
    v = V(),
    rgb = new Float32Array(pos.count * 3),
    flat = typeof brush !== "function" && color(brush);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    (flat || brush(v.x, v.y, v.z, i)).toArray(rgb, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(rgb, 3));
  return g;
}
export function oval(p, c, x, y, z, w, h, d, rot = 0, n = 16, shape = null) {
  let g = new T.SphereGeometry(1, n, Math.max(7, Math.floor(n * 0.7)));
  if (!c?.isMaterial) paint(g, c);
  if (shape) {
    const pos = g.attributes.position,
      v = V();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      shape(v);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
  }
  g.scale(w, h, d);
  let o = mesh(p, g, c?.isMaterial ? c : mat, x, y, z);
  o.rotation.z = rot;
  return o;
}
export function cord(p, c, points, r, n = 10, sides = 6) {
  const geo = new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((v) => V(...v))),
    n,
    r,
    sides,
  );
  return mesh(p, c.isMaterial ? geo : paint(geo, c), c.isMaterial ? c : mat);
}
export function ring(p, c, x, y, z, r, thick, deep = 1) {
  let g = new T.TorusGeometry(r, thick, 8, 30)
    .rotateX(pi / 2)
    .scale(1, 1, deep);
  return mesh(
    p,
    c.isMaterial ? g : paint(g, c),
    c.isMaterial ? c : mat,
    x,
    y,
    z,
  );
}
// Fuse nonmoving detail on each control into indexed meshes, retaining per-vertex tints.
export function weld(parent) {
  const buckets = new Map();
  for (const o of [...parent.children]) {
    if (!o.isMesh || o.isSkinnedMesh || o.children.length || o.userData.mobile)
      continue;
    o.updateMatrix();
    o.geometry.applyMatrix4(o.matrix);
    const a = buckets.get(o.material) || [];
    a.push(o.geometry);
    buckets.set(o.material, a);
    parent.remove(o);
  }
  for (let [m, parts] of buckets) {
    const g = mergeGeometries(parts);
    mesh(parent, g, m);
    parts.forEach((g) => g.dispose());
  }
}
export function tuft(p, c, x, y, z, w, h, d, rot, bend = 0.25) {
  return oval(p, c, x, y, z, w, h, d, rot, 16, (v) => {
    let a = (v.y + 1) / 2;
    v.x = v.x * (1.32 - 0.92 * a) + bend * a * a;
    v.z *= 1.28 - 0.84 * a;
  });
}
// Rings follow a custom outline. Orientation of the surface is counterclockwise outside.
export function profile(p, rows, brush, n = 28) {
  let vs = [],
    cs = [],
    uv = [],
    idx = [];
  rows.forEach(([y, w, d, cx = 0, cz = 0], j) => {
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * pi * 2,
        x = sin(a),
        z = cos(a),
        i = j * (n + 1) + k;
      vs.push(cx + x * w, y, cz + z * d);
      uv.push(k / n, j / (rows.length - 1));
      (typeof brush === "function" ? brush(x, y, z, j) : color(brush)).toArray(
        cs,
        cs.length,
      );
      if (j && k) idx.push(i - n - 2, i - n - 1, i, i - n - 2, i, i - 1);
    }
  });
  const g = new T.BufferGeometry();
  for (let [k, b, n] of [
    ["position", vs, 3],
    ["color", cs, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(b, n));
  g.setIndex(idx);
  g.computeVertexNormals();
  for (let j = 0; j < rows.length; j++) {
    let a = j * (n + 1),
      b = a + n,
      N = g.attributes.normal;
    const norm = V()
      .fromBufferAttribute(N, a)
      .add(V().fromBufferAttribute(N, b))
      .normalize();
    N.setXYZ(a, ...norm.toArray());
    N.setXYZ(b, ...norm.toArray());
  }
  return mesh(p, g, mat);
}
// Rest pose is two segments parallel to +Y. Split twist and smooth skin weights around the elbow/knee.
export function limb(parent, name, r, coat, tip, trim, length = 0.68, markings) {
  let rows = [
    [0, 0.01],
    [0.025, 0.68],
    [0.08, 0.94],
    [0.16, 1.07],
    [0.27, 1.02],
    [0.36, 0.91],
    [0.425, 0.84],
    [0.48, 0.84],
    [0.52, 0.87],
    [0.57, 0.88],
    [0.63, 0.91],
    [0.69, 0.92],
    [0.7, 0.97],
    [0.78, 1.01],
    [0.81, 1.01],
    [0.88, 0.93],
    [0.96, 0.83],
    [1, 0.15],
  ];
  let proto = profile(
    parent,
    rows.map(([u, w]) => [u * length, w * r, w * r]),
    (x, y, z, j) =>
      color(markings?.(j) ?? (j < 11 ? coat : j === 13 ? trim : tip)).multiplyScalar(
        0.91 + 0.07 * z,
      ),
    14,
  );
  let geo = proto.geometry;
  parent.remove(proto);
  const indices = [],
    weights = [];
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const f = geo.attributes.position.getY(i) / length,
      b = ease((f - 0.34) / 0.32);
    indices.push(0, 1, 0, 0);
    weights.push(1 - b, b, 0, 0);
  }
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const upper = new T.Bone(),
    lower = new T.Bone();
  upper.name = name + ".upper";
  lower.name = name + ".lower";
  upper.add(lower);
  lower.position.y = length / 2;
  const link = new T.SkinnedMesh(geo, mat);
  link.frustumCulled = false;
  link.castShadow = true;
  link.receiveShadow = true;
  link.add(upper);
  parent.add(link);
  link.updateMatrixWorld(true);
  link.bind(new T.Skeleton([upper, lower]));
  lower.matrixAutoUpdate = false;
  const transpose = new T.Matrix4();
  const baseAxis = V(1, 0, 0);
  const up = V(0, 1, 0),
    dir = V(),
    pole = V(),
    elbow = V(),
    tmp = V(),
    q = new T.Quaternion();
  const bindToAxis = new T.Quaternion().setFromUnitVectors(up, baseAxis);
  return (a, b, p, relaxed = false) => {
    const dist = dir.subVectors(b, a).length();
    dir.normalize();
    pole.copy(p).addScaledVector(dir, -p.dot(dir)).normalize();
    const half = Math.max(relaxed ? 0 : length / 2, dist * 0.509),
      off = sqrt(max(0.0001, half ** 2 - dist ** 2 / 4));
    elbow.lerpVectors(a, b, 0.5).addScaledVector(pole, off);
    upper.position.copy(a);
    // A constant forward axis avoids the unstable rotation at the straight-down rest pose.
    upper.quaternion
      .setFromUnitVectors(baseAxis, tmp.subVectors(elbow, a).normalize())
      .multiply(bindToAxis);
    lower.position.y = half;
    // Transport the upper segment's roll across the bend. Independent rest
    // rotations can twist the skin by half a turn when a knee folds.
    q.setFromUnitVectors(
      dir.subVectors(elbow, a).normalize(),
      tmp.subVectors(b, elbow).normalize(),
    ).multiply(upper.quaternion);
    lower.quaternion.copy(upper.quaternion).invert().multiply(q);
    // Rest length can stretch on smear frames. Keep the joint seam closed.
    const ratio = (half * 2) / length;
    upper.scale.set(1, ratio, 1);
    upper.updateMatrix();
    lower.matrix
      .compose(elbow, q, upper.scale)
      .premultiply(transpose.copy(upper.matrix).invert());
    lower.matrixWorldNeedsUpdate = true;
  };
}
