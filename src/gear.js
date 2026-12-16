import { color, oval, cord, weld, sin, cos, pi, abs, ease } from "./sculpt.js";
// Outer jacket, piping, palm leather, accent, soles
const kit = [
  [0x332757, 0xff9835, 0xf1502a, 0xffdd90, 0x331b38],
  [0x833560, 0xff739e, 0xe94782, 0xffdddf, 0x341e55],
  [0x143c42, 0x369476, 0x518959, 0xffbf42, 0x0c1925],
  [0x102237, 0x00aca9, 0x127b80, 0xffc638, 0x11122a],
  [0x9f203d, 0xffbb32, 0xef3132, 0xffeeab, 0x241437],
  [0x307bba, 0xc7e5ff, 0x4693de, 0xffaf23, 0x101b49],
  [0x113c58, 0x21dbc1, 0x038d98, 0xffbc33, 0x0c253e],
  [0x612978, 0xe4ae62, 0x763894, 0xffcf84, 0x131633],
];
const chalk = 0xfff0d8;
const knife = (x) => Math.sign(x) * abs(x) ** 0.68;
// Rounded boxes with a flatter striking face and a defined top plane.
function padded(p, c, x, y, z, w, h, d, a = 0, crown = 0) {
  return oval(p, c, x, y, z, w, h, d, a, 20, (v) => {
    const blend=crown===.12 ? .08 : .45;
    const shape=x=>x*(1-blend)+knife(x)*blend;
    v.z=shape(v.z)*(1+crown*v.x);
    v.y=shape(v.y)*(1+crown*v.x);
    if(crown!==.12)v.x=shape(v.x);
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
    r * 1.025,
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
    const line=(points,c=tag)=>cord(o,c,points.map(([x,y])=>[x*r,y*r,z*.974]),r*.043,9,5);
    if(id===5)for(let j=0;j<3;j++)line([[.44*cos(j*pi/3),.44*sin(j*pi/3)],[-.44*cos(j*pi/3),-.44*sin(j*pi/3)]],chalk);
    if(id===7)for(let j=-1;j<=1;j++)line([[-.35,j*.24-.15],[.08,j*.24],[.34,j*.24+.2]]);
    if(id===6)for(let j=0;j<2;j++)line([[-.41,j*.23-.11],[0,j*.23+.03],[.38,j*.23-.16]]);
    if(id===4)line([[-.42,0],[0,.21],[0,-.13],[.38,.05]]);
    if(id===1)for(let i=0;i<5;i++)oval(o,chalk,.055*sin(i*1.257),.055*cos(i*1.257),.966*z,.019,.041,.009,-i*1.257,10);
    if(id===3)line([[-.35,0],[.02,.32],[.32,.11],[.11,-.11],[0,.07]]);
  }
  weld(o);
}
export function shoe(o, id) {
  const [base, trim, glove, tag, sole] = kit[id];
  const toe = [0xff9343,0xffabc6,0x16493f,0x178a86,0xe34233,0x65aff0,0x148989,0x653680][id];
  padded(o, id===1 || id===5 ? chalk : sole, 0.028, -0.116, 0, 0.283, 0.053, 0.156);
  padded(o, chalk, 0.034, -0.068, 0, 0.284, 0.043, 0.158);
  padded(o, base, -0.024, 0.02, 0, 0.233, 0.127, 0.157, 0.14);
  padded(o, sole, -0.073, 0.123, 0, 0.162, 0.113, 0.161, -0.04);
  padded(o, base, -0.069, 0.207, 0, 0.13, 0.042, 0.119);
  padded(o, trim, -0.079, 0.172, 0, 0.169, 0.043, 0.169, -0.025);
  const patches=[0xff932b,0xff97bd,0xfbc54f,0x32aaa4,0xf4dbb5,0xd8f7ff,0x78dace,0xb48fff];
  const patch=patches[id];
  if(id===4 || id===1 || id===0){
    oval(o,patch,.099,.158,0,.02,.034,.041);
    for(let i=-1;i<=1;i++)oval(o,patch,.094,.202-.012*i*i,i*.04,.014,.014,.014);
  }else if(id===7){
    padded(o,0xeeb158,.099,.161,0,.02,.069,.069).rotation.x=.785;
    padded(o,patch,.116,.161,0,.013,.048,.048).rotation.x=.785;
  }else for(let j=0;j<3;j++)oval(o,patch,.098,.162,0,.015,.058,.009).rotation.x=pi*j/3;
  padded(o, toe, 0.145, -0.002, 0, 0.171, 0.085, 0.153, -0.06);
  if (id===2 || id===6 || id===7) {
    for (let k=-1;k<=1;k++)
      oval(o, id===6 ? trim : tag, .314-.027*k*k, .004, .074*k, .026,.039,.021);
  } else if (id===1) {
    for (const k of [-1,1]) oval(o, glove, .246,.076,k*.064,.036,.025,.075).rotation.y=.22*k;
    oval(o, chalk,.255,.086,0,.026,.028,.027);
  }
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
