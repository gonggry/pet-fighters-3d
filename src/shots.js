import * as T from "three";
import {
  oval,
  ring,
  group,
  cord,
  weld,
  tuft,
  pi,
  mesh,
  paint,
} from "./sculpt.js";

// Shared projectile prototypes. A pool clones only transforms, keeping the GPU data shared.
export function projectile(id) {
  const g = group(),
    honey = 0xffb422,
    white = 0xfffcec;
  if (id === 0) {
    oval(g, 0xff680c, 0, 0, 0, 0.225, 0.201, 0.219);
    tuft(g, 0x65c91b, 0.052, 0.213, 0.031, 0.062, 0.118, 0.04, -1.16);
    oval(g, 0xffd858, -0.077, 0.082, 0.179, 0.057, 0.031, 0.027, 0.49);
  } else if (id === 1) {
    for (let i = 0; i < 5; i++) {
      const a = (2 * pi * i) / 5;
      const x = -Math.sin(a) * 0.159,
        y = Math.cos(a) * 0.159;
      oval(g, 0xff69ae, x, y, 0, 0.085, 0.133, 0.054, a);
      oval(g, 0xffcecf, x * 0.84, y * 0.84, 0.027, 0.049, 0.077, 0.042, a);
    }
    oval(g, honey, 0, 0, 0.061, 0.09, 0.09, 0.064);
  } else if (id === 2) {
    // Jade spiral with bamboo leaves.
    const yin = 0x164b41,
      yang = 0x8affc5;
    oval(g, yin, 0, 0, 0, 0.239, 0.239, 0.033);
    mesh(
      g,
      paint(new T.CircleGeometry(0.235, 28, pi * 0.5, pi), yang),
      g.children[0].material,
      0,
      0,
      0.038,
    );
    for (const s of [-1, 1]) {
      oval(g, s === 1 ? yang : yin, 0, s * 0.117, 0.046, 0.117, 0.117, 0.023);
      oval(g, s === 1 ? yin : yang, 0, s * 0.117, 0.069, 0.042, 0.042, 0.01);
      tuft(g, 0x51f277, s * 0.275, 0, 0.015, 0.043, 0.172, 0.026, s * -0.27);
    }
  } else if (id === 3) {
    for (const s of [-1, 1])
      tuft(
        g,
        0xff3d28,
        -0.054,
        s * 0.073,
        0,
        0.123,
        0.31,
        0.096,
        1.47 + s * 0.24,
      );
    oval(g, 0xff8209, 0.063, 0, 0.033, 0.185, 0.187, 0.16);
    tuft(g, 0xffea58, 0.011, -0.015, 0.166, 0.112, 0.229, 0.089, 1.3);
    oval(g, white, 0.062, 0.015, 0.244, 0.076, 0.067, 0.045);
  } else if (id === 4) {
    oval(g, honey, 0, 0, 0, 0.201, 0.208, 0.201);
    ring(g, 0xed6423, 0, 0.012, 0, 0.201, 0.025);
    ring(g, honey, 0, 0.225, 0, 0.056, 0.024).rotation.x = pi / 2;
    oval(g, 0x683125, 0, -0.085, 0.182, 0.044, 0.044, 0.02);
    cord(
      g,
      0x683125,
      [
        [0, -0.078, 0.178],
        [0, -0.168, 0.118],
        [0, -0.204, 0.01],
      ],
      0.011,
    );
    oval(g, white, -0.065, 0.1, 0.16, 0.046, 0.024, 0.012, 0.66);
  } else if (id === 5) {
    oval(g, 0x8be0ff, 0, 0, 0, 0.207, 0.207, 0.207);
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      oval(g, white, 0, 0, 0.211, 0.019, 0.242, 0.017, a);
      oval(
        g,
        white,
        Math.cos(a) * 0.237,
        Math.sin(a) * 0.237,
        0,
        0.029,
        0.029,
        0.027,
      );
    }
  } else if (id === 6) {
    for (const s of [-1, 1]) {
      oval(
        g,
        s === 1 ? 0x0691f8 : 0x0ddfcf,
        0,
        s * 0.077,
        0,
        0.197,
        0.149,
        0.163,
        0.57,
      );
      tuft(
        g,
        0x7cffff,
        s * 0.145,
        -s * 0.104,
        0,
        0.069,
        0.185,
        0.107,
        s * 0.93,
      );
      oval(g, white, s * 0.097, s * 0.124, 0.15, 0.057, 0.031, 0.031, 0.68);
      oval(g, 0x51f7ff, s * 0.234, s * 0.17, 0, 0.047, 0.047, 0.05);
    }
  } else {
    for (const s of [-1, 0, 1]) {
      const x = s === 0 ? 0.084 : -0.021;
      cord(
        g,
        0x7845fb,
        [
          [x - 0.156, 0.294 + s * 0.058, 0],
          [x, 0.176 + s * 0.07, 0],
          [x + 0.131, s * 0.076, 0],
          [x, -0.173 + s * 0.066, 0],
          [x - 0.156, -0.27 + s * 0.058, 0],
        ],
        0.032,
      );
      cord(
        g,
        white,
        [
          [x - 0.098, 0.244 + s * 0.058, 0.029],
          [x + 0.125, s * 0.076, 0.029],
          [x - 0.098, -0.237 + s * 0.058, 0.029],
        ],
        0.014,
      );
    }
  }
  weld(g);
  return g;
}
