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
  // Separate silhouettes behind the playable strip, including the three originals.
  if(id===0)for(let x=-12;x<=12;x+=3){
    cord(rail,post,[[x,.1,0],[x+.3,.74,0],[x+.74,1.04,0]],.046);
    for(let j=0;j<9;j++)oval(rail,j%2?0xff9fb5:0xffd2bf,x+.6+.38*Math.cos(j*2),1+.18*Math.sin(j*2),.1,.174,.145,.114,0,9);
  }
  if(id===1)for(let x=-16;x<=16;x++){
    const h=.9+Math.sin(x*3.43)*.7;
    box(finish(0x397a56),x,h*.5,.095,h);
    box(glow,x,h*.63,.11,.024);
    for(const d of [-1,1])oval(rail,0x80ac69,x+d*.166,h-.09,0,.235,.042,.052,d*.6);
  }
  if(id===2||id===8){
    for(let x=-12;x<=12;x+=2)for(const d of [-1,1])
      cord(rail,x%4?0xf38a68:0xf3b64e,[[x,.02,0],[x,.34,.02],[x+.23*d,.47,.04],[x+.34*d,.76,.03]],.059);
    for(let i=0;i<5;i++){
      const fish=group(base,0,1,-4);
      oval(fish,i%2?gold:light,0,0,0,.17,.065,.054);
      oval(fish,gold,-.19,.024,0,.072,.081,.022);
      weld(fish);
      sparks.push(t=>fish.position.set((t*.66+i*2.7)%14-7,1.04+.22*Math.sin(t*1.4+i*4),-4));
    }
  }
  if(id===4||id===6){
    for(let i=0;i<4;i++){
      const train=group(base,0,0,-5);
      mesh(train,new T.BoxGeometry(id===6?3:.56,.165,.22),metal,0,.85,0);
      mesh(train,new T.BoxGeometry(id===6?2.89:.15,.053,.26),glow,.05,.87,.021);
      sparks.push(t=>train.position.x=9-((t*(id===6?5.7:1.8)+i*4.5)%18));
    }
  }
  if(id===7||id===9){
    for(const x of [-4.3,4.3]){
      const falls=group(base,x,0,-4.5);
      for(let i=-2;i<3;i++){
        const stream=mesh(falls,new T.BoxGeometry(.106,1.8,.078),finish(id===7?0x874638:0x87dbea),i*.115,.89,0);
        sparks.push(t=>stream.scale.y=1+.084*Math.sin(t*4+i));
      }
    }
    if(id===9) for(const x of [-5.2,5.2]){
      box(metal,x,.55,.8,1.1,.6);
      oval(rail,body,x,1.47,0,.37,.48,.32);
      box(glow,x,1.49,.44,.068,.68);
    }
  }
  if(id===11){
    box(metal,0,1.26,3.2,1.24);
    for(let n=-7;n<=7;n++)box(n%2?glow:finish(gold),n*.185,1.26,.096,.67+.27*Math.cos(n),.3);
    for(let i=0;i<3;i++){
      const row=group(base,0,0,-4.1+i*.1);
      for(let n=-27;n<=27;n+=3){
        const x=n*.24+i*.24;
        oval(row,n%2?gold:body,x,.26,0,.15,.165,.129,0,9);
        oval(row,n%2?light:gold,x,.11,0,.16,.146,.13,0,8);
      }
      weld(row);sparks.push(t=>row.position.y=.16+.087*Math.sin(t*5+i));
    }
  }
  weld(rail);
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
  // ai11 机关主题装置：每张地图的机关在画面上有可辨识的动态表现。
  if (id >= 3) hazardDeco(base, id, [dark, body, gold, light, post], sparks);
  base.userData.animate=(t,g)=>{
    if(base.userData.mechanism)base.userData.mechanism.visible=!!g?.hazard;
    sparks.forEach(update=>update(t,g));
  };
}

