// Landmarks measured on each turnaround; XY is the front sheet relative to
// centre, D is the matching projected depth on its profile. All lengths are
// converted once into arena units before the skeleton is bound.
import * as T from "three";
import { V, ease } from "./sculpt.js";

const charts=[
 // centre, ground, world scale, profile datum | shoulder, wrist, glove, hip, ankle, head
 [196,353,.00742,502,[81,176,492],[106,227,496],[114,264,503],[45,288,493],[49,312,491],[0,105,520]],
 [185,763,.00696,517,[33,569,511],[68,621,512],[75,652,516],[26,647,518],[32,714,509],[0,499,526]],
 [191,1130,.00735,511,[91,896,489],[132,982,492],[136,1018,497],[45,1012,509],[57,1090,504],[0,840,506]],
 [162,1525,.00715,517,[39,1304,514],[64,1358,522],[78,1397,530],[26,1378,515],[34,1472,506],[0,1230,522]],
 [196,357,2.58/348,508,[48,164,507],[85,201,512],[97,240,515],[36,240,506],[58,308,503],[0,93,505]],
 [196,721,2.58/341,515,[62,540,506],[97,569,511],[109,605,519],[37,640,519],[57,676,510],[0,466,514]],
 [198,1094,2.58/351,533,[47,904,530],[81,946,518],[96,982,520],[32,1005,530],[54,1050,526],[0,823,537]],
 [199,1522,2.58/404,521,[68,1274,510],[106,1340,518],[119,1381,532],[45,1381,516],[71,1466,511],[0,1183,532]],
];
export function landmarks(id) {
  const [cx,ground,scale,depth,...points]=charts[id];
  const [shoulder,wrist,glove,hip,ankle,head]=points.map(([x,y,z])=>V(x*scale,(ground-y)*scale,(z-depth)*scale));
  const torso=V(0,(shoulder.y+hip.y)*.5,0);
  const tail=V(0,hip.y+.085,[-.50,-.26,-.43,-.23,-.22,-.32,-.28,-.22][id]);
  const ribbon=V(0,shoulder.y+.09,-.18);
  return {cx,scale,hip,head,torso,tail,ribbon,shoulder,wrist,glove,ankle};
}

// Bind the Blender surfaces in their authored rest shape. The two matrices
// meet at one solved joint. Twist is transported over the hinge rather than
// solved independently, which avoids the elbow reversing under a high guard.
export function bindLimb(parent,name,g,material,base,end) {
  const delta=V().subVectors(end,base),length=delta.length();
  const axis=delta.clone().normalize(), down=V(0,-1,0);
  const p=g.attributes.position;
  const joints=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4),temp=V();
  for(let i=0;i<p.count;i++){
    const t=temp.fromBufferAttribute(p,i).sub(base).dot(axis)/length;
    const w=ease((t-.23)/.54);
    // Never extrapolate axial stretch through the ends of the garment.
    // Its rounded shoulder and cuff belong to unscaled end-cap transforms.
    const cap=t<.5?1-ease(t/.12):ease((t-.88)/.12);
    joints[4*i+1]=1;joints[4*i+2]=t<.5?2:3;
    weights[4*i]=(1-w)*(1-cap);weights[4*i+1]=w*(1-cap);weights[4*i+2]=cap;
  }
  g.setAttribute("skinIndex",new T.BufferAttribute(joints,4));
  g.setAttribute("skinWeight",new T.BufferAttribute(weights,4));
  const upper=new T.Bone(),lower=new T.Bone();
  upper.name=name+".upper"; lower.name=name+".lower";
  upper.add(lower);upper.position.copy(base);
  upper.quaternion.setFromUnitVectors(down,axis);
  lower.position.y=-length*.5;
  const mesh=new T.SkinnedMesh(g,material);
  mesh.frustumCulled=false;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.name=name;mesh.add(upper);parent.add(mesh);
  const rootCap=new T.Bone(),tipCap=new T.Bone();
  rootCap.name=name+".socket";tipCap.name=name+".cuff";
  rootCap.position.copy(base);tipCap.position.copy(end);
  rootCap.quaternion.copy(upper.quaternion);tipCap.quaternion.copy(upper.quaternion);
  mesh.add(rootCap,tipCap);
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton([upper,lower,rootCap,tipCap]));
  lower.matrixAutoUpdate=false;
  const dir=V(),pole=V(),mid=V(),proximal=V(),distal=V(),roll=new T.Quaternion();
  const inverse=new T.Matrix4();
  const arm=name.startsWith("arm");
  return (a,b,poleHint,relaxed=false)=>{
    const dist=Math.max(.001,dir.subVectors(b,a).length());
    dir.multiplyScalar(1/dist);
    pole.copy(poleHint).addScaledVector(dir,-poleHint.dot(dir));
    // Smooth the nearly singular pole instead of normalizing a tiny vector.
    pole.multiplyScalar(1/Math.sqrt(pole.lengthSq()+.018));
    const restReach=length*(arm?1.2:1.1);
    const bend=Math.sqrt(Math.max(0,restReach*restReach-dist*dist))*.46;
    const offset=relaxed?0:Math.min(restReach*.42,bend+.035);
    mid.lerpVectors(a,b,.5).addScaledVector(pole,offset);
    proximal.subVectors(mid,a);
    const ratio=Math.max(.12,proximal.length()*2/length);
    proximal.normalize();distal.subVectors(b,mid).normalize();
    upper.position.copy(a);
    upper.quaternion.setFromUnitVectors(down,proximal);
    upper.scale.set(1,ratio,1);upper.updateMatrix();
    roll.setFromUnitVectors(proximal,distal).multiply(upper.quaternion);
    rootCap.position.copy(a);rootCap.quaternion.copy(upper.quaternion);
    tipCap.position.copy(b);tipCap.quaternion.copy(roll);
    lower.matrix.compose(mid,roll,upper.scale).premultiply(inverse.copy(upper.matrix).invert());
    lower.matrixWorldNeedsUpdate=true;
  };
}

// Capture real support points once. Later queries only need scalar products,
// so a new glove or sole can land on the authored simulation contact plane.
export function support(g) {
  const points=g.attributes.position.array;
  const axis=V(),q=new T.Quaternion();
  return (object,vertical=false)=>{
    axis.set(vertical?0:1,vertical?-1:0,0).applyQuaternion(q.copy(object.quaternion).invert());
    const {x,y,z}=axis;
    let projection=-Infinity;
    for(let i=0;i<points.length;i+=3){
      const d=x*points[i]+y*points[i+1]+z*points[i+2];
      if(d>projection)projection=d;
    }
    return projection;
  };
}
