// Original single-player wooden mallet impact. Presentation only: this module
// never reads events, performs hit testing, advances time, or draws real weapons.
const normalAlpha=[.89,.95,.86,.71,.52,.36,.22],quietAlpha=[.70,.70,.70,.62,.50,.36,.22];
const tail=[0,0,.05,.19,.37,.54,.69];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const curve=(a,b,c,t)=>mix(mix(a,b,t),mix(b,c,t),t);
export function getNiangaoImpactShape(hit,{camera,floor,reducedMotion=false}={}){
 if(!hit||![hit.heroX,hit.heroY,hit.targetX,hit.targetY,camera,floor].every(Number.isFinite)||
   (hit.facing!==1&&hit.facing!==-1)||!Number.isInteger(hit.age)||hit.age<0||hit.age>6)return null;
 const d=(hit.targetX-hit.heroX)*hit.facing,dy=hit.targetY-hit.heroY;
 // Grounded bridge guard. Never invent a shockwave at point blank, after a
 // crossing, off a ledge, or between characters who are no longer in range.
 if(d<109||d>146||Math.abs(dy)>10)return null;
 const end=d-24,start=62,length=end-start;
 const t=reducedMotion?0:tail[hit.age],mid=start+length*.49;
 const yStart=-48,yMid=-13-dy*.65,yEnd=-17-dy;
 // The tucked 62,48 start is behind the real near-hand hammer at its contact pose;
 // the upper original actor naturally masks the overlap instead of leaving a gap.
 const intensity=clamp((d-101)/22,.38,1);
 return {
  screenX:hit.heroX-camera,screenY:floor-hit.heroY,facing:hit.facing,
  ax:curve(start,mid,end,t),ay:curve(yStart,yMid,yEnd,t),
  bx:mix(mid,end,t),by:mix(yMid,yEnd,t),end,yEnd,
  width:(reducedMotion?3.35:4.45)*(.72+.28*intensity),
  alpha:(reducedMotion?quietAlpha:normalAlpha)[hit.age]*(.67+.33*intensity),
  fleck:!reducedMotion&&hit.age<4&&length>27,quiet:!!reducedMotion,
 };
}
function taper(cx,ax,ay,bx,by,ex,ey,w){
 cx.beginPath();cx.moveTo(ax,ay);
 cx.quadraticCurveTo(bx,by-w*.78,ex,ey-w*.30);
 cx.quadraticCurveTo(ex+.30,ey,ex,ey+w*.22);
 cx.quadraticCurveTo(bx,by+w,ax,ay);
 cx.closePath();cx.fill();
}
/** Draw into the lower stage canvas ahead of the guard and below the hero.
 * A caller passes a previously verified, captured hit snapshot; never call this
 * from an input edge, hurt state or unconfirmed throw. Ages 0…6 simulation ticks.
 * The 940-game-pixel positions already compensate for the original 0.61 rig scale. */
export function paintNiangaoImpact(cx,hit,view){
 const q=getNiangaoImpactShape(hit,view);if(!q||!cx||typeof cx.save!=='function')return false;
 const {ax,ay,bx,by,end,yEnd,width}=q;
 cx.save();
 try{
  cx.translate(q.screenX,q.screenY);cx.scale(q.facing,1);
  cx.globalAlpha*=q.alpha;
  // Dark under-colour separates the warm woodgrain from the light bridge.
  cx.fillStyle='#674439';taper(cx,ax,ay,bx,by,end,yEnd,width*1.20);
  cx.fillStyle=q.quiet?'#d7a961':'#f2bc65';taper(cx,ax+.2,ay-.2,bx,by-.55,end,yEnd-.2,width*.86);
  if(!q.quiet){
   cx.fillStyle='#ffe9a5';
   taper(cx,mix(ax,bx,.56),mix(ay,by,.56)-.2,mix(bx,end,.32),mix(by,yEnd,.30)-.34,end-.15,yEnd-.45,width*.42);
  }
  if(q.fleck){
   // A single short chip settles below the point of contact; no particle loop,
   // screen flash, additive blend, shader, or motion on accessibility mode.
   cx.fillStyle='#cc9250';taper(cx,end-12,yEnd+3.4,end-8,yEnd+6.4,end-2,yEnd+3.9,1.25);
  }
 }finally{cx.restore();}
 return true;
}
