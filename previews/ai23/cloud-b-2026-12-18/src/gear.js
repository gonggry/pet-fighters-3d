import * as T from "three";
import { material } from "./atelier.js";
import lofts, { segments as N } from "./blender-gear.js";

// Both hands/feet share one watertight Blender loft. Mirroring the object
// (not its UVs) keeps logos, thumb dimples and heel paint on the right side.
const cache = new Map();
function unpack(data) {
  if (cache.has(data)) return cache.get(data);
  const view = new DataView(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);
  const count = view.byteLength / 15, end = count - 2;
  const p = new Float32Array(count*3), uv = new Float32Array(count*2);
  const profile = new Float32Array(count*3), index = [];
  for (let i=0; i<count; i++) {
    const o=i*15;
    for(let j=0;j<3;j++) p[3*i+j]=view.getInt16(o+2*j,true)/16384;
    for(let j=0;j<2;j++){
      uv[2*i+j]=view.getUint16(o+6+2*j,true)/65535;
      profile[3*i+j]=view.getUint16(o+10+2*j,true)/65535;
    }
    profile[3*i+2]=view.getUint8(o+14)/255;
    if(i>=end)continue;
    const b=i%N===N-1?i-N+1:i+1;
    if(i<N) index.push(end,i,b);
    if(i+N<end) index.push(i,i+N,b+N,i,b+N,b);
    else index.push(end+1,b,i);
  }
  const g=new T.BufferGeometry();
  for(const [k,data,size] of [["position",p,3],["uv",uv,2],["profileUv",profile,3]])
    g.setAttribute(k,new T.BufferAttribute(data,size));
  g.setIndex(index);g.computeVertexNormals();
  cache.set(data,g);
  return g;
}
function stitch(parent,id,r,side,boot){
  const base=material(id), m=base.clone();
  m.onBeforeCompile=base.onBeforeCompile;
  m.roughness=boot?.62:.38;m.metalness=boot?.04:.07;
  const obj=new T.Mesh(unpack(lofts[id][+boot]),m);
  obj.name=boot?"sneaker":"boxing-glove";
  obj.castShadow=obj.receiveShadow=true;
  obj.scale.set(side*r,r,r);
  if(boot)obj.rotation.y=Math.PI/2;
  else obj.rotation.z=Math.PI/2;
  parent.add(obj);
}
export function glove(o,id,r,side){ stitch(o,id,r,-side,false); }
export function shoe(o,id,side){ stitch(o,id,1,side,true); }
