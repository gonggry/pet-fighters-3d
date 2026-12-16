import * as T from "three";
import {group,oval,cord,tuft,weld} from "./sculpt.js";

// Front/back landmarks in the two 1024×1536 turnaround sheets. Each ring
// defines height, projected half width, depth and centre offset in texels.
import { expressions, groom } from "./expression.js";
const charts=[
 [197,833,102, .00748, [[46,5,9],[49,36,41],[57,54,61],[78,68,70],[108,79,80],[132,85,80],[147,74,71],[159,47,51],[164,3,9]]],
 [185,840,497, .00784, [[452,5,7],[454,20,32],[466,37,42],[483,52,49],[505,58,51],[522,54,46],[534,36,35],[541,5,8]]],
 [191,838,839,.00756,[[791,6,9],[796,33,39],[810,48,52],[833,63,65],[856,73,73],[875,59,61],[886,32,44],[893,5,8]]],
 [162,834,1232,.0082,[[1180,4,9],[1185,35,37],[1200,49,51],[1230,57,55],[1244,68,56],[1255,63,54],[1271,35,42],[1276,5,8]]],
 [196,829,94,.00743,[[31,6,9],[33,30,36],[47,57,59],[70,74,68],[101,81,73],[113,88,72],[130,72,61],[143,48,49],[148,4,6]]],
 [196,829,467,.00755,[[396,6,9],[401,38,43],[426,62,63],[460,76,73],[490,83,76],[508,79,74],[522,58,62],[533,6,8]]],
 [198,834,817,.00743,[[757,6,10],[761,24,32],[767,36,43],[781,51,57],[816,64,65],[839,69,65],[857,59,58],[873,42,41],[884,6,9]]],
 [199,831,1185,.00755,[[1130,7,12],[1132,24,34],[1138,37,49],[1158,61,63],[1183,69,71],[1203,72,73],[1221,62,62],[1233,36,44],[1236,6,10]]],
];
const fabrics=[];
export async function loadCoats(paths){
 await Promise.all(paths.map(async(path,i)=>{
  const texture=await new T.TextureLoader().loadAsync(path);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  fabrics[i]=texture;
 }));
}
const materials=[];
export function material(id){
 const map=fabrics[id>>2];
 if(materials[id>>2])return materials[id>>2];
 const m=new T.MeshStandardMaterial({map:map||null,emissiveMap:map||null,emissive:0xffffff,emissiveIntensity:.62,roughness:.82,color:0x888888,side:T.DoubleSide});
 m.onBeforeCompile=shader=>{
   shader.vertexShader="attribute vec3 profileUv; varying vec3 seam;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nseam=profileUv;");
   shader.fragmentShader="varying vec3 seam;\n"+shader.fragmentShader
     .replace("#include <map_fragment>","#ifdef USE_MAP\n diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,seam.xy),seam.z);\n#endif")
     .replace("#include <emissivemap_fragment>","#ifdef USE_EMISSIVEMAP\n totalEmissiveRadiance*=mix(texture2D(emissiveMap,vEmissiveMapUv).rgb,texture2D(emissiveMap,seam.xy).rgb,seam.z);\n#endif");
 };
 return materials[id>>2]=m;
}
// Continuous solid cross sections; each half uses its own UV island.
function volume(parent,id,rows,cx,bx,cy,scale,nose=false) {
 const pos=[],uv=[],profileUv=[],idx=[],N=nose?48:24;
 const profile=[];
 for(let i=0;i<rows.length-1;i++){
  const r=rows[i],next=rows[i+1];
  const steps=nose?6:3;
  for(let j=0;j<steps;j++)profile.push(r.map((a,k)=>T.MathUtils.lerp(a,next[k],j/steps)));
 }
 profile.push(rows.at(-1));
 for(const sign of [1,-1]){
  const start=pos.length/3;
  for(let i=0;i<profile.length;i++){
   const [y,w,d,dx=0]=profile[i];
   const pole=i===0||i===profile.length-1;
   for(let j=0;j<=N;j++){
    const theta=(j/N-.5)*Math.PI, u=Math.sin(theta),v=Math.cos(theta);
    const x=w*u+dx;
    let z=sign*d*v;
    if(nose && sign>0){
      const snout=[29,9,14,24,13,20,16,17][id];
      z+=snout*Math.exp(-((x/(id===0?36:22))**2+((y-cy-16)/18)**2))*v;
      const eyeX=[54,27,31,29,34,29,30,28][id];
      z+=4*Math.exp(-(((Math.abs(x)-eyeX)/13)**2+((y-cy+7)/10)**2))*v;
    }
    pos.push((pole?dx:x)*scale,(cy-y)*scale,(pole?0:z)*scale);
    const back=[829,844,838,818,829,828,844,835][id];
    let px=sign>0?cx+x*.964:back-x*(id===3?.75:.89);
    // Sample the adjacent fabric under the joint, leaving the tail to the rig.
    if(sign<0 && !nose && !dx && (id===4 && y>207 || id===7 && y>1358 || id===3 && y>1350 || id===6 && y>982)){
      const offset=id===3?29:id===6?38:32;
      px=back-Math.sign(x||1)*Math.min(w*.77,offset+Math.abs(x)*.28);
    }
    const py=sign<0&&id===6&&nose?y+14:nose?Math.max(y,rows[0][0]+5):y;
    uv.push(px/1024,1-py/1536);
    const side=[506,516,509,515,501,520,534,528][id];
    const seam=1-T.MathUtils.smoothstep(v,.10,id===0 ? .43 : .63);
    if(nose) profileUv.push((side+z*.79)/1024,1-(y+(id===6?10:1))/1536,seam);
    else profileUv.push((cx+x*.84)/1024,1-y/1536,1-T.MathUtils.smoothstep(v,.06,.48));
    if(j<N && i<profile.length-1){
      const a=start+i*(N+1)+j,b=a+N+1;
      if(sign>0)idx.push(a,b,a+1,b,b+1,a+1);
      else idx.push(a,a+1,b,b,a+1,b+1);
    }
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
 geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 geo.setAttribute("profileUv",new T.Float32BufferAttribute(profileUv,3));
 geo.setIndex(idx);geo.computeVertexNormals();
 const o=new T.Mesh(geo,material(id));o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
const ears=[
 [[40,2,3,53],[45,9,7,55],[58,13,10,53],[72,6,4,48]],
 [[371,2,2,40],[387,10,8,39],[412,16,11,34],[444,13,10,28],[467,9,7,23]],
 [[781,2,4,52],[788,14,11,53],[807,17,13,55],[824,8,8,49]],
 [[1152,2,2,57],[1168,10,7,51],[1191,20,13,44],[1216,22,14,36]],
 [[13,2,3,65],[23,12,7,63],[45,20,15,57],[68,19,10,54]],
 null,
 [[800,3,4,62],[805,10,9,65],[816,11,10,66],[824,6,6,62]],
 [[1121,2,3,53],[1133,12,9,51],[1146,15,12,48],[1163,6,7,46]]
];
export function face(id,head){
 const [cx,bx,cy,s,rows]=charts[id];
 const skull=volume(head,id,rows,cx,bx,cy,s,true), tips=[];
 // Small raised details break up the skyline and catch the arena rim light.
 const detail=group(head);
 const emote=expressions(skull,id,cx,s);
 groom(skull,id);
 for(const side of [-1,1]){
  if(ears[id]){
   const path=id===1 && side===1?[[414,4,4,40],[419,14,10,42],[435,29,13,50],[447,33,11,52],[457,34,6,52],[461,6,4,26]]:ears[id];
   const ear=volume(head,id,path.map(([y,w,d,x])=>[y,w,d,x*side]),cx,bx,cy,s);
   ear.position.z=-.038;tips.push(ear);
  }
  if(id===7){
    for(let j=0;j<3;j++){
      const lock=tuft(detail,j===1?0xe3cde0:0xf5e6f4,side*(.078+j*.103),-.035-j*.093,-.409+j*.043,.146,.39,.141,side*(2.94-.13*j),.46*side);
      lock.rotation.x=-.36;
    }
    for(let j=0;j<4;j++){
      const x=side*(.31+j*.053);
      tuft(detail,j%2?0xeadbea:0xffecfa,x,.04-.064*j,-.302,.14,.315,.181,-side*(2.45+.07*j),.44*side);
    }
    tuft(detail,0xffebca,side*.112,-.222,.55,.025,.066,.033,Math.PI);
  }
  if(id===7 || id===3){
   for(let k=0;k<(id===7?5:2);k++){
    tuft(detail,id===7?(k%2?0xdacfe3:0xffedf6):0xffe0bd,side*(id===7?.46: .36),.04-k*.088,-.085,.101,id===7?.261:.163,.129,-side*(1.79+k*.183),.6*side);
   }
  }
  if(id===4||id===6||id===0) for(let j=0;j<3;j++)cord(detail,id===0?0x73422e:0xfff4dc,
   [[side*.21,-.15+j*.04,.49],[side*.427,-.132+j*.044,.419],[side*.69,-.19+j*.077,.32]],.0045);
 }
 if(id===0){
   for(let i=0;i<14;i++){
     const a=i*Math.PI/7;
     oval(detail,0xff8a1f,.135*Math.sin(a),.507,.119*Math.cos(a),.048,.119,.05,0,12);
   }
   oval(detail,0xff8115,0,.507,0,.19,.133,.168,0,32);
   tuft(detail,0x669526,.139,.627,0,.049,.155,.044,-1.82);
   cord(detail,0x5a7726,[[0,.59,.01],[.01,.66,0],[-.023,.69,0]],.015);
 }
 if(id===1){
  for(let i=0;i<5;i++)oval(detail,0xff8da6,-.357+.102*Math.sin(i*1.257),.235+.102*Math.cos(i*1.257),.245,.068,.101,.042,-i*1.257);
  oval(detail,0xffbd59,-.357,.235,.289,.05,.052,.03);
  for(const x of [-.47,-.525]){
   cord(detail,0xe04775,[[-.37,.235,.231],[x,.09,.194],[x,-.113,.179]],.008);
   oval(detail,0xff5781,x,-.12,.179,.026,.039,.026);
  }
 }
 if(id===5 || id===6) {
   const lens=group(head);
   for(const side of [-1,1]){
    const x=side*(id===5?.232:.153),y=id===5?.365:.393;
    const frame=group(lens,x,y,id===5?.343:.303);
    frame.rotation.set(-.68,side*.21,-side*(id===5?.32:.14));
    oval(frame,id===5?0xda9e54:0x4bc9c8,0,0,0,.214,.147,.051);
    oval(frame,(x,y)=>new T.Color(id===5?0x192951:0x49365d).lerp(new T.Color(0x8ce3fa),.5-.37*y+.11*x),0,0,.031,.181,.119,.042);
    oval(frame,0xfcfdff,-.073,.037,.07,.048,.013,.008,.27);
    weld(frame);
   }
 }
 if(id===5)tuft(detail,0x303258,-.043,.532,0,.079,.146,.072,.878);
 if(id===6){
  cord(detail,0x1a7583,[[.397,.02,.098],[.558,.135,.042],[.527,.47,.014],[.455,.565,0]],.049,20,12);
  for(const y of [.141,.498,.563])oval(detail,0xffc964,y<.3?.552:.46,y,.034,.061,.038,.063);
 }
 if(id===1){
   oval(detail,0xffefd9,.46,.41,-.053,.122,.256,.084,.99);
   oval(detail,0xffeced,.216,.421,-.042,.091,.238,.082,-.42);
 }
 weld(detail);
 return (t,{attack,hurt,winner,guard,ko})=>{
  emote(t,hurt,guard,attack,winner,ko);
  for(let i=0;i<tips.length;i++)tips[i].rotation.z=(i?1:-1)*(.025*Math.sin(t*3+id)+hurt*.09-attack*.025);
  skull.scale.y =1-.033*hurt+.014*winner;
 };
}
const outfits=[
 [213,[[138,34,28],[158,64,53],[198,80,62],[248,87,71],[277,80,62],[301,56,45],[305,5,5]]],
 [610,[[534,20,22],[559,36,34],[608,38,32],[651,49,46],[678,48,42],[684,6,6]]],
 [964,[[867,54,49],[891,81,64],[939,89,73],[985,94,78],[1010,88,73],[1048,94,74],[1074,73,62],[1077,6,8]]],
 [1351,[[1255,32,26],[1282,44,36],[1333,39,34],[1371,50,42],[1416,60,45],[1443,42,31],[1445,5,7]]],
 [210,[[130,43,32],[152,56,48],[196,58,48],[217,57,48],[267,73,53],[279,48,41],[282,5,5]]],
 [593,[[503,54,46],[528,74,64],[573,69,60],[610,77,64],[643,68,52],[663,34,30],[665,6,8]]],
 [946,[[866,34,31],[887,48,46],[921,56,49],[967,62,59],[1002,61,54],[1026,45,35],[1030,5,6]]],
 [1323,[[1219,44,42],[1242,75,59],[1288,67,54],[1337,59,45],[1387,75,61],[1424,53,43],[1427,5,5]]],
];
export function jacket(id,o){
 const [cx,bx]=charts[id], [y,rows]=outfits[id];
 const scale=[.007,.00723,.00594,.00565,.007,.00696,.00655,.00597][id];
 const body=volume(o,id,rows,cx,bx,y,scale);
 body.material=body.material.clone(); body.material.onBeforeCompile=material(id).onBeforeCompile;
 body.userData.mobile=true;body.name="jacket";
 if(id===3){
   oval(o,0x107e80,0,.422,0,.372,.123,.33,.12);
   oval(o,0x179798,0,.37,0,.359,.095,.341,-.11);
 }
 if(id===1){
   for(const side of [-1,1]){
     oval(o,0xd65177,side*.111,.023,.267,.129,.065,.039,side*.33);
     cord(o,0xf28da0,[[0,.032,.303],[side*.118,.053,.311],[side*.184,.066,.288]],.009);
   }
   oval(o,0xff8ca7,0,.024,.305,.054,.067,.039);
 }
 if(id===5)for(let j=0;j<32;j++)oval(o,0xfaf1ed,.53*Math.sin(j*.19635),.448,.41*Math.cos(j*.19635),.096,.088,.085,0,10);
 if(id===4){
    oval(o,0xedb64d,0,.303,.39,.11,.11,.101);
    oval(o,0x422335,0,.283,.488,.022,.023,.012);
    cord(o,0x562632,[[0,.29,.49],[0,.247,.48],[0,.217,.453]],.007);
 }
 if(id===6)for(let j=-3;j<=3;j++)oval(o,0xffcc8d,j*.031,.186-j*j*.006,.34,.031,.105,.047,-j*.216);
 for(const side of [-1,1]){
   if(id===2||id===7)continue;
   const color=[0xffd4a7,0x873965,0,0xe06228,0xb42f3d,0x4a8fcc,0x196471][id];
   const x=[.447,.28,0,.297,.348,.402,.31][id]*side;
   oval(o,color,x,.205,0,.159,.19,.167,side*.53);
   if(id!==6 && id!==3)oval(o,id===0?0x492348:0xffe8d8,x+side*.069,.134,.014,.143,.056,.176,side*.53);
 }
 if(id===2||id===7)for(const side of [-1,1]){
   const x=(id===2 ? .51 : .475)*side;
   if(id===2)for(let i=-1;i<=1;i++){
     oval(o,0xe3af4a,x,.26,i*.124,.224,.133,.086,-side*.3);
     oval(o,i?0x638230:0x91ad47,x,.28,i*.124,.222,.132,.086,-side*.3);
     tuft(o,0x85a439,x+side*.116,.373,i*.124,.051,.17,.045,-side*1.29);
   }else for(const [dy,col] of [[0,0xe9ab56],[.032,0x682480],[.094,0xad56ce]]){
     oval(o,col,x,.246+dy,0,.267-dy,.107,.281,-side*.4,8);
   }
 }
 weld(o);
}

// Swept sections of the brush and the two woven scarf ends, sampled from
// the fox profile. Each section can follow a different tangent and taper.
export function foxTrain(tail,ribbon){
 const brush=[
  [503,1385,0,0],[479,1384,6,29],[455,1381,8,37],
  [429,1386,18,40],[409,1398,29,39],[399,1419,39,25],
  [398,1440,37,9],[404,1460,31,-4],[417,1480,21,-12],[437,1503,0,0]
 ];
 const silk=[
  [[193,1287,0,0],[224,1281,0,7],[261,1280,0,8],[292,1266,0,12],[320,1264,0,13],[348,1268,0,10],[366,1289,0,0]],
  [[193,1286,0,0],[229,1294,0,7],[253,1308,0,11],[278,1315,0,10],[305,1313,0,7],[326,1323,0,6],[334,1338,0,0]]
 ];
 for(const [part,rows] of [brush,...silk].entries()){
   const xyz=[],uv=[],profile=[],index=[],N=part?12:28;
   const scale=part?.0086:.0089;
   rows.forEach(([x,y,dx,dy],i)=>{
     for(let j=0;j<=N;j++){
       const angle=j*2*Math.PI/N, c=Math.cos(angle);
       const X=x+c*dx,Y=y+c*dy;
       const z=Math.sin(angle)*(part?.042:Math.hypot(dx,dy)*scale*.94);
       xyz.push((part?-1:1)*(X-rows[0][0])*scale,(rows[0][1]-Y)*scale,z);
       const u=(x+c*dx*.78)/1024,v=1-(y+c*dy*.78)/1536;
       uv.push(u,v);profile.push(u,v,0);
       const a=i*(N+1)+j,b=a+N+1;
       if(j<N&&i<rows.length-1)index.push(a,b,a+1,b,b+1,a+1);
     }
   });
   const g=new T.BufferGeometry();
   for(const [key,data,n] of [["position",xyz,3],["uv",uv,2],["profileUv",profile,3]])
     g.setAttribute(key,new T.Float32BufferAttribute(data,n));
   g.setIndex(index);g.computeVertexNormals();
   const o=new T.Mesh(g,material(3));
   o.castShadow=true;
   o.position.z=part===2?.055:0;
   (part?ribbon:tail).add(o);
 }
}
