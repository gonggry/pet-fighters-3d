import * as T from "three";
import {
  mat,
  group,
  color,
  oval,
  finish,
  cord,
  tuft,
  weld,
  clamp,
  ease,
  abs,
  cos,
  sin,
  pi,
  max,
} from "./sculpt.js";
const cream = 0xfff0ce,
  ink = 0x23182d,
  peach = 0xff9077;
const sparkle = finish(0xfffef1, "light"),
  noseMat = finish(0x311d25, "glass");
export const palette = [
  [
    0xb76a3c, 0xff8222, 0x261b34, 0x582931, 0xfda436, 0.56, 0.477, 0.512, 0.48,
    0.631,
  ],
  [
    0xfff1e6, 0xff4477, 0x3f214d, 0xffffec, 0xd34075, 0.47, 0.413, 0.43, 0.354,
    0.769,
  ],
  [
    0xfff3da, 0x019b78, 0x10192c, 0x131f30, 0xffaa2b, 0.61, 0.526, 0.531, 0.563,
    0.61,
  ],
  [
    0xf45516, 0x04a9ab, 0x191a2a, 0x27182a, 0x15e3d6, 0.521, 0.444, 0.474,
    0.389, 0.734,
  ],
  [
    0xffa223, 0xe93536, 0x412435, 0xffebcd, 0x44f68b, 0.517, 0.44, 0.441, 0.379,
    0.683,
  ],
  [
    0x224c91, 0x178de6, 0x111b3c, 0xf79a23, 0x39afff, 0.499, 0.467, 0.471,
    0.425, 0.605,
  ],
  [
    0x935232, 0x03b898, 0x10203a, 0x5a2b25, 0xffb93a, 0.521, 0.426, 0.447,
    0.395, 0.704,
  ],
  [
    0xd5e6ff, 0x9565ef, 0x151736, 0x333557, 0x43daff, 0.566, 0.472, 0.492,
    0.501, 0.695,
  ],
];
export function face(id, head) {
  const [base, accent, dark, foot, iris, w, h, d] = palette[id];
  const cap = id === 0,
    bun = id === 1,
    panda = id === 2,
    fox = id === 3,
    cat = id === 4,
    bird = id === 5,
    otter = id === 6,
    tiger = id === 7;
  const pale = tiger || bun || bird ? 0xfffaff : cream,
    black = panda ? 0x1d1b2d : ink;
  const eyes = [],
    ears = [],
    brows = [];
  const shade = (x, y, z) => {
    const a = abs(x),
      c = color(base),
      front = ease((z - 0.02) * 3);
    if (fox || cat || otter || tiger) {
      const border = fox
        ? -0.15 + 0.14 * a * a + 0.142 * cos(a * 7.5) + 0.056 * cos(a * 19)
        : otter
          ? -0.09 - 0.1 * a
          : -0.37 + 0.15 * a + 0.17 * cos(a * 7);
      c.lerp(color(pale), ease((border - y) * 13) * front);
    }
    if (fox) {
      // The brow blaze, cheek stripe and dark eye corners follow the skull.
      const eyeLine = Math.abs(y - 0.084 - (a - 0.44) * 0.71);
      c.lerp(
        color(0x642331),
        front *
          ease((a - 0.47) * 6) *
          ease((0.15 - eyeLine) * 12) *
          ease((0.91 - a) * 7),
      );
      c.lerp(
        color(cream),
        front *
          ease((0.109 - abs(y - 0.378 - (a - 0.37) * 0.27)) * 24) *
          ease((a - 0.26) * 16) *
          ease((0.666 - a) * 8),
      );
      c.lerp(
        color(0xffc253),
        ease((0.155 - a - 0.1 * (1 - y)) * 28) * front * ease((y - 0.15) * 6),
      );
    }
    if (bun)
      c.lerp(
        color(0xff92a6),
        front *
          ease((a - 0.58) * 3.7) *
          ease((0.28 - abs(y + 0.213)) * 6) *
          0.48,
      );
    if (otter || cap)
      c.lerp(
        color(0xffde91),
        front *
          ease((0.112 - abs(y - 0.239 - 0.31 * (a - 0.35))) * 16) *
          ease((0.2 - abs(a - 0.457)) * 22),
      );
    if (bird)
      c.lerp(
        color(pale),
        ease((0.65 - y - 0.86 * a ** 3 - 0.22 * Math.exp(-a * 10)) * 12) *
          ease((z - 0.43) * 9),
      );
    if (cap) c.lerp(color(0xffc071), ease((0.26 - y) * 2.3) * front);
    if (panda)
      c.lerp(
        color(0x241e2c),
        ease(
          (1.05 -
            ((a - 0.475 + 0.17 * y) / 0.352) ** 2 -
            ((y + 0.052) / 0.395) ** 2) *
            4,
        ) * front,
      );
    if ((cat || tiger) && y > 0.27) {
      for (const k of [0, 1, 2]) {
        let spread = 0.087 + 0.024 * k,
          center = k * (0.252 - 0.08 * (y - 0.5));
        let m =
          ease((spread - abs(a - center)) * 39) *
          ease((y - 0.35 - 0.075 * k + abs(a - center) * 3.4) * 14);
        c.lerp(color(tiger ? 0x354367 : 0xc96016), m);
      }
    }
    if ((tiger || cat) && a > 0.61) {
      for (let i of [-1, 1])
        c.lerp(
          color(tiger ? 0x263059 : 0xca5719),
          ease((0.094 - abs(y - 0.22 * i - (a - 0.82) * 0.28)) * 25) *
            ease((a - 0.64) * 8),
        );
    }
    let blush =
      Math.exp(-((a - 0.59) ** 2 / 0.027 + (y + 0.205) ** 2 / 0.01)) * front;
    c.lerp(color(peach), blush * (panda ? 0.42 : bun ? 0.87 : 0.41));
    return c.multiplyScalar(0.76 + 0.22 * ease(0.54 + 0.6 * y) + 0.065 * z);
  };
  const skull = oval(head, 0xffffff, 0, 0, 0, w, h, d, 0, 46, (v) => {
    const x = abs(v.x),
      y = v.y;
    v.x *=
      1 -
      0.047 * y +
      (fox || tiger ? 0.129 : 0.064) * Math.exp(-((y + 0.21) ** 2) * 20) -
      0.15 * ease((-y - 0.43) * 1.83);
    v.z *=
      1 - 0.045 * y + 0.135 * ease((-y + 0.046) * 3.8) * ease((0.52 - x) * 4);
    v.y *= 1.02 - 0.059 * y * y;
  });
  // Bake the markings in spherical UV space. The outlines of the masks stay clean on a sparse mesh.
  const W = 512,
    H = 256,
    texels = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const theta = pi * (1 - (j + 0.5) / H),
        phi = (2 * pi * (i + 0.5)) / W,
        off = (j * W + i) * 4;
      const c = shade(
        -cos(phi) * sin(theta),
        cos(theta),
        sin(phi) * sin(theta),
      ).convertLinearToSRGB();
      texels[off] = min255(c.r);
      texels[off + 1] = min255(c.g);
      texels[off + 2] = min255(c.b);
      texels[off + 3] = 255;
    }
  function min255(f) {
    return Math.round(clamp(f) * 255);
  }
  const map = new T.DataTexture(texels, W, H);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const fur = mat.clone();
  fur.map = map;
  fur.onBeforeCompile = mat.onBeforeCompile;
  skull.material = fur;
  skull.castShadow = true;
  skull.receiveShadow = true;
  for (let s of [-1, 1]) {
    if (!bird) {
      const e = group(
        head,
        w * s * (bun ? 0.42 : fox ? 0.674 : 0.7),
        h * (bun ? 0.66 : 0.68),
        -0.078,
      );
      ears.push(e);
      if (bun) {
        oval(e, base, 0, 0.347, 0, 0.17, 0.474, 0.122, 0, 24);
        oval(
          e,
          (x, y) =>
            color(0xff80a2).lerp(color(0xffd3ba), (0.5 - y * 0.5) * 0.91),
          0,
          0.37,
          0.071,
          0.112,
          0.36,
          0.061,
          0,
          20,
        );
        if (s < 0) {
          oval(e, accent, -0.13, 0.17, 0.085, 0.124, 0.074, 0.065, 0.42);
          oval(e, accent, 0.09, 0.14, 0.106, 0.128, 0.08, 0.062, -0.4);
          oval(e, 0xffc640, 0, 0.158, 0.161, 0.06, 0.059, 0.04);
        }
      } else if (fox || cat) {
        const H = fox ? 0.353 : 0.267;
        const earShape = (v) => {
          let a = 0.5 * (v.y + 1);
          v.x *= 1.63 - 1.37 * a;
          v.z *= 1.22 - 0.7 * a;
          v.z += v.y * 0.13;
          v.x += s * (v.y * 0.27 - 0.123);
        };
        oval(
          e,
          (x, y) =>
            color(base).lerp(
              color(fox ? foot : 0xf19522),
              ease((y - 0.53) * 4),
            ),
          0,
          0.073,
          0,
          0.218,
          H,
          0.154,
          0,
          26,
          earShape,
        );
        oval(
          e,
          (x, y) =>
            color(fox ? 0x441c33 : 0x803541).lerp(
              color(0xffb292),
              0.53 - y * 0.42,
            ),
          0,
          0.073,
          0.089,
          0.142,
          H * 0.77,
          0.087,
          0,
          22,
          earShape,
        );
        tuft(e, pale, -s * 0.046, -0.03, 0.169, 0.087, 0.119, 0.061, -s * 0.08);
      } else {
        let r = panda ? 0.209 : tiger ? 0.162 : 0.129;
        oval(
          e,
          panda ? foot : tiger ? 0x3f4168 : base,
          0,
          0,
          0,
          r,
          r * 0.99,
          r * 0.64,
          0,
          24,
        );
        oval(
          e,
          panda ? 0x564052 : cap || otter ? 0x754238 : 0xf098a4,
          0,
          0,
          r * 0.34,
          r * 0.674,
          r * 0.695,
          r * 0.44,
        );
      }
      weld(e);
    }
    if (fox || tiger || cat || panda) {
      for (let k = 0; k < (fox || tiger ? 3 : 2); k++) {
        const n = fox ? 1 : tiger ? 0.85 : 0.54;
        tuft(
          head,
          k === 0 ? (fox ? 0xff7432 : base) : pale,
          s * w * (0.936 - k * 0.107),
          -0.028 - k * 0.106,
          0.081,
          0.093 * n + 0.041,
          (0.224 - k * 0.019) * n,
          0.128,
          -s * (1.11 + k * 0.49),
          s * 0.216,
        );
      }
    }
    const x = (cap ? 0.516 : panda ? 0.455 : 0.416) * w;
    const y = cap ? 0.036 : bird ? 0.042 : 0.015;
    const z = d * Math.sqrt(1 - (x / w) ** 2 - (y / h) ** 2);
    const eye = group(head, s * x, y, z - 0.006);
    eye.rotation.y = s * 0.436;
    const r = cap
      ? 0.096
      : bun
        ? 0.127
        : fox
          ? 0.133
          : tiger
            ? 0.142
            : panda
              ? 0.123
              : 0.122;
    const tall =
      bun || bird ? 1.02 : otter || cat ? 0.9 : fox || tiger ? 0.764 : 0.8;
    // Shaped eyelids and irises lie close to the curved face.
    const shape = (v) => {
      v.y *= 1 - 0.223 * v.x * v.x;
      if (v.y > 0) v.y *= 0.93 + 0.2 * s * v.x;
      v.z -= 0.54 * v.x * v.x;
    };
    oval(
      eye,
      black,
      0,
      0.01,
      0,
      r * 1.238,
      r * tall * 1.125,
      0.049,
      0,
      30,
      shape,
    );
    oval(
      eye,
      finish(0xfff7df),
      -0.002 * s,
      -0.003,
      0.011,
      r * 1.096,
      r * tall * 0.925,
      0.045,
      0,
      28,
      shape,
    );
    const irisX = -s * r * 0.124;
    oval(
      eye,
      black,
      irisX,
      0.001,
      0.032,
      r * 0.693,
      r * tall * 0.942,
      0.031,
      0,
      22,
      shape,
    );
    oval(
      eye,
      (x, y) => color(iris).lerp(color(0x13132a), ease((y + 0.67) * 0.89)),
      irisX,
      0.001,
      0.041,
      r * 0.614,
      r * tall * 0.851,
      0.029,
      0,
      24,
      shape,
    );
    oval(
      eye,
      finish(0x100f20, "glass"),
      irisX,
      0.017,
      0.054,
      r * 0.393,
      r * tall * 0.582,
      0.024,
      0,
      20,
    );
    oval(eye, sparkle, irisX - 0.024, 0.04, 0.078, 0.019, 0.021, 0.006);
    oval(eye, sparkle, irisX + 0.031, -0.023, 0.068, 0.008, 0.009, 0.004);
    if (fox || bun || cat)
      tuft(
        eye,
        ink,
        s * r * 1.034,
        0.05,
        0.003,
        0.022,
        0.067,
        0.019,
        -s * 0.984,
      );
    eyes.push(eye);
    weld(eye);
    const brow = group(head, s * x, 0.142, d * 0.83);
    brow.rotation.y = s * 0.459;
    const fur = panda
      ? 0x372733
      : cap || otter
        ? 0x522725
        : bun
          ? 0x73384a
          : ink;
    oval(
      brow,
      fur,
      0,
      0,
      0.009,
      r * 1.185,
      bun ? 0.028 : fox ? 0.038 : 0.039,
      0.033,
      0,
      25,
      (v) => {
        v.z -= 0.671 * v.x * v.x;
        v.y *= 1 - 0.44 * s * v.x;
        v.y -= 0.59 * v.x * v.x;
      },
    );
    brows.push(brow);
  }
  const zz = d + 0.074;
  const lips = group(head, 0, -0.203, zz);
  if (bird) {
    oval(head, 0xff8e17, 0, -0.118, d + 0.018, 0.184, 0.087, 0.158);
    oval(lips, 0xfd6813, 0, 0.007, -0.03, 0.133, 0.051, 0.11);
  } else {
    const long = cap
      ? 0.171
      : fox
        ? 0.139
        : tiger
          ? 0.12
          : otter
            ? 0.111
            : 0.097;
    const muzzle = cap ? 0xa35d39 : pale;
    for (let s of [-1, 1]) {
      oval(
        head,
        muzzle,
        s * (cap ? 0.112 : 0.076),
        -0.134,
        d + 0.009,
        cap ? 0.218 : 0.167,
        cap ? 0.156 : 0.107,
        long + 0.036,
        0,
        22,
      );
      if (otter || cat || tiger)
        for (let l = 0; l < 2; l++)
          cord(
            head,
            otter ? 0xfad6b7 : 0x694339,
            [
              [s * 0.157, -0.157 - l * 0.046, d + 0.078],
              [s * 0.305, -0.151 - l * 0.062, d + 0.038],
              [s * 0.472, -0.133 - l * 0.096, d - 0.021],
            ],
            0.006,
            6,
            5,
          );
    }
    lips.position.z = d + long + 0.045;
    lips.position.y = cap ? -0.201 : -0.166;
    if (cap) {
      for (let s of [-1, 1])
        oval(
          head,
          noseMat,
          s * 0.098,
          -0.11,
          d + 0.194,
          0.041,
          0.024,
          0.016,
          -s * 0.4,
        );
      cord(
        head,
        ink,
        [
          [0, -0.119, d + 0.191],
          [0, -0.194, d + 0.206],
          [0, -0.23, d + 0.19],
        ],
        0.01,
      );
    } else {
      oval(
        head,
        bun || tiger ? 0xeb6d76 : noseMat,
        0,
        -0.083,
        d + long + 0.039,
        fox || tiger ? 0.092 : 0.071,
        0.058,
        0.062,
        0,
        20,
        (v) => {
          v.x *= 1 + 0.41 * v.y;
        },
      );
      oval(
        head,
        sparkle,
        -0.018,
        -0.059,
        d + long + 0.096,
        0.015,
        0.008,
        0.005,
      );
    }
    for (let s of [-1, 1])
      cord(
        lips,
        ink,
        [
          [0, 0, 0.002],
          [s * 0.057, -0.021, 0],
          [s * (fox ? 0.128 : 0.104), s < 0 && fox ? 0.027 : 0.004, -0.028],
        ],
        0.012,
        9,
      );
    const mouth = group(lips, 0, -0.016, -0.009);
    oval(mouth, 0x481428, 0, -0.044, 0, 0.076, 0.064, 0.021);
    oval(mouth, 0xff7377, 0, -0.074, 0.014, 0.049, 0.026, 0.01);
    lips.userData.mouth = mouth;
  }
  if (cap) {
    oval(head, 0xff8124, 0, h + 0.087, 0, 0.154, 0.129, 0.15, 0, 22);
    tuft(head, 0x68be44, 0.073, h + 0.225, 0, 0.061, 0.122, 0.035, -1.14);
    tuft(head, 0x28a452, -0.048, h + 0.209, 0.01, 0.048, 0.088, 0.042, 0.84);
  } else {
    for (let k = -1; k <= 1; k++) {
      const t = bird ? 0.155 : fox ? 0.142 : panda ? 0.083 : 0.096;
      tuft(
        head,
        bird ? 0x406bb0 : tiger ? 0xe3eaff : base,
        k * 0.092,
        h - 0.015 + (k === 0 ? 0.035 : 0),
        0.055,
        0.105,
        t,
        0.084,
        0.48 - k * 0.43,
        -0.51,
      );
    }
  }
  if (fox || tiger || cat) {
    const mane = fox ? 0xe74513 : tiger ? 0xaabfef : 0xe37413;
    for (let [x, y, z, a, k] of [
      [-0.185, 0.354, 0.089, 0.76, 0.83],
      [0.138, 0.402, 0.023, -0.42, 0.87],
      [0.017, 0.443, 0.128, 0.52, 1.12],
      [0.15, 0.364, 0.173, -0.24, 0.76],
    ]) {
      tuft(
        head,
        (u, v) =>
          color(mane).lerp(color(fox ? 0xff992a : base), ease(0.47 + v)),
        x,
        y,
        z,
        0.144 * k,
        0.189 * k,
        0.105 * k,
        a,
        -0.623,
      );
    }
  }
  if (panda || bird || otter) {
    // Follow the forehead taper so the fabric stays flush in the turntable view.
    const y = panda ? 0.305 : bird ? 0.274 : 0.24;
    const band = (level, r, col) => {
      const path = Array.from({ length: 41 }, (_, i) => {
        const a = (i * pi) / 20,
          dy = y + 0.041 * sin(a) - 0.017 * cos(a) + level;
        const u = Math.sqrt(1 - (dy / h) ** 2);
        return [sin(a) * w * u, dy, cos(a) * d * u];
      });
      cord(head, col, path, r, 46, 10);
    };
    if (panda) {
      band(0, 0.069, 0x006864);
      band(0.044, 0.036, 0x079d7c);
      band(-0.057, 0.0115, 0xffbe55);
      oval(head, 0xf9bd54, 0, y - 0.028, d * 0.98, 0.083, 0.081, 0.031);
      oval(head, 0x11263d, 0, y - 0.025, d * 1.012, 0.059, 0.059, 0.023);
      cord(
        head,
        cream,
        [
          [-0.017, y - 0.064, d * 1.054],
          [0.015, y - 0.016, d * 1.054],
          [-0.006, y + 0.018, d * 1.054],
        ],
        0.015,
        9,
      );
      for (const s of [-1, 1])
        tuft(
          head,
          s < 0 ? 0x008569 : 0x0fbc88,
          -0.63,
          0.236 + s * 0.052,
          -0.21,
          0.079,
          0.236,
          0.086,
          1.429 + s * 0.381,
        );
    } else {
      band(0, 0.047, 0x10213a);
      band(0.029, 0.012, bird ? 0x65deff : 0x23e0b9);
      for (const s of [-1, 1]) {
        const centre = [
          s * w * 0.388,
          y + 0.027 + s * 0.012,
          d * (bird ? 0.738 : 0.764),
        ];
        for (const [layer, c] of [
          0x10192f,
          bird ? 0xff9933 : 0xe2b34e,
          0x182e4d,
          (x, y) =>
            color(bird ? 0x146bce : 0x00626c).lerp(
              color(0x9afaff),
              ease(0.413 - y * 0.61 + x * 0.37),
            ),
        ].entries()) {
          const z = 0.024 * layer;
          const lens = oval(
            head,
            c,
            centre[0] + s * z * 0.43,
            centre[1] + z * 0.43,
            centre[2] + z,
            0.194 - 0.012 * layer,
            0.137 - 0.011 * layer,
            0.075 - 0.008 * layer,
            s * 0.119,
            22,
          );
          lens.rotation.y = s * 0.411;
          lens.rotation.x = -0.485;
        }
        const x = centre[0] + s * 0.036;
        cord(
          head,
          0xeaffff,
          [
            [x - 0.044, centre[1] + 0.042, centre[2] + 0.125],
            [x + 0.021, centre[1] + 0.107, centre[2] + 0.102],
          ],
          0.011,
        );
      }
    }
  }
  weld(head);
  return (time, emotion, look, tilt) => {
    const { hurt, guard, attack, winner, ko } = emotion;
    const blink =
      ko || hurt > 0.82
        ? 0.06
        : 1 - 0.95 * ease((sin(time * 2.34 + id * 2) - 0.984) / 0.016);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        eye = eyes[i];
      eye.scale.y = blink * (1 - 0.135 * attack - 0.18 * guard + 0.05 * winner);
      eye.rotation.z =
        s *
        ((fox || tiger ? 0.218 : cap || panda ? 0.133 : 0.103) +
          0.118 * attack +
          0.073 * guard -
          0.184 * winner);
      brows[i].rotation.z =
        s *
        ((bun ? 0.12 : fox || tiger ? 0.379 : 0.225) +
          0.18 * attack +
          0.116 * guard -
          0.42 * hurt -
          0.252 * winner);
      brows[i].position.y =
        (bun || bird ? 0.176 : fox || tiger ? 0.151 : 0.157) -
        0.026 * attack -
        0.011 * guard +
        0.028 * winner;
      if (ears[i]) {
        ears[i].rotation.z =
          -s *
          ((bun ? 0.28 : fox ? 0.345 : 0.277) +
            0.06 * sin(time * 3 + i) +
            0.19 * hurt +
            (bun && i ? 0.27 : 0));
        ears[i].rotation.x = 0.04 * look - 0.24 * attack + tilt;
      }
    }
    if (lips.userData.mouth) {
      let open = max(attack * 0.87, winner, hurt);
      lips.userData.mouth.visible = open > 0.07;
      lips.userData.mouth.scale.y = 0.25 + 0.95 * open;
    } else lips.position.y = -0.2 - 0.055 * attack;
  };
}
