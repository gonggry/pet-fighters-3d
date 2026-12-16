import {
  group,
  color,
  oval,
  cord,
  profile,
  weld,
  tuft,
  ring,
  finish,
  pi,
  cos,
  sin,
  abs,
  ease,
  max,
} from "./sculpt.js";
// Outer jacket, piping, palm leather, accent, soles
const kit = [
  [0x332757, 0xff9835, 0xf1502a, 0xffdd90, 0x331b38],
  [0x593686, 0xff739e, 0xfc4785, 0x93ffff, 0x341e55],
  [0x19334c, 0x00bc94, 0x0a584e, 0xffbf42, 0x0c1925],
  [0x102237, 0x00ccc3, 0xe93129, 0xffc638, 0x11122a],
  [0x9f203d, 0xffbb32, 0xef3132, 0xffeeab, 0x241437],
  [0x273693, 0x51d6ff, 0x1783ff, 0xffaf23, 0x101b49],
  [0x113c58, 0x21dbc1, 0x038d98, 0xffbc33, 0x0c253e],
  [0x231f48, 0xa77cff, 0x4346bc, 0x95f6ff, 0x131633],
];
const chalk = 0xfff0d8,
  black = 0x121421;
const knife = (x) => Math.sign(x) * abs(x) ** 0.68;
// Rounded boxes with a flatter striking face and a defined top plane.
function padded(p, c, x, y, z, w, h, d, a = 0, crown = 0) {
  return oval(p, c, x, y, z, w, h, d, a, 20, (v) => {
    v.z = knife(v.z) * (1 + crown * v.x);
    v.y = knife(v.y) * (1 + crown * v.x);
    v.x = knife(v.x);
  });
}
export function glove(o, id, r, side) {
  const [base, trim, glove, tag, sole] = kit[id];
  // Wrist cuff is sized around the arm axis, facing downwards at rest.
  const palm = id === 2 || id === 7 ? 0x252535 : 0x301b2a;
  const shade = (x, y, z) =>
    color(glove)
      .lerp(color(palm), ease((-y - 0.44) * 4))
      .multiplyScalar(0.71 + 0.31 * ease(y + 0.6) + 0.1 * x);
  padded(
    o,
    shade,
    0.08 * r,
    0.03 * r,
    0,
    r * 1.015,
    r * 0.951,
    r * 0.952,
    -0.04,
    0.12,
  );
  padded(
    o,
    palm,
    -0.57 * r,
    -0.11 * r,
    0,
    0.51 * r,
    0.778 * r,
    0.83 * r,
    0,
    0.14,
  );
  padded(o, tag, -0.803 * r, -0.118 * r, 0, r * 0.082, r * 0.768, r * 0.84);
  padded(o, trim, -0.959 * r, -0.118 * r, 0, r * 0.112, r * 0.722, r * 0.796);
  padded(
    o,
    glove,
    -0.11 * r,
    -0.573 * r,
    side * 0.61 * r,
    0.637 * r,
    0.508 * r,
    0.481 * r,
    0.41,
    -0.07,
  );
  cord(
    o,
    sole,
    [
      [-0.5 * r, -0.54 * r, -side * 0.735 * r],
      [0.41 * r, -0.57 * r, -side * 0.84 * r],
      [0.895 * r, -0.524 * r, -side * 0.69 * r],
      [1.05 * r, -0.435 * r, 0],
    ],
    r * 0.046,
    9,
    5,
  );
  for (const k of [-1, 1]) {
    const z = k * r;
    // Double chevron and a raised stitched seam.
    for (let j = 0; j < 2; j++)
      cord(
        o,
        j ? chalk : tag,
        [
          [(-0.225 + j * 0.355) * r, -0.263 * r, 0.95 * z],
          [(0.06 + j * 0.355) * r, 0.08 * r, 0.967 * z],
          [(-0.23 + j * 0.355) * r, 0.455 * r, 0.92 * z],
        ],
        r * 0.071,
        7,
        5,
      );
    oval(
      o,
      tag,
      -0.59 * r,
      -0.045 * r,
      0.829 * z,
      0.097 * r,
      0.166 * r,
      0.025 * r,
      0.24,
    );
  }
  weld(o);
}
export function shoe(o, id) {
  const [base, trim, glove, tag, sole] = kit[id];
  padded(o, sole, 0.028, -0.116, 0, 0.283, 0.053, 0.156);
  padded(o, chalk, 0.034, -0.068, 0, 0.284, 0.043, 0.158);
  padded(o, base, -0.024, 0.02, 0, 0.233, 0.127, 0.157, 0.14);
  padded(o, sole, -0.073, 0.123, 0, 0.162, 0.113, 0.161, -0.04);
  padded(o, base, -0.069, 0.207, 0, 0.13, 0.042, 0.119);
  padded(o, trim, -0.079, 0.172, 0, 0.169, 0.043, 0.169, -0.025);
  padded(o, base, 0.145, -0.002, 0, 0.171, 0.069, 0.153, -0.06);
  for (let i = 0; i < 3; i++) {
    const x = 0.07 + i * 0.041,
      y = 0.139 - i * 0.027;
    cord(
      o,
      i === 2 ? tag : chalk,
      [
        [x - 0.048, y - 0.036, -0.123],
        [x, y, 0],
        [x - 0.048, y - 0.036, 0.123],
      ],
      0.012,
      7,
    );
  }
  for (let s of [-1, 1]) {
    cord(
      o,
      trim,
      [
        [-0.205, 0.016, s * 0.127],
        [-0.026, -0.006, s * 0.158],
        [0.104, 0.037, s * 0.143],
      ],
      0.023,
      6,
    );
    oval(o, tag, -0.102, 0.106, s * 0.155, 0.032, 0.034, 0.012);
  }
  weld(o);
}
export function costume(o, id, w) {
  const [base, trim, leather, tag, sole] = kit[id],
    stocky = id === 2 || id === 7 || id === 0;
  const h = stocky ? 1.05 : 1;
  const cut = id === 0 || id === 4 || id === 6,
    wrap = id === 2 || id === 7;
  const pants = id === 2 ? 0x233550 : id === 4 ? 0x512241 : sole;
  profile(
    o,
    [
      [-0.519, w * 0.45, w * 0.38],
      [-0.465, w * 0.777, w * 0.59],
      [-0.406, w * 0.922, w * 0.72],
      [-0.31, w * 0.94, w * 0.744],
      [-0.199, w * 0.75, w * 0.57],
    ],
    (x, y, z) => color(pants).multiplyScalar(0.78 + 0.32 * z),
  );
  // A tailored torso tapers to the waist, with broad shoulders.
  const rows = [
    [-0.314, 0.81, 0.666],
    [-0.25, 0.89, 0.675],
    [-0.18, 0.84, 0.654],
    [-0.04, 0.887, 0.691],
    [0.096, 0.988, 0.751],
    [0.204, 1.026, 0.762],
    [0.28, 0.953, 0.675],
    [0.337, 0.695, 0.599],
    [0.353, 0.53, 0.46],
  ];
  profile(
    o,
    rows.map(([y, a, b]) => [y * h, w * a, w * b]),
    (x, y, z) => {
      const centre = wrap ? 0.269 + y * 0.71 : 0.16;
      const inner = abs(x) < centre && z > 0;
      return color(
        inner ? sole : wrap ? (id === 2 ? 0xf5e2c6 : base) : base,
      ).multiplyScalar(
        (0.76 + 0.29 * ease((y + 0.27) * 3)) *
          (1 - 0.32 * ease((y - 0.113) * 6)),
      );
    },
    42,
  );
  for (let s of [-1, 1]) {
    const strip = wrap
      ? [
          [s * w * 0.636, 0.278, w * 0.527],
          [s * w * 0.401, 0.148, w * 0.693],
          [s * w * 0.149, -0.028, w * 0.697],
          [-s * w * 0.258, -0.239, w * 0.641],
        ]
      : [
          [s * w * 0.383, 0.308, w * 0.532],
          [s * w * 0.266, 0.176, w * 0.74],
          [s * w * 0.237, 0.047, w * 0.703],
          [s * w * 0.225, -0.206, w * 0.656],
        ];
    cord(o, wrap ? sole : trim, strip, 0.047);
    cord(
      o,
      wrap ? trim : chalk,
      strip.map(([x, y, z]) => [x + s * 0.014, y, z + 0.038]),
      0.012,
    );
    if (!wrap) {
      cord(
        o,
        trim,
        [
          [s * w * 0.938, 0.181, 0.074],
          [s * w * 0.759, 0.176, w * 0.492],
          [s * w * 0.356, 0.063, w * 0.7],
        ],
        0.022,
      );
      cord(
        o,
        tag,
        [
          [s * w * 0.755, -0.066, w * 0.431],
          [s * w * 0.55, -0.131, w * 0.553],
          [s * w * 0.33, -0.168, w * 0.646],
        ],
        0.011,
      );
    }
    oval(
      o,
      base,
      s * w * 0.877,
      0.188,
      0.005,
      w * 0.316,
      0.162,
      w * 0.439,
      s * -0.19,
      22,
    );
    oval(
      o,
      id === 2 ? 0x12192a : trim,
      s * w * 0.954,
      0.142,
      -0.008,
      w * 0.262,
      0.116,
      w * 0.447,
      s * 0.24,
      20,
    );
  }
  // Drawstring, belt, enamel centre clasp.
  for (const [y, r, c] of [
    [-0.257, 0.069, sole],
    [-0.229, 0.018, trim],
    [-0.314, 0.02, trim],
  ])
    ring(o, c, 0, y, 0, w * 0.861, r, 0.786);
  const medallion = group(o, -w * 0.038, -0.263, w * 0.766);
  for (const [r, z, c] of [
    [0.109, 0, sole],
    [0.088, 0.024, tag],
    [0.061, 0.044, base],
  ])
    padded(medallion, c, 0, 0, z, r, r, 0.025, 0.785);
  oval(medallion, tag, 0, 0, 0.069, 0.027, 0.027, 0.011);
  weld(medallion);
  if (wrap) {
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.26;
      oval(
        o,
        i === 0 ? tag : id === 2 ? 0x712d22 : 0x49377d,
        sin(a) * w,
        0.087 + 0.152 * (1 - cos(a)),
        cos(a) * w * 0.89,
        0.061,
        0.062,
        0.061,
        0,
        12,
      );
      if (i === 0)
        oval(o, 0xfffaa8, 0, 0.09, w * 0.89 + 0.059, 0.028, 0.029, 0.014);
    }
  } else {
    cord(
      o,
      tag,
      [
        [0, 0.285, w * 0.632],
        [0, 0.103, w * 0.747],
        [0, -0.226, w * 0.666],
      ],
      0.013,
    );
  }
  if (!cut || id === 6) {
    const collar = id === 3 ? 0x00adaf : trim;
    ring(o, collar, 0, 0.314, 0, w * 0.768, 0.105, 0.951).rotation.z = 0.093;
    ring(o, collar, 0, 0.375, 0, w * 0.692, 0.104, 0.947).rotation.z = -0.103;
    oval(o, tag, -w * 0.486, 0.284, w * 0.682, 0.061, 0.067, 0.032);
  } else {
    ring(o, trim, 0, 0.33, 0, w * 0.632, 0.069, 0.95);
    ring(o, tag, 0, 0.354, 0, w * 0.653, 0.025, 0.95);
  }
  weld(o);
}
