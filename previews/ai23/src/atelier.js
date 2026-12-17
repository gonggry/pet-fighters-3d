import * as T from "three";
import {group,oval,cord,tuft,weld,mat} from "./sculpt.js";

// Front/back landmarks in the two 1024×1536 turnaround sheets. Each ring
// defines height, projected half width, depth and centre offset in texels.
import { expressions, groom } from "./expression.js";
import { gaze, landmarks } from "./gaze.js";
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
const fabrics=[], reliefs=[];
// High-pass luminance of each sheet becomes a bump map so painted fur, folds
// and embroidery read as relief up close instead of flat colour.
function relief(texture){
 const img=texture.image,w=img.width,h=img.height;
 if(typeof document==="undefined" || !w || !h)return null;
 const c=document.createElement("canvas");c.width=w;c.height=h;
 const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0);
 const d=g.getImageData(0,0,w,h),px=d.data,n=w*h,lum=new Float32Array(n);
 for(let i=0;i<n;i++)lum[i]=(px[i*4]*.3+px[i*4+1]*.59+px[i*4+2]*.11)/255;
 const tmp=new Float32Array(n),R=2;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  // The interior always has five taps; retain the original edge bounds and sum order.
  if(x>=R&&x+R<w){tmp[i]=(lum[i-2]+lum[i-1]+lum[i]+lum[i+1]+lum[i+2])/5;continue;}
  let s=0,k=0;for(let j=-R;j<=R;j++){const xx=x+j;if(xx>=0&&xx<w){s+=lum[y*w+xx];k++;}}tmp[i]=s/k;
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,p=i*4;
  let avg;
  if(y>=R&&y+R<h)avg=(tmp[i-2*w]+tmp[i-w]+tmp[i]+tmp[i+w]+tmp[i+2*w])/5;
  else{let s=0,k=0;for(let j=-R;j<=R;j++){const yy=y+j;if(yy>=0&&yy<h){s+=tmp[yy*w+x];k++;}}avg=s/k;}
  const gold=Math.max(0,Math.min(1,(px[p]-px[p+2]-32)/62))*Math.min(1,px[p+1]/135);
  // With no gold the wave contributes exactly zero.
  const emboss=gold ? gold*(.14+.06*Math.sin(2.4*x-1.1*y)) : 0;
  const v=Math.max(0,Math.min(1,.5+(lum[i]-avg)*2.45+emboss))*255;
  px[(y*w+x)*4]=v;px[(y*w+x)*4+1]=v;px[(y*w+x)*4+2]=v;px[(y*w+x)*4+3]=255;
 }
 g.putImageData(d,0,0);
 const t=new T.CanvasTexture(c);
 t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
 return t;
}
export async function loadCoats(paths){
 await Promise.all(paths.map(async(path,i)=>{
  const texture=await new T.TextureLoader().loadAsync(path);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  fabrics[i]=texture;
  try{reliefs[i]=relief(texture);}catch(e){reliefs[i]=null;}
 }));
}
const materials=[];
export function material(id){
 const map=fabrics[id>>2];
 if(materials[id>>2])return materials[id>>2];
 const m=new T.MeshStandardMaterial({map:map||null,emissiveMap:map||null,emissive:0xffffff,emissiveIntensity:.62,roughness:.82,color:0x888888,side:T.DoubleSide,bumpMap:reliefs[id>>2]||null,bumpScale:.032});
 m.onBeforeCompile=shader=>{
   // Height slopes stay on the active island at the flanks; no ghost
   // embroidery or ash-coloured seams from the opposite view.
   const reliefShader=T.ShaderChunk.bumpmap_pars_fragment
     .replace("float Hll =", "vec2 sideDx=dFdx(seam.xy), sideDy=dFdy(seam.xy); float Hll =")
     .replace("texture2D( bumpMap, vBumpMapUv ).x", "mix(texture2D(bumpMap,vBumpMapUv).x,texture2D(bumpMap,seam.xy).x,seam.z)")
     .replace("texture2D( bumpMap, vBumpMapUv + dSTdx ).x", "mix(texture2D(bumpMap,vBumpMapUv+dSTdx).x,texture2D(bumpMap,seam.xy+sideDx).x,seam.z)")
     .replace("texture2D( bumpMap, vBumpMapUv + dSTdy ).x", "mix(texture2D(bumpMap,vBumpMapUv+dSTdy).x,texture2D(bumpMap,seam.xy+sideDy).x,seam.z)");
   shader.vertexShader="attribute vec3 profileUv; varying vec3 seam;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nseam=profileUv;"+`
      // The two projected islands are landmarks on the same solid surface.
      // Follow each bone's local side axis, not the camera's global heading.
      vec3 localX=vec3(1.,0.,0.);
      #ifdef USE_SKINNING
        localX=mat3(skinMatrix)*localX;
      #endif
      float edge=normalize(mat3(modelViewMatrix)*localX).z;
      float sideView=smoothstep(.035,.965,edge*edge);
      float authored=profileUv.z;
      if(authored>.001 && authored<.999){
        float sideOdds=authored*sideView;
        seam.z=sideOdds/max(1e-5,sideOdds+(1.-authored)*(1.-sideView));
      }
   `);
   shader.fragmentShader="varying vec3 seam;\n"+shader.fragmentShader
     .replace("#include <bumpmap_pars_fragment>",reliefShader)
     .replace("#include <map_fragment>","#ifdef USE_MAP\n diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,seam.xy),seam.z);\n#endif")
     .replace("#include <emissivemap_fragment>","#ifdef USE_EMISSIVEMAP\n totalEmissiveRadiance*=mix(texture2D(emissiveMap,vEmissiveMapUv).rgb,texture2D(emissiveMap,seam.xy).rgb,seam.z);\n#endif");
 };
 return materials[id>>2]=m;
}
// Continuous solid cross sections; each half uses its own UV island.
function volume(parent,id,rows,cx,bx,cy,scale,nose=false,fold=0) {
 const pos=[],uv=[],profileUv=[],idx=[],N=nose?72:40;
 const profile=[];
 for(let i=0;i<rows.length-1;i++){
  const r=rows[i],next=rows[i+1];
  const steps=nose?6:fold?7:3;
  for(let j=0;j<steps;j++)profile.push(r.map((a,k)=>{
    const t=j/steps;
    if(!k)return T.MathUtils.lerp(a,next[k],t);
    // Slope-limited cubic sections avoid a faceted jaw and clipped cheek.
    const before=rows[Math.max(0,i-1)],after=rows[Math.min(i+2,rows.length-1)],b=next[k];
    const slope=(x,y)=>x*y<=0?0:2*x*y/(x+y);
    const m=slope(a-before[k],b-a),n=slope(b-a,after[k]-b);
    return a+(b-a)*t*t*(3-2*t)+t*(1-t)*((1-t)*m-t*n);
  }));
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
      const snout=[16,10,12,21,14,18,15,15][id];
      z+=snout*Math.exp(-((x/(id===0?42:22))**2+((y-cy-16)/18)**2))*v;
      const [eyeX,eyeY]=landmarks[id];
      z+=4*Math.exp(-(((Math.abs(x)-eyeX)/13)**2+((y-eyeY)/10)**2))*v;
    }
    const height=(y-rows[0][0])/(rows.at(-1)[0]-rows[0][0]);
    const waist=Math.exp(-(((height-.593)/.164)**2));
    const underarm=Math.exp(-(((height-.29)/.178)**2));
    const pleat=Math.sin(theta*6.1+y*.052+id*1.7)+.42*Math.sin(theta*10.7-y*.077);
    const tension=Math.sin(height*51+u*u*3+id*.6)*waist+Math.sin(13*theta-21*height)*underarm;
    const drape=fold?1+fold*(pleat*(1-.53*v)+tension*(.86-.34*v)):1;
    pos.push((pole?dx:x*drape)*scale,(cy-y)*scale,(pole?0:z*drape)*scale);
    const back=[829,844,838,818,829,828,844,835][id];
    let px=sign>0?cx+x*.964:back-x*(id===3?.75:.89);
    // Sample the adjacent fabric under the joint, leaving the tail to the rig.
    if(sign<0 && !nose && !dx && (id===4 && y>191 || id===7 && y>1358 || id===3 && y>1350 || id===6 && y>982)){
      const offset=id===3?37:id===6?38:31;
      px=back-Math.min(w*.82,offset+Math.abs(x)*.31);
    }
    const py=sign<0&&id===6&&nose?y+14:nose?Math.max(y,rows[0][0]+5):y;
    uv.push(px/1024,1-py/1536);
    const side=[506,516,509,515,501,520,534,528][id];
    const seam=1-T.MathUtils.smoothstep(v,.10,id===0 ? .4 : .63);
    if(nose) profileUv.push((side+z*(id===0?.73:.79))/1024,1-(y+(id===6?10:1))/1536,seam);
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
// A connected visual mass made of overlapping, swept locks. Each layer samples
// the tiger's own rear/temple islands, rather than flat white capsule shapes.
function mane(parent,scale){
 const positions=[],uv=[],sideUV=[],faces=[];
 const n=14,m=12;
 function lock(points,r,d,temple=false){
  const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
  const start=positions.length/3;
  for(let i=0;i<=m;i++){
   const t=i/m,p=path.getPoint(t),a=path.getTangent(t);
   const width=Math.pow(Math.sin(Math.PI*t),.68)*(1.32-.86*t);
   const nx=-a.y/Math.hypot(a.x,a.y),ny=a.x/Math.hypot(a.x,a.y);
   for(let j=0;j<n;j++){
    const theta=j*2*Math.PI/n,lateral=Math.sin(theta),depth=Math.cos(theta);
    const x=p.x+nx*r*lateral*width;
    const y=p.y+ny*r*lateral*width;
    const z=p.z+d*depth*width*(1+.047*Math.cos(12*theta));
    positions.push(x,y,z);
    const tx=(temple?199:835)+(temple?1:-1)*x*(temple?.935:.89)/scale;
    const py=1185-.92*y/scale;
    uv.push(tx/1024,1-py/1536);
    const sideWeight=T.MathUtils.smoothstep(Math.abs(x),.36,.64);
    sideUV.push((478+z*.47/scale)/1024,1-py/1536,sideWeight*(temple?.23:.52));
    if(i){
      const b=start+(i-1)*n+j,c=start+(i-1)*n+(j+1)%n;
      faces.push(b,b+n,c,c,b+n,c+n);
    }
   }
  }
 }
 lock([[0,.324,-.21],[0,.02,-.449],[.032,-.362,-.492],[-.037,-.726,-.484]],.243,.165);
 for(const s of [-1,1]){
   const strand=(path,r,d,temple)=>lock(path.map(([x,y,z])=>[s*x,y,z]),r,d,temple);
   strand([[.11,.34,-.146],[.22,.07,-.39],[.26,-.25,-.462],[.177,-.592,-.491]],.181,.16);
   strand([[.29,.292,-.15],[.387,.082,-.279],[.418,-.153,-.37],[.335,-.465,-.434]],.166,.158);
   strand([[.035,.423,-.158],[.109,.182,-.455],[.11,-.032,-.553],[.035,-.228,-.612]],.155,.107);
   strand([[.134,.346,-.209],[.211,.125,-.469],[.234,-.073,-.55],[.144,-.358,-.569]],.144,.121);
   for(let j=0;j<3;j++){
     const y=.313-j*.166;
     const edge=[.578,.705,.739][j];
     strand([[.253,y+.067,-.117],[.382,y-.064,-.204],[edge-.142,y-.127,-.264],[edge,y-.074,-.177]],.137,.209);
     strand([[.274,y+.025,.107],[.395,y-.079,.119],[edge-.139,y-.17,.074],[edge-.015,y-.133,.022]],.122,.171,true);
   }
   strand([[.312,.331,-.087],[.475,.146,-.195],[.529,-.056,-.274],[.438,-.395,-.399]],.128,.146);
   strand([[.244,.19,-.326],[.311,-.112,-.423],[.279,-.303,-.505],[.15,-.483,-.547]],.107,.123);
 }
 const g=new T.BufferGeometry();
 for(const [key,data,n] of [["position",positions,3],["uv",uv,2],["profileUv",sideUV,3]])
   g.setAttribute(key,new T.Float32BufferAttribute(data,n));
 g.setIndex(faces);g.computeVertexNormals();
 const o=new T.Mesh(g,material(7));o.name="mane";o.castShadow=o.receiveShadow=true;parent.add(o);
}

export function face(id,head){
 const [cx,bx,cy,s,rows]=charts[id];
 const skull=volume(head,id,rows,cx,bx,cy,s,true), tips=[];
 // Small raised details break up the skyline and catch the arena rim light.
 const detail=group(head);
 const emote=expressions(skull,id,cx,s);
 groom(skull,id);
 const look=gaze(skull,id,cx);
 if(id===7)mane(head,s);
 for(const side of [-1,1]){
  if(ears[id]){
   const path=id===1 && side===1?[[414,4,4,40],[419,14,10,42],[435,29,13,50],[447,33,11,52],[457,34,6,52],[461,6,4,26]]:ears[id];
   const ear=volume(head,id,path.map(([y,w,d,x])=>[y,w,d,x*side]),cx,bx,cy,s);
   ear.position.z=-.038;tips.push(ear);
  }
  if(id===7)tuft(detail,0xffebca,side*.112,-.222,.55,.025,.066,.033,Math.PI);
  if(id===3)for(let k=0;k<3;k++){
    const tip=tuft(detail,k===2?0xffdfc4:0xdf6c3f,side*(.366+k*.017),.047-k*.096,-.098,.073,.174,.134,-side*(1.99+k*.126),.61*side);
    tip.rotation.y=-side*.2;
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
 return (t,{attack,hurt,winner,guard,ko},turn=0,lean=0)=>{
  emote(t,hurt,guard,attack,winner,ko);
  look(t,{hurt,guard,attack,win:winner,ko},turn,lean);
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
// Bamboo leaves and curved gilded ribs drape continuously over the shoulder.
function bamboo(o,s){
 const x=.568*s;
 const shape=v=>{v.y-=.49*v.x*v.x+.27*v.z*v.z;v.z*=1-.13*v.x*s};
 const jade=(u,v,z)=>new T.Color(0x304323)
   .lerp(new T.Color(0x96b641),Math.max(0,v*.85+.11))
   .lerp(new T.Color(0xeff19b),.2*Math.max(0,v));
 oval(o,0xa26826,x,.307,0,.244,.113,.263,-s*.378,24,shape);
 oval(o,jade,x,.338,0,.242,.117,.261,-s*.378,24,shape);
 const ring=[];
 for(let k=0;k<=32;k++){
   const a=k*Math.PI/16,u=.233*Math.cos(a),z=.254*Math.sin(a);
   ring.push([x+s*u,.298-u*.418-.023*Math.cos(a)**2,z]);
 }
 cord(o,0xffce67,ring,.014,32,7);
 for(const z of [-.159,.159]){
  cord(o,0xd09532,[[s*.414,.391,z],[s*.534,.418,z],[s*.663,.355,z],[s*.748,.238,z]],.016);
  cord(o,0xfece66,[[s*.416,.399,z],[s*.534,.426,z],[s*.663,.363,z],[s*.748,.246,z]],.007);
 }
 for(const f of [-1,1]){
  for(const [dx,dy,a,l] of [[.013,.04,1.14,.117],[.078,-.004,1.92,.113],[-.02,-.048,3.3,.116]]){
   const leaf=tuft(o,(u,v,z)=>new T.Color(0x365124).lerp(new T.Color(0xadd65a),.52+.33*v+.15*z),
    x+s*(.093+dx),.376+dy,f*.171,.042,l,.028,-s*a,s*.25);
   leaf.rotation.x=f*.21;
  }
  oval(o,0xe5b04b,s*.631,.355,f*.211,.042,.04,.034,0,10);
 }
}
// Cut crystals with separate front, top and rear facets and a gold bevel.
function crystal(o,s){
 const p=[],c=[],idx=[],uv=[];
 const add=(a,b,d,color)=>{
    const i=p.length/3;
    for(const [x,y,z] of [a,b,d]){
      p.push(s*x,y,z);c.push(...new T.Color(color).toArray());uv.push(0,0);
    }
    if(s>0)idx.push(i,i+1,i+2);else idx.push(i+2,i+1,i);
 };
 const A=[.285,.383,0],B=[.541,.486,0],C=[.767,.256,0];
 for(const f of [-1,1]){
   const L=[.319,.319,.243*f],R=[.731,.207,.242*f],M=[.523,.106,.273*f];
   const outer=[A,L,M,R,C];
   const inner=[[.336,.397,0],[.38,.325,.23*f],[.529,.177,.268*f],[.669,.238,.233*f],[.714,.29,0]];
   const P=[.53,.334,.295*f];
   function tri(a,b,d,color){if(f===1)add(a,b,d,color);else add(d,b,a,color)}
   for(let i=0;i<4;i++){
      const a=outer[i],b=outer[i+1],u=inner[i],v=inner[i+1];
      const lower=([x,y,z])=>[x,y-.046,z];
      tri(a,b,v,i<2?0xf5c372:0xd7954d);tri(a,v,u,i%2?0xf8cc85:0xfde3a3);
      tri(lower(a),lower(b),b,0x854a32);tri(lower(a),b,a,0xa4673a);
      tri(u,v,P,[0x6f2b8a,0x54266d,0x9d3fb4,0x63207e][i]);
   }
   tri(inner[4],B,P,0x9b44bf);tri(B,inner[0],P,0xd994ee);
   cord(o,0xffdfa2,outer,.009,12,5);
   for(const dest of [inner[1],inner[2],inner[3],B])cord(o,0xdaa2e5,[P,dest],.005,3,5);
 }
 const g=new T.BufferGeometry();
 for(const [key,data,k] of [["position",p,3],["color",c,3],["uv",uv,2]])
   g.setAttribute(key,new T.Float32BufferAttribute(data,k));
 g.setIndex(idx);g.computeVertexNormals();
 const m=mat.clone();m.onBeforeCompile=mat.onBeforeCompile;m.side=T.DoubleSide;m.roughness=.34;m.metalness=.17;
 const gem=new T.Mesh(g,m);gem.castShadow=gem.receiveShadow=true;o.add(gem);
}
export function jacket(id,o){
 const [cx,bx]=charts[id], [y,rows]=outfits[id];
 const scale=[.007,.00723,.00594,.00565,.007,.00696,.00655,.00597][id];
 const body=volume(o,id,rows,cx,bx,y,scale,false,[.024,.02,.022,.026,.02,.024,.022,.024][id]);
 body.material=body.material.clone(); body.material.onBeforeCompile=material(id).onBeforeCompile;
 body.material.bumpScale=.055;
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
   // The contrasting sleeve cuff is skinned with the elbow in pets.js.
 }
 if(id===2||id===7)for(const side of [-1,1]){
   if(id===2)bamboo(o,side);
   else crystal(o,side);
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
