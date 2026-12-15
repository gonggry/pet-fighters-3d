import * as T from "three";
import { cloth } from "./sculpt.js";
const { cos, sin, PI, sqrt, abs, exp, min, max } = Math;
const clamp = (x) => min(1, max(0, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const skin = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.93,
  side: T.DoubleSide,
});
skin.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
 float edge=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
 outgoingLight=outgoingLight*.81+diffuseColor.rgb*vec3(.27,.205,.143)+edge*vec3(.21,.116,.046);
 #include <opaque_fragment>
 `,
  );
};
// The broad muzzle and cranium form a single surface. Sample their smooth union
// radially from inside the overlap to preserve the profile through head turns.
function field(x, y, z) {
  const a =
    (Math.hypot(x / 0.752, (y - 0.022) / 0.698, (z + 0.039) / 0.688) - 1) *
    0.698;
  const b =
    (Math.hypot(x / 0.667, (y + 0.189) / 0.448, (z - 0.526) / 0.536) - 1) *
    0.532;
  return min(a, b) - 0.048 * max(0, 1 - abs(a - b) / 0.192) ** 2;
}
function surface(x, y) {
  let lo = 0.31,
    hi = 1.24;
  for (let j = 0; j < 17; j++) {
    let mid = (lo + hi) / 2;
    if (field(x, y, mid) > 0) hi = mid;
    else lo = mid;
  }
  return lo;
}
function eye(parent, side, girl) {
  const c = new T.Group();
  const x = 0.297 * side,
    y = 0.302,
    z = surface(x, y);
  parent.add(c);
  c.position.set(x, y, z);
  const geo = new T.PlaneGeometry(0.233, 0.244, 40, 38);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let a = pos.getX(i),
      b = pos.getY(i);
    let xx = a * 0.878,
      zz = -side * 0.48 * a,
      lo = -0.25,
      hi = 0.35;
    for (let k = 0; k < 14; k++) {
      let r = (lo + hi) * 0.5;
      if (field(x + xx + r * side * 0.48, y + b, z + zz + r * 0.878) > 0)
        hi = r;
      else lo = r;
    }
    const r =
      lo + 0.005 + 0.015 * max(0, 1 - (a / 0.114) ** 2 - (b / 0.13) ** 2);
    pos.setXYZ(i, xx + r * side * 0.48, b, zz + r * 0.878);
  }
  geo.computeVertexNormals();
  const uniform = {
    blink: { value: 1 },
    slant: { value: 0 },
    side: { value: side },
    gaze: { value: 0 },
    girl: { value: girl ? 1 : 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms: uniform,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float blink,slant,side,gaze,girl;
 void main(){
  vec2 p=(v-.5)*2.;
  float h=.748+.064*girl;
  float u=p.x/.88;
  float shape=sqrt(max(0.,1.-u*u));
  float up=shape*h*(blink*1.7-.7)-.32*slant+slant*(u*side*.39);
  float down=-.43*shape*blink+.025;
  float d=max(abs(u)-1.,max(p.y-up,down-p.y));
  float lid=abs(p.y-up);
  vec2 q=(p-vec2(-side*.05+gaze,.022))/vec2(.59,.572);
  float r=length(q);
  vec3 col=mix(vec3(.98,.97,.93),vec3(.49,.46,.45),smoothstep(.10,.82,p.y));
  col=mix(col,vec3(.086,.063,.055),1.-smoothstep(.97,1.015,r));
  col=mix(col,vec3(.014,.012,.019),1.-smoothstep(.71,.76,r));
  col=mix(col,vec3(1.),1.-smoothstep(.143,.197,length(q-vec2(-.26,.3))));
  col=mix(col,vec3(.14,.042,.009),1.-smoothstep(.011,.069,lid));
  if(blink<.16){d=max(abs(u)-.82,abs(p.y+.096*(1.-u*u))-.049);col=vec3(.15,.051,.012);}
  gl_FragColor=vec4(col,1.-smoothstep(.0,.034,d));
  #include <colorspace_fragment>
 }`,
  });
  const m = new T.Mesh(geo, mat);
  m.renderOrder = 1;
  c.add(m);
  return uniform;
}
export function capy(head, trunk, girl, color) {
  const base = new T.Color(color),
    snout = new T.Color(girl ? 0xff9b19 : 0xff8a0b);
  cloth(
    head,
    (a, v) => {
      const b = (v - 0.5) * PI,
        dx = sin(a) * cos(b),
        dy = sin(b),
        dz = cos(a) * cos(b);
      let lo = 0,
        hi = 1.5;
      for (let n = 0; n < 18; n++) {
        const r = (lo + hi) / 2;
        if (field(dx * r, dy * r, dz * r + 0.25) > 0) hi = r;
        else lo = r;
      }
      const x = lo * dx,
        y = lo * dy,
        z = lo * dz + 0.25;
      let col = base
        .clone()
        .lerp(snout, smooth((z - 0.468) * 2.6) * smooth((0.31 - y) * 6.32));
      col.multiplyScalar(
        1 -
          0.165 *
            exp(-(((abs(x) - 0.32) / 0.142) ** 2 + ((y - 0.31) / 0.127) ** 2)) *
            clamp(z * 2),
      );
      if (girl)
        col.lerp(
          new T.Color(0xff8565),
          0.54 *
            exp(
              -(((abs(x) - 0.558) / 0.147) ** 2 + ((y - 0.097) / 0.082) ** 2),
            ) *
            clamp(z * 2),
        );
      return [x, y, z, col];
    },
    168,
    114,
    skin,
  );
  const pupils = [eye(head, -1, girl), eye(head, 1, girl)];
  const smileGeo = new T.PlaneGeometry(0.493, 0.257, 48, 32);
  const v = smileGeo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    let x = v.getX(i),
      y = v.getY(i) - 0.358;
    v.setXYZ(i, x, y, surface(x, y) + 0.004);
  }
  const mouth = new T.ShaderMaterial({
    uniforms: { open: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float open;
 void main(){
 vec2 p=(v-.5)*2.;
 float x=p.x/(.574+open*.288);
 float a=p.y-.153*x*x;
 float d=x*x+pow(abs(a)/(.064+open*.74),2.);
 vec3 color=vec3(.153,.039,.021);
 if(open>.25&&a>.206&&abs(x)<.32&&a>.18+.435*x*x)color=vec3(1.,.94,.78);
 if(open>.25&&a<-.318-.79*x*x)color=vec3(.77,.157,.103);
 gl_FragColor=vec4(color,(1.-smoothstep(.82,1.08,d))*(.66+.34*open));
 #include <colorspace_fragment>
 }`,
  });
  head.add(new T.Mesh(smileGeo, mouth));
  for (const s of [-1, 1]) {
    cloth(
      head,
      (a, v) => {
        const q = PI * (v - 0.5),
          r = cos(q),
          ax = 0.111 * r * sin(a),
          ay = 0.149 * sin(q);
        const center =
          exp(-((ax / 0.072) ** 2 + ((ay - 0.009) / 0.1) ** 2)) *
          max(0, cos(a));
        return [
          s * ((girl ? 0.597 : 0.584) + ay * 0.766) + ax * 0.65,
          0.461 + ay * 0.66 - s * ax * 0.766,
          (girl ? 0.408 : 0.03) + 0.075 * r * cos(a) - 0.047 * center,
          base.clone().lerp(snout, center * 0.9),
        ];
      },
      38,
      28,
      skin,
    );
  }
  if (!girl) {
    cloth(
      trunk,
      (a, v) => {
        let b = (v - 0.5) * PI,
          h = sin(b),
          r = cos(b) ** 0.66 * (0.589 - 0.133 * h);
        return [
          r * sin(a),
          0.068 + 0.656 * h,
          r * 0.865 * cos(a),
          base.clone().multiplyScalar(0.99 - 0.38 * smooth((v - 0.48) * 3.05)),
        ];
      },
      80,
      46,
      skin,
    );
    cloth(
      trunk,
      (a, v) => {
        let b = (v - 0.5) * PI,
          h = sin(b),
          r = 0.625 * cos(b) ** 0.58;
        return [
          r * sin(a),
          -0.31 + 0.306 * h,
          r * 0.87 * cos(a),
          new T.Color(0xfa842b),
        ];
      },
      76,
      32,
      skin,
    );
  }
  return (time, menu, hurt, attack, win, ko, guard, dir) => {
    let blink = ko
      ? 0
      : smooth((0.998 - sin(time * 1.97 + (girl ? 1.74 : 0))) * 24);
    for (let u of pupils) {
      u.blink.value = hurt ? 0 : blink;
      u.slant.value = menu
        ? girl
          ? 0.09
          : 0.19
        : win
          ? 0
          : attack || guard
            ? 1
            : 0.536;
      u.gaze.value = dir * (menu ? 0.045 : 0.081);
    }
    mouth.uniforms.open.value = win ? 0.88 : hurt ? 0.6 : attack ? 0.69 : 0;
  };
}
