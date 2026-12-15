import { capy } from "./capy.js";
import { plush, sculptHead, bonnet, dress } from "./sculpt.js";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export const pi = Math.PI,
  { sin, cos } = Math;
const sphere = new T.SphereGeometry(1, 36, 24),
  cube = new T.BoxGeometry(),
  mats = new Map();
export const group = (p, x = 0, y = 0, z = 0) => {
  const o = new T.Group();
  p?.add(o);
  o.position.set(x, y, z);
  return o;
};
export function mesh(p, geo, col, x, y, z, w = 1, h = 1, d = 1) {
  if (!col.isMaterial && !mats.has(col))
    mats.set(col, new T.MeshStandardMaterial({ color: col, roughness: 0.73 }));
  const o = new T.Mesh(geo, col.isMaterial ? col : mats.get(col));
  p.add(o);
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  return o;
}
export const egg = (p, c, ...args) => mesh(p, sphere, c, ...args),
  box = (p, c, ...args) => mesh(p, cube, c, ...args);
export function tube(p, c, x, y, z, a, b, h, n = 20) {
  return mesh(p, new T.CylinderGeometry(a, b, h, n), c, x, y, z);
}
function line(p, c, pts, r = 0.018) {
  const path = new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v)));
  return mesh(p, new T.TubeGeometry(path, 23, r, 9, false), c, 0, 0, 0);
}
// Bake static pieces into one draw call per moving bone.
const paint = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.74,
});
export function bake(p) {
  const parts = [];
  for (const o of [...p.children]) {
    if (
      o.children.length ||
      !o.isMesh ||
      o.material.vertexColors ||
      o.material.transparent
    )
      continue;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    o.updateMatrix();
    g.applyMatrix4(o.matrix);
    const n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) o.material.color.toArray(c, i * 3);
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    parts.push(g);
    p.remove(o);
  }
  if (parts.length) {
    let o = new T.Mesh(mergeGeometries(parts), paint);
    p.add(o);
    parts.forEach((g) => g.dispose());
  }
}
const black = 0x281d30,
  white = 0xfff9e8,
  pink = 0xff987e,
  gold = 0xffc021;
