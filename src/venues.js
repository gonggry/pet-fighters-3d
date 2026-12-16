import * as T from "three";
import { group, mesh, oval, cord, finish, weld } from "./sculpt.js";
import a from "./art/sun.webp";
import b from "./art/moon.webp";
import c from "./art/sea.webp";
import d from "./art/aurora.webp";
import e from "./art/neon.webp";
import f from "./art/forge.webp";
import h from "./art/express.webp";
import i from "./art/candy.webp";
import j from "./art/ruins.webp";
import k from "./art/temple.webp";
import l from "./art/forest.webp";
import m from "./art/stadium.webp";

export const scenery = [a,b,c,d,e,f,h,i,j,k,l,m].map(path =>
  path.startsWith("./assets/") ? path + location.search : path
);
export const palettes = [
  ["#ae4d24","#dc8743","#ffce7a","#ffaca8","#d53a20"],
  ["#182953","#305475","#4ed1cc","#74ffef","#254774"],
  ["#7d3733","#c56043","#ffc259","#fbd16f","#982839"],
  ["#214577","#6fa7ce","#b9f8fa","#ccffff","#304c8d"],
  ["#23183d","#483574","#75f3ff","#ef61eb","#321853"],
  ["#32182a","#572c32","#ff9b36","#ff6921","#77362c"],
  ["#312855","#434674","#ffe4a1","#c4aaff","#402c6b"],
  ["#ae5785","#ffb7a7","#fff6ba","#92f6ff","#e24474"],
  ["#0f3451","#2b7582","#7ef4cb","#89dffc","#235180"],
  ["#a5773e","#e8cb8d","#f1ffc8","#b3ffec","#189788"],
  ["#132d3b","#255247","#a7ed87","#fff874","#4c3e2c"],
  ["#2a234a","#485095","#ffe176","#ffd853","#382063"]
];

// Decorative silhouettes stay beyond the last playable lane.
export function architecture(base,id) {
  const [dark,body,gold,light,post] = palettes[id];
  const rail=group(base,0,0,-4.62), glow=finish(light,"light"), metal=finish(dark);
  const box=(mat,x,y,w,h,z=.18)=>mesh(rail,new T.BoxGeometry(w,h,z),mat,x,y,mat===glow?.05:mat===metal?0:.025);
  const beam=(mat,y,s=.055)=>box(mat,0,y,36,s);
  const sparks=[];
  if(id===3) {
    for(let n=-32;n<=32;n++){
      const x=n*.43, h=.32+.51*(.5+.5*Math.cos(4.3*n))+(Math.abs(x)>4?.7:0);
      const shard=mesh(rail,new T.ConeGeometry(.43,h,5),finish(n%2?gold:body,"glass"),x,h*.5,0);
      shard.rotation.z=.25*Math.sin(n*3.4);
    }
  } else if([4,6,11].includes(id)) {
    beam(metal,.24,.48);beam(glow,.5);
    for(let n=-12;n<=12;n++){
      box(finish(gold),n*1.4,.25,.09,.42);
      if(id===4) for(let sign of [-1,1])
        box(glow,n*1.4+sign*.13,.25,.22,.06).rotation.z=sign*.62;
      if(id===6) box(finish("#ffa439","light"),n*1.4+.66,.25,.82,.16);
      if(id===11) for(let t=0;t<7;t++)
        box(t%2?glow:finish(gold),n*1.4+t*.16+.18,.16,.065,.1+Math.abs(Math.sin(n+t))*.22);
    }
    if(id===6) beam(finish(gold),.68);
  } else if(id===5) {
    beam(metal,.15,.3);beam(glow,.32,.045);
    for(let n=-22;n<=22;n++){
      box(finish(post),n*.63,.51,.39,.38,.12);
      box(finish(gold),n*.63,.51,.16,.35).rotation.z=-.5;
    }
  } else if(id===7 || id===10) {
    for(let n=-26;n<=26;n++){
      const x=n*.53, h=.19+Math.abs(Math.cos(n*7))*.28;
      if(id===7) oval(rail,n%2?gold:post,x,.02,0,.33,h,.3,0,9);
      else {
        oval(rail,body,x,.04,0,.44,h,.35,0,9);
        oval(rail,glow,x,h+.21,0,.038,.052,.04,0,8);
      }
    }
  } else if(id===8 || id===9) {
    beam(finish(post),.09,.18);
    if(id===9) beam(finish(gold),.38,.1);
    for(let n=-9;n<=9;n++){
      const x=n*1.63, h=id===8?.16+Math.abs(Math.sin(n*4))*.65:.61;
      box(finish(body),x,h*.5,.26,h,.33);
      box(finish(gold),x,h,.4,.105,.44);
      if(id===9) oval(rail,glow,x,h+.1,0,.11,.11,.11,0,8);
    }
  }
  if(id>=3) weld(rail);
  for(const side of [-1,1]){
    const edge=group(base,side*5.95,0,-3.4);
    if(id===5){
      const gear=mesh(edge,new T.TorusGeometry(.82,.15,8,24),finish(post),0,.75,0);
      for(let n=0;n<12;n++){
        const t=n*Math.PI/6;
        mesh(gear,new T.BoxGeometry(.27,.24,.27),finish(gold),.96*Math.cos(t),.96*Math.sin(t),0).rotation.z=t;
      }
      sparks.push(t=>gear.rotation.z=side*t*.36);
    }else{
      const height=id===11?2.06:1.43;
      cord(edge,dark,[[0,0,0],[0,height,0]],.087);
      const lamp=group(edge,0,height,0);
      if([0,1,9,10].includes(id)){
        oval(lamp,post,0,0,0,.23,.31,.23);
        oval(lamp,finish("#ffd977","light"),0,.02,0,.235,.21,.235);
        cord(lamp,gold,[[0,-.26,0],[0,-.54,0]],.03);
      } else {
        oval(lamp,glow,0,0,0,.15,.15,.15);
        mesh(lamp,new T.TorusGeometry(.32,.044,8,20),finish(gold));
      }
      sparks.push(t=>lamp.rotation.y=t*side*.75);
    }
  }
  base.userData.animate=t=>sparks.forEach(update=>update(t));
}

export function retire(stage) {
  stage.traverse(o=>o.geometry?.dispose());
  const floor=stage.children[0];
  floor.material.map.dispose();
  floor.material.dispose();
}
