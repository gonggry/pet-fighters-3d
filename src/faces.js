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
  // coat, accent, dark fabric, paws, iris, head width/height/depth, chest, leg length
  [
    0xd99250, 0xef5327, 0x283658, 0x6c3927, 0x8c431a, 0.662, 0.56, 0.585, 0.445,
    0.51,
  ],
  [
    0xfff1ef, 0xe34678, 0x593468, 0xfffbef, 0xcc4477, 0.576, 0.505, 0.52, 0.331,
    0.512,
  ],
  [
    0xfff0d7, 0x009e80, 0x122844, 0x202033, 0xc17c21, 0.724, 0.595, 0.585,
    0.564, 0.515,
  ],
  [
    0xff642a, 0x008a92, 0x1c2847, 0x43243a, 0x0697ae, 0.63, 0.535, 0.52, 0.355,
    0.59,
  ],
  [
    0xffa326, 0xde2841, 0x49324c, 0xfff3dc, 0x25a266, 0.64, 0.556, 0.55, 0.385,
    0.5,
  ],
  [
    0x204779, 0x299cfc, 0x162946, 0xf39625, 0x196fdd, 0.598, 0.545, 0.525,
    0.437, 0.4,
  ],
  [
    0x995235, 0x13bfb8, 0x27396c, 0x512c2c, 0x5c3428, 0.646, 0.52, 0.565, 0.36,
    0.534,
  ],
  [
    0xe5edff, 0x7550db, 0x222749, 0x384066, 0x546bea, 0.685, 0.571, 0.58, 0.491,
    0.56,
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
        ? -0.28 + 0.43 * a * a + 0.11 * cos(a * 8)
        : otter
          ? -0.09 - 0.1 * a
          : -0.37 + 0.15 * a + 0.17 * cos(a * 7);
      c.lerp(color(pale), ease((border - y) * 13) * front);
    }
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
            ((a - 0.455 + 0.12 * y) / 0.309) ** 2 -
            ((y + 0.07) / 0.424) ** 2) *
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
    v.x *= 1 - 0.14 * v.y + 0.034 * Math.exp(-((v.y + 0.28) ** 2) * 22);
    v.z *= 1 - 0.09 * v.y;
    v.y *= 1.03 - 0.032 * v.y * v.y;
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
        const H = fox ? 0.359 : 0.263;
        const earShape = (v) => {
          let a = 0.5 * (v.y + 1);
          v.x *= 1.49 - 1.12 * a;
          v.z *= 1.22 - 0.7 * a;
          v.z += v.y * 0.13;
          v.x += s * v.y * 0.09;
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
            color(fox ? 0x812d37 : 0xc4524d).lerp(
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
    if (fox || tiger) {
      for (let k = 0; k < 2; k++)
        tuft(
          head,
          pale,
          s * w * (0.886 - k * 0.099),
          -0.119 - 0.121 * k,
          0.106,
          0.127,
          0.243 - k * 0.044,
          0.157,
          -s * (1.05 + 0.81 * k),
          0.088 * s,
        );
    }
    const x = (cap ? 0.476 : bun ? 0.404 : 0.427) * w,
      y = cap ? 0.073 : 0.023;
    let z = d * Math.sqrt(1 - (x / w) ** 2 - (y / h) ** 2) - 0.011;
    const eye = group(head, s * x, y, z);
    eye.rotation.y = s * 0.407;
    eye.rotation.x = -0.106;
    const r = cap ? 0.092 : bun ? 0.124 : otter ? 0.11 : 0.119;
    oval(eye, black, 0, 0, 0, r * 1.09, r * 1.19, r * 0.54, 0, 22);
    oval(
      eye,
      finish(0xfff3dc),
      0,
      -0.008,
      0.008,
      r * 1.02,
      r * 1.071,
      r * 0.535,
      0,
      20,
    );
    oval(
      eye,
      (x, y) => color(iris).lerp(color(0x130f24), ease((y + 0.83) * 0.92)),
      -0.003 * s,
      -0.006,
      0.025,
      r * 0.86,
      r * 1.053,
      r * 0.51,
      0,
      24,
    );
    oval(
      eye,
      finish(0x181124, "glass"),
      -0.005 * s,
      0.01,
      0.052,
      r * 0.642,
      r * 0.781,
      r * 0.35,
      0,
      20,
    );
    oval(eye, sparkle, -0.017, 0.053, 0.09, 0.027, 0.027, 0.012);
    oval(eye, sparkle, 0.047, -0.034, 0.079, 0.012, 0.012, 0.008);
    if (bun || fox || cat)
      tuft(
        eye,
        ink,
        s * r * 0.868,
        0.071,
        0.009,
        0.021,
        0.061,
        0.021,
        -s * 0.95,
      );
    eyes.push(eye);
    weld(eye);
    const brow = group(head, s * x, 0.199, d * 0.807);
    brow.rotation.y = s * 0.436;
    oval(
      brow,
      panda ? 0xc2a89b : bun ? 0x9b4870 : cap || otter ? 0x63332a : ink,
      0,
      0,
      0.015,
      0.114,
      panda ? 0.038 : 0.03,
      0.038,
      0,
      16,
      (v) => {
        v.y -= 0.49 * v.x * v.x;
        v.y *= 1 - 0.24 * s * v.x;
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
    const long = cap ? 0.19 : fox ? 0.124 : 0.084;
    const muzzle = cap ? 0xa35d39 : pale;
    for (let s of [-1, 1]) {
      oval(
        head,
        muzzle,
        s * (cap ? 0.112 : 0.076),
        -0.16,
        d - 0.012,
        cap ? 0.218 : 0.167,
        cap ? 0.163 : 0.118,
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
    lips.position.z = d + long + 0.019;
    lips.position.y = cap ? -0.222 : -0.193;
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
        d + long + 0.021,
        fox ? 0.095 : 0.08,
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
        d + long + 0.076,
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
          [s * 0.057, -0.029, 0],
          [s * 0.114, 0.004, -0.019],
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
      eye.rotation.z = s * (0.07 + 0.138 * attack + 0.044 * guard);
      brows[i].rotation.z =
        s * (0.14 + 0.31 * attack + 0.19 * guard - 0.34 * hurt - 0.25 * winner);
      brows[i].position.y =
        0.211 - 0.033 * attack - 0.021 * guard + 0.019 * winner;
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