function orange(p, y, r) {
  plush(p, 0xff7712, 0, y, 0, r, r * 0.87, r, 1024, 0.009, 0.86);
  tube(p, 0x835327, 0, y + r * 0.9, 0, 0.019, 0.032, 0.115);
  egg(p, 0x67b924, 0.102, y + r, -0.01, 0.145, 0.05, 0.076).rotation.z = 0.4;
}
export function animal(id) {
  const body = [0xffbd38, 0xffc245, 0xfff8e4, 0xf1622d, 0xffab3d, 0x244782][id];
  const trim = [0xe54122, 0xf877a4, 0x159a82, 0x6b2859, 0x2c8195, 0x33cfea][id];
  const limb =
    id === 2
      ? black
      : id === 3
        ? 0x522836
        : id === 4
          ? white
          : id === 5
            ? 0xff9721
            : body;
  const root = group(),
    hip = group(root, 0, 0.32),
    trunk = group(hip, 0, 0.49),
    head = group(trunk, 0, 0.85),
    eyes = group(head),
    arms = [],
    legs = [];
  if (id === 1) dress(trunk);
  if (id > 1) {
    plush(trunk, body, 0, 0.028, 0, 0.624, 0.688, 0.529, 11500, 0.019, 0.92);
    if (id !== 0)
      plush(trunk, white, 0, -0.036, 0.283, 0.485, 0.535, 0.28, 2900, 0.015);
  }
  if (id === 0) {
    const strap = [
      [0.522, 0.441, 0.179],
      [0.377, 0.231, 0.432],
      [0.108, 0.036, 0.542],
      [-0.213, -0.126, 0.505],
      [-0.401, -0.224, 0.422],
    ];
    line(trunk, 0xcc711c, strap, 0.056);
    line(
      trunk,
      0xffdf87,
      strap.map(([x, y, z]) => [x, y + 0.009, z + 0.02]),
      0.05,
    );
    const bag = group(trunk, -0.327, -0.217, 0.526);
    bag.rotation.z = 0.12;
    bag.rotation.y = -0.43;
    plush(bag, 0xfff3d7, 0, 0, 0, 0.216, 0.174, 0.13, 1250, 0.011, 0.75);
    for (let s of [-1, 1]) {
      egg(bag, black, 0.081 * s, 0.014, 0.126, 0.019, 0.028, 0.016);
      egg(bag, 0xff9b82, 0.133 * s, -0.02, 0.105, 0.039, 0.021, 0.017);
      egg(bag, white, 0.124 * s, 0.142, 0, 0.061, 0.058, 0.058);
    }
    egg(bag, gold, 0, -0.024, 0.137, 0.044, 0.024, 0.022);
    line(
      bag,
      0xda9a51,
      [
        [-0.176, 0.102, 0.045],
        [0, 0.132, 0.086],
        [0.176, 0.102, 0.045],
      ],
      0.009,
    );
    bake(bag);
  } else {
    if (id === 1) {
      for (let s of [-1, 1]) {
        egg(
          trunk,
          white,
          0.166 * s,
          0.213,
          0.441,
          0.21,
          0.122,
          0.092,
        ).rotation.z = s * 0.26;
        egg(
          trunk,
          0xea476b,
          0.1 * s,
          0.126,
          0.557,
          0.126,
          0.092,
          0.057,
        ).rotation.z = s * 0.3;
        line(
          trunk,
          0xe94368,
          [
            [0, 0.122, 0.552],
            [s * 0.05, 0.028, 0.568],
            [s * 0.119, -0.056, 0.561],
          ],
          0.032,
        );
      }
      egg(trunk, white, 0, 0.115, 0.606, 0.052, 0.052, 0.041);
      for (let j = 0; j < 2; j++)
        egg(
          trunk,
          white,
          0,
          -0.083 - j * 0.126,
          0.582 + j * 0.014,
          0.028,
          0.028,
          0.019,
        );
    } else {
      plush(trunk, trim, 0, 0.336, 0, 0.624, 0.178, 0.539, 1700, 0.011);
      egg(trunk, trim, 0.223, 0.302, 0.482, 0.176, 0.144, 0.112);
      egg(trunk, gold, 0, 0.175, 0.56, 0.105, 0.115, 0.089);
      line(
        trunk,
        0x9d4a0b,
        [
          [-0.073, 0.166, 0.62],
          [0, 0.156, 0.652],
          [0.073, 0.166, 0.62],
        ],
        0.011,
      );
    }
    if (id === 2) {
      tube(trunk, black, 0, -0.286, 0, 0.613, 0.565, 0.164);
      box(trunk, gold, 0, -0.28, 0.598, 0.2, 0.146, 0.05);
    }
  }
  let tail = group(trunk, 0, -0.19, -0.32);
  if (id === 3 || id === 4) {
    egg(
      tail,
      body,
      0,
      0.28,
      -0.51,
      id === 3 ? 0.35 : 0.138,
      0.308,
      0.647,
    ).rotation.x = 0.57;
    egg(tail, white, 0, 0.587, -0.91, 0.202, 0.267, 0.31).rotation.x = 0.6;
  }
  const expressions = id < 2 ? capy(head, trunk, id === 1, body) : null;
  if (id > 1) sculptHead(head, id, body);
  if (id === 1) {
    bonnet(head);
    egg(head, 0xff998e, 0, 0.859, 0, 0.272, 0.061, 0.244);
    for (let s of [-1, 1]) {
      egg(head, 0x7fc037, s * 0.096, 0.989, 0, 0.165, 0.068, 0.059).rotation.z =
        s * 0.57;
      line(
        head,
        0xa0df53,
        [
          [0, 0.908, 0.044],
          [s * 0.105, 0.992, 0.056],
          [s * 0.202, 1.064, 0.031],
        ],
        0.008,
      );
    }
  }
  if (id === 0) {
    egg(head, 0xff9728, 0, 0.809, 0, 0.212, 0.184, 0.212);
    tube(head, 0xbaa03f, 0, 1, 0, 0.013, 0.021, 0.067);
  }
  if (id === 5)
    plush(head, gold, 0, 0.65, 0, 0.121, 0.209, 0.096, 450, 0.018).rotation.z =
      0.48;
  for (const s of [-1, 1]) {
    if (id > 1) {
      if (id === 2) {
        {
          const ear = group(head, s * 0.543, 0.478, 0.03);
          ear.rotation.z = -s * 0.53;
          ear.rotation.y = s * 0.32;
          plush(
            ear,
            id === 2 ? black : body,
            0,
            0,
            0,
            0.161,
            0.194,
            0.124,
            1550,
            0.016,
          );
          plush(
            ear,
            id === 2 ? 0x563a46 : 0xb95319,
            0,
            0.026,
            0.064,
            0.109,
            0.123,
            0.072,
            420,
            0.007,
          );
        }
      } else if (id !== 5) {
        const ear = group(head, s * 0.48, 0.598, 0);
        ear.rotation.z = -s * 0.278;
        plush(ear, body, 0, 0.032, 0, 0.206, 0.304, 0.129, 1200, 0.017);
        plush(ear, 0xf28b78, 0, 0.062, 0.074, 0.126, 0.218, 0.062, 600, 0.012);
        if (id === 3)
          plush(ear, black, 0, 0.269, 0, 0.116, 0.12, 0.071, 490, 0.012);
      }
      const ex = s * (id < 2 ? 0.423 : 0.35),
        ez = id === 2 ? 0.616 : id < 2 ? 0.693 : 0.625;
      const eye = group(eyes, ex, 0.092, ez - 0.026);
      eye.rotation.y = s * 0.68;
      eye.rotation.z = s * (id === 1 ? 0.08 : 0.17);
      const height = id === 0 ? 0.087 : 0.113;
      egg(eye, 0x4a2118, 0, 0, 0.006, 0.089, height + 0.011, 0.056);
      egg(eye, 0x1e1219, 0, 0.014, 0.019, 0.08, height * 0.92, 0.053);
      egg(eye, 0x925339, 0.006, -height * 0.585, 0.055, 0.048, 0.023, 0.012);
      egg(eye, 0xffffff, -0.026, 0.049, 0.068, 0.021, 0.023, 0.013);
      egg(eye, 0xffead0, 0.035, -0.034, 0.064, 0.011, 0.011, 0.011);
      if (id === 1 || id === 3) {
        for (let k = 0; k < 2; k++)
          line(
            eye,
            black,
            [
              [0.032 * s, 0.09, 0.011],
              [s * 0.09, 0.104 - k * 0.028, 0.01],
              [s * (0.123 + 0.008 * k), 0.148 - k * 0.04, 0.009],
            ],
            0.011,
          );
      } else {
        const brow = group(head, ex, 0.248, id <= 1 ? 0.557 : 0.569);
        brow.rotation.y = s * 0.68;
        brow.rotation.z = s * 0.35;
        egg(brow, id === 2 ? 0xdaccba : 0x7a351c, 0, 0, 0, 0.103, 0.024, 0.027);
      }
      bake(eye);
    }
    const arm = group(trunk, s * 0.5, 0.215, 0.022),
      fist = group(arm, 0, -0.406, 0);
    plush(
      arm,
      id === 1 ? 0xffaac2 : id === 5 ? body : id === 2 ? black : body,
      0,
      -0.198,
      0,
      0.194,
      0.303,
      0.203,
      id < 2 ? 0 : 2400,
      0.015,
    );
    if (id === 1) tube(arm, white, 0, -0.32, 0, 0.189, 0.174, 0.046, 38);
    plush(
      fist,
      id === 5 ? body : limb,
      0,
      -0.144,
      0,
      0.215,
      0.232,
      0.208,
      id < 2 ? 0 : 2100,
      0.014,
      0.86,
    );
    plush(
      fist,
      id === 5 ? body : limb,
      -s * 0.14,
      -0.128,
      0.054,
      0.11,
      0.127,
      0.116,
      id < 2 ? 0 : 400,
      0.014,
    );
    for (let k = -1; k <= 1; k++)
      plush(
        fist,
        id === 5 ? body : limb,
        s * 0.052,
        -0.265,
        k * 0.079,
        0.14,
        0.1,
        0.08,
        id < 2 ? 0 : 120,
        0.01,
      );
    if (id <= 1) {
      arm.scale.set(0.88, 0.92, 0.886);
      fist.scale.set(0.95, 0.95, 0.95);
    }
    if (id > 1) tube(fist, trim, 0, -0.011, 0, 0.212, 0.224, 0.11);
    const leg = group(hip, s * 0.292, 0.106, 0);
    plush(
      leg,
      id === 1 ? 0xff9cbc : id === 0 ? 0xfa8229 : id === 2 ? black : body,
      0,
      -0.179,
      0,
      0.233,
      0.232,
      0.242,
      id < 2 ? 0 : 2000,
    );
    plush(
      leg,
      limb,
      0,
      -0.305,
      0.058,
      0.237,
      0.142,
      0.282,
      id < 2 ? 0 : 1700,
      0.014,
      0.83,
    );
    arms.push({ arm, fist });
    legs.push(leg);
    bake(arm);
    bake(fist);
    bake(leg);
  }
  if (id === 5) egg(head, 0xff9823, 0, -0.121, 0.69, 0.176, 0.091, 0.166);
  else if (id > 1) {
    egg(
      head,
      id === 4 ? 0x933539 : black,
      0,
      -0.094,
      0.762,
      0.092,
      0.056,
      0.069,
    );
    for (let s of [-1, 1])
      line(
        head,
        black,
        [
          [0, -0.127, 0.782],
          [s * 0.065, -0.192, 0.768],
          [s * 0.139, -0.168, 0.76],
        ],
        0.012,
      );
  }
  [head, eyes, trunk, tail].forEach(bake);
  function pose(p, t, menu = false) {
    const { act, chain } = p,
      f = p.len ? p.left / p.len : 0,
      u = 1 - f,
      beat = sin(t * 3 + id),
      run = act === "run",
      guard = act === "guard" || (act === "two" && id === 1),
      ko = act === "ko",
      hurt = act === "hurt",
      win = act === "win",
      jump = act === "jump",
      ult = act === "super",
      dash = act === "dash";
    const attack = act === "hit" || act === "two" || act === "one" || ult;
    const swing = attack
      ? Math.max(
          0,
          sin(Math.min(1, u / (ult ? 0.9 : act === "hit" ? 0.7 : 1)) * pi),
        )
      : 0;
    const kick = act === "hit" && chain === 3,
      side = chain % 2 ? 0 : 1;
    const walk = run ? sin(t * 16) : menu ? 0 : 0.095;
    root.rotation.y = menu ? p.dir * 0.52 : p.dir * 1.09;
    root.position.set(
      p.x,
      p.y + (win ? 0.23 * Math.abs(sin(t * (4 + id * 0.38))) : 0),
      0,
    );
    hip.rotation.x = ko
      ? -1.49
      : hurt
        ? -0.28
        : dash
          ? 0.52
          : run
            ? 0.255
            : guard
              ? 0.14
              : swing * 0.092;
    hip.position.y =
      0.33 +
      beat * 0.004 +
      Math.abs(walk) * 0.045 +
      (ko ? 0.231 : 0) -
      (guard ? 0.088 : 0);
    trunk.position.y = 0.49 + beat * 0.011;
    trunk.rotation.y = ko
      ? 0
      : win
        ? sin(t * (4 + id)) * (0.29 + 0.073 * id)
        : swing * (kick ? -0.7 : side ? -0.52 : 0.52) +
          (menu ? 0.074 * beat : 0);
    trunk.rotation.z = menu ? 0.054 * beat : hurt ? -0.13 : 0;
    head.rotation.set(
      (id < 2 ? 0.038 : 0) +
        (hurt ? -0.23 : guard ? 0.15 : ult ? -0.12 : beat * 0.042),
      menu
        ? -(id < 2 ? 0.215 : 0.087) * p.dir + sin(t * 1.45) * 0.069
        : -trunk.rotation.y * 0.63,
      menu ? 0.037 * sin(t * 1.79) : win ? 0.21 * sin(t * 6) : 0,
    );
    for (let eye of eyes.children)
      eye.visible = menu || win || ko || eye.position.x * p.dir < 0;
    expressions?.(t, menu, hurt, attack, win, ko, guard, p.dir);
    eyes.scale.y = hurt || ko || sin(t * 2.1 + id) > 0.995 ? 0.11 : 1;
    tail.rotation.y = sin(t * 4) * 0.58;
    arms.forEach(({ arm, fist }, j) => {
      const s = j ? 1 : -1,
        hit = !kick && attack && (j === side || act !== "hit");
      arm.rotation.set(
        guard
          ? -1.4
          : win
            ? -(2.46 + 0.31 * sin(t * (4 + id) + s * id)) + beat * 0.21
            : menu
              ? -0.22 + beat * 0.15 + s * 0.074
              : hit
                ? -1.18 - swing * 0.69
                : hurt
                  ? 0.48
                  : -1.21 + s * walk * 0.46,
        0,
        s *
          (menu
            ? 0.103
            : ult
              ? 0.87 * (1 - swing)
              : hurt
                ? 0.94
                : guard
                  ? -0.28
                  : 0.13),
      );
      fist.rotation.x = menu
        ? -0.241 + s * 0.115
        : guard
          ? -1.07
          : hit
            ? -1.46 * (1 - swing)
            : win
              ? -0.178
              : -1.22;
      legs[j].rotation.set(
        kick && j === 0
          ? -1.82 * swing
          : jump
            ? j
              ? -0.95
              : 0.57
            : walk * s * 0.85,
        0,
        s * 0.16,
      );
    });
  }
  return { root, head, pose };
}
