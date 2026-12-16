import * as T from "three";

// Reference-island eye spacing, centre row, aperture radii and mouth line.
// Reuse the painted lash, brow, pupil, iris and glints. The eyelid moves on
// the actual muzzle: no overlapping eyeballs, sparse vertex search or anchors.
export const landmarks = [
 [55,79,10,14,141],[25,498,14,14,524],[25,831,12,10,854],
 [24,1237,15,12,1262],[29,87,23,17,115],[33,470,13,13,493],
 [31,812,13,12,843],[24,1180,13,11,1206]
];
const profileEyes=[
 [526,78,15,15],[546,497,10,14],[548,828,9,12],[546,1233,12,12],
 [563,87,14,16],[574,469,10,13],[575,811,11,11],[579,1181,12,13]
];
const lash = [0x2b1a14,0x572040,0x171119,0x2a1622,0x452214,0x141a30,0x2a1810,0x33203a];
const lids = [0xb17149,0xffede4,0x3b2e39,0xe26d37,0xeaa34e,0xffede5,0x9b624c,0xeae0e8];
const eyeShader = `
uniform vec4 eyeFrame;  // head X, spacing, row, horizontal radius

varying float lateralView;
uniform vec4 profileEye;
uniform float pivot;
uniform float eyeHeight;
float portraitWeight(vec2 primary,vec3 side){
  vec2 f=vec2(primary.x,1.-primary.y)*vec2(1024.,1536.);
  vec2 l=vec2(side.x,1.-side.y)*vec2(1024.,1536.);
  if(l.x<380.||l.x>650.)return side.z;
  float x=abs(f.x-eyeFrame.x);
  vec2 q=vec2(x-eyeFrame.y,f.y-eyeFrame.z)/vec2(eyeFrame.w,eyeHeight);
  vec2 s=(l-profileEye.xy)/profileEye.zw;
  float organ=1.-smoothstep(1.18,2.07,min(length(q),length(s)));
  float turn=smoothstep(pivot-.014,pivot+.014,abs(lateralView));
  if(eyeFrame.z>440.&&eyeFrame.z<480.) {
    float bill=length((l-vec2(600.,489.))/vec2(18.,22.));
    organ=max(organ,1.-smoothstep(.95,1.35,bill));
  }
  return mix(side.z,turn,organ);
}
uniform vec4 eyePose;   // closure, focus, left/right, up/down
uniform vec3 rimInk;
uniform vec3 lidFur;

uniform float cheer;

vec4 portrait(sampler2D atlas, vec2 primary, vec3 side, bool profile) {
  vec2 uv=profile ? side.xy : primary;
  vec2 texel=vec2(1./1024.,-1./1536.);
  vec2 p=(uv-vec2(0.,1.))/texel;
  float dx=p.x-eyeFrame.x;
  vec2 span=vec2(eyeFrame.w,eyeHeight);
  vec2 q=vec2(abs(dx)-eyeFrame.y,p.y-eyeFrame.z)/span;
  if (profile) {
    span=profileEye.zw;
    q=(p-profileEye.xy)/span;
    q.x=-q.x;
  }
  float radius=length(q*vec2(.96,1.));
  float zone=1.-smoothstep(.93,1.49,radius);
  vec4 base=texture2D(atlas,uv);

  float blink=eyePose.x;
  float focus=eyePose.y;
  float lift=cheer*(.26*q.x*q.x-.19);
  float seamY=.12-.22*q.x*q.x+lift*1.9;
  float openEye=max(.07,1.-blink-.13*focus);
  float height=(q.y+focus*(q.x*.24-.075)-lift-blink*seamY)/openEye;
  float gaze=(1.-smoothstep(.38,1.12,length(q)))*(1.-blink);
  // Limit UV stretch even at full closure; an unbounded sample here
  // picks up the neighboring costume and leaves a rectangular halo.
  vec2 motion=vec2(-eyePose.z*gaze,clamp(height,-1.32,1.32)-q.y-eyePose.w*gaze);
  vec4 c=texture2D(atlas,uv+motion*texel*span*zone);
  float cover=smoothstep(.85,1.1,abs(height))*smoothstep(.0,.22,blink);
  vec3 shade=lidFur*(1.-.12*q.y-.09*q.x*q.x);
  c.rgb=mix(c.rgb,shade,cover);
  float stroke=(1.-smoothstep(.04,.17,abs(q.y-seamY)))*(1.-smoothstep(.79,1.05,abs(q.x)));
  c.rgb=mix(c.rgb,rimInk,stroke*smoothstep(.68,.97,blink));
  return mix(base,c,zone);
}
`;
export function gaze(skull,id,cx){
 const [ex,ey,w,h]=landmarks[id];
 const base=skull.material, m=base.clone();
 const pose=new T.Vector4(0,0,0,0), cheer={value:0};
 m.onBeforeCompile=shader=>{
   base.onBeforeCompile(shader);
   Object.assign(shader.uniforms,{
     eyeFrame:{value:new T.Vector4(cx,ex,ey,w)},eyePose:{value:pose},
     profileEye:{value:new T.Vector4(...profileEyes[id])},
     pivot:{value:[.355,.746,.75,.756,.767,.765,.751,.761][id]},
     eyeHeight:{value:h},rimInk:{value:new T.Color(lash[id])},
     lidFur:{value:new T.Color(lids[id])},cheer,
   });
   shader.vertexShader="varying float lateralView;\n"+shader.vertexShader.replace("seam=profileUv;","seam=profileUv; lateralView=normalize(modelViewMatrix[0].xyz).z;");
   shader.fragmentShader=eyeShader+shader.fragmentShader
     .replace("texture2D(map,seam.xy),seam.z","texture2D(map,seam.xy),portraitWeight(vMapUv,seam)")
     .replace("texture2D(emissiveMap,seam.xy).rgb,seam.z","texture2D(emissiveMap,seam.xy).rgb,portraitWeight(vEmissiveMapUv,seam)")
     .replace("texture2D(map,vMapUv)","portrait(map,vMapUv,seam,false)")
     .replace("texture2D(emissiveMap,vEmissiveMapUv)","portrait(emissiveMap,vEmissiveMapUv,seam,false)")
     .replace("texture2D(map,seam.xy)","portrait(map,vMapUv,seam,true)")
     .replace("texture2D(emissiveMap,seam.xy)","portrait(emissiveMap,vEmissiveMapUv,seam,true)");
 };
 m.customProgramCacheKey=()=>"turnaround-portrait-21";
 m.bumpScale=.011;
 skull.material=m;
 let last,previous;
 const target=new T.Vector4(0,0,0,0);
 return (t,{hurt=0,guard=0,attack=0,win=0,ko=0}={},turn=0,lean=0)=>{
   const dt=t-last;
   const [blink,,focus]=skull.morphTargetInfluences;
   target.set(Math.max(blink,win*.41),focus,
      .054*Math.sin(t*.83+id)+.022*Math.sin(t*2.1+id*1.7)+T.MathUtils.clamp(turn,-1,1)*.13,
      .025*Math.sin(t*.7+id)+T.MathUtils.clamp(lean,-1,1)*.083-.08*win);
   if(dt===0 && previous===win && target.equals(m.userData.lastPose))return;
   (m.userData.lastPose??=new T.Vector4()).copy(target);
   const k=(last===undefined||dt<0||dt>.5)?1:1-Math.exp(-(dt||1/60)*(hurt>.2||ko?36:21));
   last=t;previous=win;
   pose.lerp(target,k);
   // The blink envelope is already smooth. Do not low-pass its peak away.
   pose.x=target.x;
   cheer.value+=(win-cheer.value)*k;
 };
}
