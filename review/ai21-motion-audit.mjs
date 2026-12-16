// Run with node review/ai21-motion-audit.mjs. No browser or writes outside .qa.
// Sample the same 60 Hz sequence as the saved motion preview. Look for one-
// frame excursions of actual animated vertices, rather than origin velocities.
// Also report conservative witnesses of glove vertices inside the skull shell.
// Optional modes: "torso" checks gloves vs jacket; "feet" checks boots vs
// jacket. Report the mesh origin and 6 surrounding probes separately from
// surface samples: cuffs/ankle collars may overlap clothing deliberately.
// Z-parity and the probe star are diagnostics, not an all-angle guarantee.
// Treat nearest local Z hits as axial samples, not minimum Euclidean distances.
import {animal} from "../src/pets.js";
import {Vector3,Matrix4} from "three";
import {writeFileSync,mkdirSync} from "node:fs";

const mode=process.argv[2]||"motion";
if(!["motion","torso","feet"].includes(mode))throw Error("Expected motion, torso or feet");
const buttress=mode==="motion"?"skull":"jacket";
const testPart=mode==="feet"?"shoe":"hand";
const star=[[0,0,0],[.04,0,0],[-.04,0,0],[0,.04,0],[0,-.04,0],[0,0,.04],[0,0,-.04]];
const phases=[["idle",48,1],["guard",24,1],["hit",18,1],["hit",18,2],["hit",24,3],["two",58,1],["hurt",22,1],["win",64,1]];
const frames=phases.flatMap(([act,len,chain])=>Array.from({length:len},(_,t)=>({act,len,chain,t})));
const xyz=new Vector3();
function surface(shell){
  const g=shell.geometry,count=g.attributes.position.count,index=g.index.array;
  const N=32, bins=Array.from({length:N*N},()=>[]);
  const bin=v=>Math.max(0,Math.min(N-1,Math.floor((v+1)*N/2)));
  const coords=new Float32Array(count*3);
  const bound=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    const p=g.attributes.position;
    let l=p.getX(i),r=l,b=p.getY(i),t=b;
    for(const attr of (g.morphAttributes.position||[])){
      const dx=attr.getX(i)-p.getX(i),dy=attr.getY(i)-p.getY(i);
      l+=Math.min(0,dx);r+=Math.max(0,dx);
      b+=Math.min(0,dy);t+=Math.max(0,dy);
    }
    bound.set([l,r,b,t],4*i);
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*4,b=index[i+1]*4,c=index[i+2]*4;
    const x0=bin(Math.min(bound[a],bound[b],bound[c])), x1=bin(Math.max(bound[a+1],bound[b+1],bound[c+1]));
    const y0=bin(Math.min(bound[a+2],bound[b+2],bound[c+2])), y1=bin(Math.max(bound[a+3],bound[b+3],bound[c+3]));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)bins[y*N+x].push(i);
  }
  const hits=[];
  return {
    update(){
      for(let i=0;i<count;i++)shell.getVertexPosition(i,xyz).toArray(coords,3*i);
    },
    depth({x,y,z}){
      hits.length=0;
      for(const tri of bins[bin(y)*N+bin(x)]){
        const a=index[tri]*3,b=index[tri+1]*3,c=index[tri+2]*3;
        const u=coords[b]-coords[a],v=coords[b+1]-coords[a+1],p=coords[c]-coords[a],q=coords[c+1]-coords[a+1];
        const det=u*q-p*v;
        if(Math.abs(det)<1e-11)continue;
        const dx=x-coords[a],dy=y-coords[a+1];
        const s=(dx*q-p*dy)/det,t=(u*dy-dx*v)/det;
        if(s<0||t<0||s+t>1)continue;
        const dz=coords[a+2]*(1-s-t)+coords[b+2]*s+coords[c+2]*t-z;
        if(!hits.some(h=>Math.abs(dz-h)<1e-6))hits.push(dz);
      }
      if(hits.length<2||hits.length%2)return 0;
      let n=0,nearest=Infinity;
      for(const d of hits){if(d<0)n++;nearest=Math.min(nearest,Math.abs(d));}
      return n%2?nearest:0;
    }
  };
}
const results=[];
for(let id=0;id<8;id++){
  const a=animal(id),shell=a.root.getObjectByName(buttress),face=surface(shell);
  const checked=[],matrix=new Matrix4(),inside=[],perPart={};
  if(mode==="motion")a.root.traverse(m=>{
    if(!m.isMesh||!m.name)return;
    const p=m.geometry.attributes.position;
    checked.push({m,p,prev:new Float32Array(p.count*3),older:new Float32Array(p.count*3)});
  });
  let vertexSamples=0,gloveSamples=0;
  for(const [f,{act,len,chain,t}] of frames.entries()){
    a.pose({id,x:0,y:0,dir:1,act,chain,len,left:len-t},f/60,false,1/60,f,false,0,f===0);
    a.root.rotation.y=-.31;a.root.updateMatrixWorld(true);
    face.update();
    for(const tracker of checked){
      const {m,p,prev,older}=tracker;
      for(let i=0;i<p.count;i++){
        const k=3*i;
        m.getVertexPosition(i,xyz).applyMatrix4(m.matrixWorld);
        const {x,y,z}=xyz;
        if(!Number.isFinite(x+y+z))throw Error("Invalid vertex "+id+"/"+f+"/"+m.name+"/"+i);
        vertexSamples++;
        if(f>1){
          const d1=(x-prev[k])**2+(y-prev[k+1])**2+(z-prev[k+2])**2;
          const d2=(prev[k]-older[k])**2+(prev[k+1]-older[k+1])**2+(prev[k+2]-older[k+2])**2;
          const d3=(x-older[k])**2+(y-older[k+1])**2+(z-older[k+2])**2;
          const excursion=Math.sqrt(Math.min(d1,d2))-.5*Math.sqrt(d3);
          if(excursion>(perPart[m.name]?.distance??0)){
            perPart[m.name]={part:m.name,vertex:i,frame:f-1,distance:excursion};
          }
        }
        xyz.toArray(older,k);
      }
      tracker.prev=older;tracker.older=prev;
    }
    for(const [side,limb] of a.limbs.entries()){
      const glove=limb[testPart].children[0];
      matrix.copy(shell.matrixWorld).invert().multiply(glove.matrixWorld);
      let n=0,maxZ=0,witness;
      for(let i=0;i<glove.geometry.attributes.position.count;i++){
        gloveSamples++;
        glove.getVertexPosition(i,xyz).applyMatrix4(matrix);
        const depth=face.depth(xyz);
        if(depth>.01){
          n++;
          if(depth>maxZ){maxZ=depth;witness=i;}
        }
      }
      if(n>=4){
        const samples=star.map(pt=>face.depth(xyz.fromArray(pt).applyMatrix4(matrix)));
        const center=samples[0]>.01,deep=samples.every(d=>d>.01);
        inside.push({frame:f,act,t,side,n,maxZ,witness,center,deep});
      }
    }
  }
  const peaks=Object.values(perPart).sort((a,b)=>b.distance-a.distance);
  inside.sort((a,b)=>b.n-a.n);
  const overlapFrames=new Set(inside.map(s=>s.frame)).size;
  const centerFrames=new Set(inside.filter(s=>s.center).map(s=>s.frame)).size;
  const deepFrames=new Set(inside.filter(s=>s.deep).map(s=>s.frame)).size;
  const counts=mode==="feet"?{shoeSamples:gloveSamples}:{gloveSamples};
  results.push({id,vertexSamples,...counts,overlapFrames,centerFrames,deepFrames,inside,peaks});
  console.log({id,overlapFrames,centerFrames,deepFrames,peak:inside[0]?.n||0,frame:inside[0]?.frame});
}
mkdirSync(".qa/audit",{recursive:true});
writeFileSync(".qa/audit/"+mode+".json",JSON.stringify({mode,phases,frameCount:frames.length,results},null,2));