// 机关视觉装置：随时间驱动的轻量装饰。玩法判定在 game.js，这里只做辨识性表现。
function hazardDeco(base, id, c, sparks) {
  const [dark, body, gold, light, post] = c;
  const deco = group(base, 0, 0, -1.5);
  const glow = finish(light, "light");
  const add = (geo, mat, x, y, z = 0) => mesh(deco, geo, mat, x, y, z);
  if (id === 3) {
    // 极光雪原：冰面反光条
    for (let n = -4; n <= 4; n++) {
      const s = add(new T.BoxGeometry(.72, .02, .07), glow, n * 1.15, .03);
      sparks.push(t => (s.scale.x = .7 + .5 * Math.abs(Math.sin(t * 1.1 + n))));
    }
  } else if (id === 4) {
    // 霓虹天台：中央加速带流动箭头
    for (let n = -3; n <= 3; n++) {
      const a = add(new T.ConeGeometry(.16, .42, 3), glow, n * 1.05, .18);
      a.rotation.z = -Math.PI / 2;
      sparks.push((t,g)=>{
        a.visible=(g?.tick||0)%240<150;
        a.position.x=n*.45+(t*1.4)%.39-.19;
      });
    }
  } else if (id === 5) {
    // 熔岩工坊：地面裂纹喷发预警
    for (let n = -3; n <= 3; n++) {
      const v = add(new T.ConeGeometry(.2, .5, 4), finish("#ff7a2a", "light"), n * 1.3, .25);
      v.position.x=n*.91;
      sparks.push((t,g)=>{
        const phase=(g?.tick||0)%300;
        v.visible=phase>=145 && phase<270;
        v.scale.y=phase>=210 ? 3.1 : .36+.18*Math.sin(t*15);
        v.position.y=v.scale.y*.25;
      });
    }
  } else if (id === 6) {
    // 星空列车：横向流动风线
    for (let n = -2; n <= 2; n++) {
      const w = add(new T.BoxGeometry(.9, .025, .025), glow, 0, .5 + n * .34);
      sparks.push(t => (w.position.x = ((t * 1.6 + n * 1.3) % 11) - 5.5));
    }
  } else if (id === 7) {
    // 糖果王国：弹跳软糖
    for (let n = -3; n <= 3; n++) {
      const j = add(new T.SphereGeometry(.18, 8, 6), finish(n % 2 ? "#ff8fbf" : "#ffe27a", "light"), n * .51, .2);
      sparks.push(t => (j.position.y = .2 + .16 * Math.abs(Math.sin(t * 2.2 + n))));
    }
  } else if (id === 8) {
    // 深海遗迹：低重力上浮气泡
    for (let n = -4; n <= 4; n++) {
      const b = add(new T.SphereGeometry(.09, 6, 5), glow, n * 1.05, 0);
      sparks.push(t => (b.position.y = .15 + ((t * .5 + n * .4) % 2.4)));
    }
  } else if (id === 9) {
    // 云端神殿：竖直上升气流
    for (let n = -2; n <= 2; n++) {
      const u = add(new T.ConeGeometry(.1, .6, 5), glow, n * 1.6, 0);
      sparks.push(t => (u.position.y = .4 + ((t * .8 + n * .5) % 2.2)));
    }
  } else if (id === 10) {
    // 萤火森林：中央增益光环
    const ring = add(new T.TorusGeometry(.9, .06, 8, 28), glow, 0, .12);
    ring.rotation.x = -Math.PI / 2;
    sparks.push((t,g) => { ring.visible=(g?.tick||0)%360<90;ring.rotation.z = t * .6; ring.scale.setScalar(.9 + .1 * Math.sin(t * 2)); });
  } else if (id === 11) {
    // 冠军竞技场：决胜聚光扫动
    for (const side of [-1, 1]) {
      const beam = add(new T.CylinderGeometry(.05, .5, 3.4, 8, 1, true), glow, side * 2.6, 1.7, -1);
      sparks.push(t => (beam.rotation.z = side * (.3 + .22 * Math.sin(t * .9))));
    }
  }
  // Animated meshes must keep their own transforms.
  base.userData.mechanism=deco;
}

export function retire(stage) {
  stage.traverse(o=>o.geometry?.dispose());
  const floor=stage.children[0];
  floor.material.map.dispose();
  floor.material.dispose();
}
