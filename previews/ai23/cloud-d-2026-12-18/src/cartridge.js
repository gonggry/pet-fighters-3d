import * as T from "three";
import { inflateSync } from "three/examples/jsm/libs/fflate.module.js";
import roster from "./roster21.js";
import {isNative,audit} from "./native-only/pins.js";

const cache=[];
export const isRebuilt = id=>!!roster[id];

// One immutable decoded template per character. Instances own geometry handles
// and material state so mirror matches and retiring a player are independent.
export function meshes(id) {
  if(isNative(id)){audit("legacy-refused",{role:id,phase:"decode"});throw Error("native-only: forbidden legacy geometry "+id);}
  audit("legacy-decode",{role:id});
  if(!cache[id])cache[id]=unpack(id);
  const parts={};
  for (const [name,source] of Object.entries(cache[id])) {
    const g=new T.BufferGeometry();
    for(const [key,attr] of Object.entries(source.attributes))
      g.setAttribute(key,key==="position" ? attr.clone() : attr);
    g.setIndex(source.index);
    parts[name]=g;
  }
  return parts;
}
function unpack(id) {
  const [table,encoded]=roster[id];
  const str=atob(encoded), bytes=new Uint8Array(str.length);
  for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
  const data=inflateSync(bytes),parts={};
  let cursor=0;
  function plane(out,stride,j,scale,wide=scale>255,signed=false) {
    const n=out.length/stride;
    let value=0;
    for(let i=0,k=j;i<n;i++,k+=stride){
      value=(value+data[cursor+i]+(wide?data[cursor+n+i]<<8:0))&(wide?65535:255);
      out[k]=(signed?(wide?value<<16>>16:value<<24>>24):value)/scale;
    }
    cursor+=n*(wide?2:1);
  }
  for(const [slot,n,count,tint] of table) {
    const g=new T.BufferGeometry();
    const p=new Float32Array(n*3),uv=new Float32Array(n*2),side=new Float32Array(n*3);
    const normal=new Float32Array(n*3),rgb=new Float32Array(n*3),index=new Uint16Array(count);
    for(let j=0;j<3;j++)plane(p,3,j,8192,true,true);
    for(let j=0;j<2;j++)plane(uv,2,j,65535);
    for(let j=0;j<2;j++)plane(side,3,j,65535);
    plane(side,3,2,255);
    for(let j=0;j<3;j++)plane(normal,3,j,127,false,true);
    if(tint)for(let j=0;j<3;j++)plane(rgb,3,j,127);
    else rgb.fill(1);
    for(let j=0;j<3;j++)plane(index,3,j,1,true);
    for(const [key,array,size] of [["position",p,3],["uv",uv,2],["normal",normal,3],["profileUv",side,3],["color",rgb,3]])
      g.setAttribute(key,new T.BufferAttribute(array,size));
    g.setIndex(new T.BufferAttribute(index,1));
    g.normalizeNormals();
    parts[slot]=g;
  }
  if(cursor!==data.length)throw Error("Invalid rig data: "+id);
  return parts;
}
