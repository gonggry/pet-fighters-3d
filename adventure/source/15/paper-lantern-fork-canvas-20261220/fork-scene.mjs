// Independent 2.5D scene for the Paper Lantern Fork. No role assets, timers, network, DOM, input, or rules.
export const PAPER_FORK_CANVAS=Object.freeze({width:940,height:414,floorY:313});
const {width:W,height:H,floorY:G}=PAPER_FORK_CANVAS;
const ID="paper-lantern-fork";
const keys=["fork","shortcut","detour","boss"];
const phaseOK=new Set([...keys,"exit","cleared","failed"]);
const num=Number.isFinite;
const range=p=>Array.isArray(p)&&p.length===2&&p.every(num)&&p[0]<p[1];
const P=Object.freeze({
 sky:"#1B2634",mist:"#233344",mist2:"#273548",shadow:"#141D29",water:"#23293B",support:"#252734",
 paperShade:"#403D50",paperRib:"#585367",wood:"#3B3A47",edge:"#B0A7A0",deepWood:"#282733",
 quietRail:"#C2CDCA",boardInk:"#282631",routeInk:"#2B2834",routeShort:"#EDCFAD",routeLong:"#C6D6D0",
 signBG:"#201F2B",warn:"#FBE5BC",hot:"#EEC89C",work:"#462931",slat:"#2E323E",
 bodyDark:"#343246",paper:"#786579",fold:"#906E7B",closed:"#877D8D",target:"#CEBFC2",ready:"#FFEDCB",hardware:"#181B27",
 exit:"#E2ECDD"
});
function polygon(c,xy,color){
 c.beginPath();c.moveTo(...xy[0]);for(let i=1;i<xy.length;i++)c.lineTo(...xy[i]);c.closePath();
 c.fillStyle=color;c.fill();
}
function lines(c,xys,color,width=2){
 c.beginPath();for(const xy of xys){c.moveTo(...xy[0]);for(let i=1;i<xy.length;i++)c.lineTo(...xy[i]);}
 c.strokeStyle=color;c.lineWidth=width;c.lineCap="butt";c.lineJoin="miter";c.stroke();
}
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
function rim(c,x,y,w,h,col,width=2){c.strokeStyle=col;c.lineWidth=width;c.strokeRect(x,y,w,h);}
function bounded(v,lo,hi){return num(v)&&v>=lo&&v<=hi;}
function readLayout(m){
 if(m?.floor!==G||m.width!==W||m.height!==H||!keys.every(k=>range(m.bounds?.[k])))
  throw RangeError("Expected the Paper Lantern Fork's four authoritative section bounds and original Canvas units");
 const bounds=Object.freeze(Object.fromEntries(keys.map(k=>[k,Object.freeze([...m.bounds[k]])])));
 const l=Math.min(...keys.map(k=>bounds[k][0])),r=Math.max(...keys.map(k=>bounds[k][1]));
 if(r-l>W-80||!(bounds.fork[0]<0&&0<bounds.fork[1])||bounds.detour[1]!==0||bounds.shortcut[0]!==0)
  throw RangeError("Expected a centered fork with left detour, right shortcut and independently bounded reunion");
 const scroll=(l+r-W)/2;
 return {bounds,camera:Object.freeze({scroll,floorY:G,screenX:x=>x-scroll,screenY:y=>G-y})};
}
function setting(c,L,R,sector){
 rect(c,0,0,W,H,P.sky);
 polygon(c,[[0,224],[95,167],[179,185],[252,155],[324,178],[430,164],[515,187],[602,151],[685,189],[792,164],[940,205],[940,291],[0,291]],P.mist);
 polygon(c,[[0,250],[128,229],[259,242],[362,219],[498,240],[594,220],[724,245],[835,212],[940,236],[940,295],[0,295]],P.mist2);
 rect(c,0,G+21,W,H-G-21,P.water);rect(c,0,H-20,W,20,P.shadow);
 if(sector==="boss"){
  const x=(L+R)/2;
  polygon(c,[[x-87,192],[x-68,171],[x-32,166],[x,148],[x+32,166],[x+68,171],[x+87,192],[x+55,185],[x+26,184],[x,174],[x-27,183],[x-57,186]],P.paperShade);
 }
 const posts=sector==="fork"?[L-45,R+45]:[L-34,R+30];
 for(const x of posts){
  rect(c,x-2,137,4,100,P.mist2);
  polygon(c,[[x-9,144],[x-5,137],[x+5,137],[x+9,144],[x+8,159],[x+4,164],[x-4,164],[x-8,159]],P.paperShade);
  lines(c,[[[x-4,144],[x-4,159]],[[x+4,144],[x+4,159]]],P.paperRib,1.4);
 }
}
function floor(c,L,R,sector){
 // Only the authority-supplied top of the physical segment is painted. Decorative support never projects outside it.
 rect(c,L,G,R-L,30,P.deepWood);rect(c,L,G,R-L,18,P.wood);
 rect(c,L,G-1,R-L,2,P.edge);
 polygon(c,[[L,G+18],[R,G+18],[R-5,G+28],[L+5,G+28]],P.support);
 if(sector==="detour"){
  lines(c,[[[L+2,G+6],[R-2,G+6]],[[L+2,G+15],[R-2,G+15]]],P.quietRail,3.2);
  for(let x=L+18;x<R-12;x+=28)rect(c,x,G+7,3,8,P.boardInk);
 }else{
  for(let x=L+8;x<R-5;x+=19)rect(c,x,G+2,2,14,P.slat);
 }
}
function routeBadge(c,x,short){
 const y=G+38,col=short?P.routeShort:P.routeLong;
 rect(c,x-13,y-9,26,18,P.routeInk);
 if(short){
  lines(c,[[[x,y-6],[x+8,y],[x,y+6],[x-8,y],[x,y-6]]],col,3.2);
 }else{
  // Equal-length rails, not the diagonal fill reserved for live danger.
  lines(c,[[[x-8,y-3],[x+8,y-3]],[[x-8,y+3],[x+8,y+3]]],col,3.2);
 }
}
function danger(c,L,R,shape,hot,sectionL,sectionR){
 const y=G+5,b=G+20,d=R-L;
 c.save();
 try{
  c.beginPath();c.rect(L,y,d,b-y);c.clip();
  if(hot){
   rect(c,L,y,d,b-y,P.work);
   const xs=[];
   for(let x=L-14;x<R;x+=9)xs.push([[x,b],[x+14,y]]);
   lines(c,xs,P.hot,4.4);
   rect(c,L,y,Math.min(2,d),b-y,P.hot);rect(c,Math.max(L,R-2),y,Math.min(2,d),b-y,P.hot);
  }else{
   const d2=Math.min(7,Math.max(2,d*.31)),l=L+1.4,r=R-1.4,t=y+2,bot=b-2;
   const corners=[[[l+d2,t],[l,t],[l,t+5]],[[r-d2,bot],[r,bot],[r,bot-5]]];
   lines(c,corners,P.signBG,5.6);lines(c,corners,P.warn,3.2);
  }
 }finally{c.restore();}
 // A hanging sign points at the center of the REAL band. Its width never paints a false floor/actor hit box.
 c.save();
 try{
  c.beginPath();c.rect(sectionL,G+21,sectionR-sectionL,41);c.clip();
  const x=(L+R)/2,t=G+34,cy=G+43,col=hot?P.hot:P.warn;
  lines(c,[[[x,b+1],[x,t]]],col,2.7);
  const plaque=[[x-14,t],[x+14,t],[x+13,t+17],[x,t+21],[x-13,t+17]];
  polygon(c,plaque,hot?P.work:P.signBG);
  if(hot)lines(c,[[...plaque,plaque[0]]],col,2.2);
  const glyph=shape==="bar"?[[[x-8,cy-2],[x+8,cy-2]],[[x-8,cy+3],[x+8,cy+3]]]:
   shape==="corner"?[[[x-7,cy-5],[x-7,cy+3],[x+5,cy+3]]]:
   [[[x-9,cy-3],[x-4,cy+3],[x,cy]],[[x,cy],[x+4,cy+3],[x+9,cy-3]]];
  lines(c,glyph,col,3.5);
 }finally{c.restore();}
}
function boss(c,f,sx,sy,L,R){
 const a=f.boss;if(!a||!bounded(a.x,L,R)||!bounded(a.y,12,G-25)||!num(a.hp))return;
 const x=sx(a.x),y=sy(a.y);
 if(a.hp<=0){
  polygon(c,[[x-32,G-2],[x-22,G-17],[x-3,G-21],[x+20,G-17],[x+32,G-2]],P.bodyDark);
  lines(c,[[[x-19,G-10],[x+19,G-10]]],P.fold,3);return;
 }
 polygon(c,[[x-7,y+14],[x-16,y+5],[x-35,y+9],[x-44,y-8],[x-23,y-7],[x-17,y-22],
  [x,y-30],[x+17,y-22],[x+23,y-7],[x+44,y-8],[x+35,y+9],[x+16,y+5],[x+7,y+14],
  [x+11,G-3],[x-11,G-3]],P.bodyDark);
 polygon(c,[[x-21,y-3],[x-14,y-19],[x,y-23],[x+14,y-19],[x+21,y-3],[x+13,y+11],[x-13,y+11]],P.paper);
 lines(c,[[[x-38,y-5],[x-24,y+2],[x-17,y-3]],[[x+17,y-3],[x+24,y+2],[x+38,y-5]]],P.fold,3);
 rect(c,x-12,y-11,4,3,P.target);rect(c,x+8,y-11,4,3,P.target);
 // The center is at the authoritative chest height. An exposed shell is not necessarily attackable.
 rect(c,x-7,y-6,14,12,P.hardware);
 rect(c,x-5,y-4,10,8,a.coreOpen===true?P.target:P.closed);
}
function objective(c,f,sx,sy,L,R){
 const p=f.target;
 if(!p||!["latch","tether","core"].includes(p.kind)||!bounded(p.x,L,R)||!bounded(p.y,12,G-25)||
  !Array.isArray(p.stand)||p.stand.length!==2||!p.stand.every(num)||p.stand[0]>p.stand[1]||p.stand[0]<L||p.stand[1]>R)return;
 if(p.kind==="core"&&f.boss?.coreOpen!==true)return;
 const x=sx(p.x),y=sy(p.y),l=sx(p.stand[0]),r=sx(p.stand[1]);
 const legal=f.canAttack===true&&f.paused!==true&&f.phase!=="failed"&&f.phase!=="cleared";
 if(p.kind==="latch")polygon(c,[[x-8,y-7],[x+8,y-7],[x+7,y+5],[x,y+9],[x-7,y+5]],P.hardware);
 if(p.kind==="tether"){
  lines(c,[[[x,y-20],[x-2,y-6]]],P.fold,3);rect(c,x-6,y-6,12,12,P.hardware);
 }
 if(p.kind==="core"){
  rect(c,x-5,y-4,10,8,legal?P.ready:P.target);
 }else{
  rect(c,x-4,y-3,8,6,legal?P.ready:P.target);
 }
 if(legal){
  // Pins and deck strip are presentation, not a widened attack body or stand range.
  lines(c,[[[x-10,y-5],[x-10,y+5]],[[x+10,y-5],[x+10,y+5]]],P.ready,3);
  c.save();
  try{c.beginPath();c.rect(l,G+3,r-l,6);c.clip();rect(c,l,G+4,r-l,4,P.ready);}finally{c.restore();}
 }
}
function gate(c,x){
 rect(c,x-8,G-29,16,27,P.signBG);
 rim(c,x-7,G-28,14,26,P.exit,2.7);
 lines(c,[[[x-3,G-21],[x+3,G-15],[x-3,G-9]]],P.exit,2.7);
}
function hazard(f,where,lo,hi){
 const p=f.warning;
 if(!p||!(p.phase==="warning"||p.phase==="active")||!num(p.min)||!num(p.max)||p.min>=p.max||
  !(where==="shortcut"&&["bar","corner"].includes(p.shape)||where==="boss"&&p.shape==="wing"))return null;
 // Malformed/stale cross-section target does not become a warning by clipping to a different physical section.
 if(p.min<lo||p.max>hi)return null;
 return p;
}

