// Continuous swept tails with tapered closed tips. Paint bands on the skin
// instead of layering separate spheres, which broke the side silhouette.
import * as T from "three";
import { color, ease, mat, mesh } from "./sculpt.js";

const profiles = {
  4: {curve:[[-.06,-.075,0],[-.28,-.035,.005],[-.52,.07,.02],[-.72,.30,.025],[-.74,.56,.025],[-.61,.68,.015],[-.46,.62,.015],[-.41,.51,.01]],
      width:[.12,.111,.103,.097,.089,.081,.071,.001], flat: .96, marks:[.23,.44,.64,.82]},
  6: {curve:[[-.015,-.075,0],[-.25,-.065,.01],[-.51,-.015,.008],[-.76,.095,.002],[-.98,.215,-.006],[-1.10,.256,-.008],[-1.18,.28,-.008]],
      width:[.248,.229,.182,.139,.096,.063,.001], flat: .68, marks:[]},
  7: {curve:[[-.025,-.055,0],[-.28,-.04,0],[-.52,-.005,-.015],[-.73,.085,-.02],[-.94,.188,-.008],[-1.08,.268,.006],[-1.20,.33,.032]],
      width:[.151,.145,.134,.123,.109,.092,.001], flat: .91, marks:[.19,.35,.53,.70,.90]},
};

export function sculptTail(parent,id,base,ink){
 const p=profiles[id],segments=64,sides=22;
 const curve=new T.CatmullRomCurve3(p.curve.map(co=>new T.Vector3(...co)));
 const xyz=[],rgb=[],indices=[];
 const body=color(id===6?0x8e5b50:id===4?0xec8c2d:0xf3eaf2);
 const stripes=color(id===4?0x9f431a:id===7?0x5a445d:ink);
 const belly=color(id===6?0xa36a59:id===4?0xf7aa53:base);
 const c=new T.Color(),up=new T.Vector3(0,0,1);
 for(let k=0;k<=segments;k++){
  const u=k/segments, point=curve.getPoint(u),tan=curve.getTangent(u);
  const cross=up.clone().addScaledVector(tan,-up.dot(tan)).normalize();
  const vertical=new T.Vector3().crossVectors(tan,cross).normalize();
  const a=u*(p.width.length-1),i=Math.min(p.width.length-2,Math.floor(a));
  const uRound=a-i;
  const w=i===p.width.length-2 ? p.width[i]*Math.sqrt(Math.max(0,1-uRound*uRound))+.0007 : T.MathUtils.lerp(p.width[i],p.width[i+1],uRound);
  for(let j=0;j<sides;j++){
   const th=j/sides*Math.PI*2,cos=Math.cos(th),sin=Math.sin(th);
   const ripple=1+.012*Math.sin(j*3.11+k*2.07)+.006*Math.sin(j*13.05-k*1.77);
   const at=point.clone().addScaledVector(cross,w*cos*ripple).addScaledVector(vertical,w*sin*p.flat*ripple);
   xyz.push(at.x,at.y,at.z);
   const dye=p.marks.reduce((m,center,n)=>Math.max(m,1-ease((Math.abs(u-center+.017*cos)-(id===7?.037:.048))/.022)),0);
   c.copy(body).lerp(belly,.22*Math.max(0,-sin)).lerp(stripes,dye*.94);
   if(id===4)c.lerp(color(0xffd18c),ease((u-.918)/.068));
   c.multiplyScalar(1+.026*Math.sin(k*4.381+j*2.338));
   rgb.push(c.r,c.g,c.b);
   if(k<segments){
    const a=k*sides+j,b=k*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
   }
  }
 }
 let at=curve.getPoint(0),idx=xyz.length/3;
 xyz.push(at.x,at.y,at.z);rgb.push(body.r,body.g,body.b);
 for(let j=0;j<sides;j++)indices.push(idx,(j+1)%sides,j);
 at=curve.getPoint(1);idx=xyz.length/3;
 xyz.push(at.x,at.y,at.z);rgb.push(c.r,c.g,c.b);
 for(let j=0;j<sides;j++)indices.push(idx,segments*sides+j,segments*sides+(j+1)%sides);
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const out=mesh(parent,geo,mat);out.name="continuous-tail";
 return out;
}