/** Read-only view. The actor remains on its existing transparent Canvas, using the same fixed camera. */
export function createPaperLanternForkView(layout){
 const {bounds,camera}=readLayout(layout),sx=camera.screenX,sy=camera.screenY;
 function draw(c,f,{reducedMotion=false}={}){
  if(!c||f?.stageId!==ID||!phaseOK.has(f.phase)||!keys.includes(f.scene))return false;
  const sector=f.scene,[l,r]=bounds[sector],L=sx(l),R=sx(r),w=hazard(f,sector,l,r);
  c.save();
  try{
   c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation="source-over";
   // State silhouettes are static in both motion modes. Camera and color never follow a clock.
   setting(c,L,R,sector);floor(c,L,R,sector);
   if(sector==="fork"){routeBadge(c,L+12,false);routeBadge(c,R-12,true);}
   if(w)danger(c,sx(w.min),sx(w.max),w.shape,w.phase==="active",L,R);
   if(sector==="boss")boss(c,f,sx,sy,l,r);
   objective(c,f,sx,sy,l,r);
   if(sector==="boss"&&f.exitOpen===true&&bounded(f.exitX,l,r))gate(c,sx(f.exitX));
   return true;
  }finally{c.restore();}
 }
 return Object.freeze({camera,draw});
}
