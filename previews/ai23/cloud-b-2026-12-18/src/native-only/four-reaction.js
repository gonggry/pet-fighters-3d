// Read-only presentation eligibility shared by the two isolated native rigs.
// "Qualified" is a witnessed light grounded event, not contact/animation validation.
const EPS=2e-7, ground=p=>p&&p.hp>0&&p.y===0&&Math.abs(p.vy)<=EPS&&!p.landed;
const watched=new Set(["block","hit","break","counter","parry"]);
const eq=(a,b)=>Math.abs(a-b)<EPS;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const read=(p,g)=>({...Object.fromEntries(["x","y","vx","vy","hp","shield","left","len","landed","act","id","team","dir","run"].map(k=>[k,p[k]])),tick:g.tick,freeze:g.freeze});
const stopped=(a,b)=>a.freeze>0&&b.freeze===a.freeze-1&&["x","y","vx","vy","hp","shield","left","len","id","dir","act"].every(k=>a[k]===b[k]);
export function reactionEnvelope(age){return smooth(age/3)*(1-smooth((age-3)/10));}
export function fourReaction(slot,role){
 let previous=null,r=null,verdict=null;
 function reset(){previous=r=verdict=null;}
 function step(g){
  const self=g?.p?.[slot];
  if(g?.p?.length!==4||g.phase!=="fight"||self?.id!==role||!self.hp){reset();return null;}
  const n=read(self,g),p=previous;previous=n;
  if(p?.tick===n.tick)return verdict;
  if(!p||n.tick!==p.tick+1)r=null;
  const events=g.fx.filter(e=>e.tick===n.tick&&e.t===slot&&watched.has(e.kind));
  const why=reason=>(r=null,verdict={kind:"unsupported",reason,effectTick:n.tick});
  if(events.length){
   if(events.length!==1)return why("multiple fresh effects on this target");
   const e=events[0],source=g.p[e.i],amount=e.n;
   if(!p||p.tick+1!==n.tick||!source||e.i===slot||source.team===n.team)return why("missing consecutive opposing source");
   if(!ground(p)||!ground(n)||p.dir!==n.dir||p.freeze||Math.abs(n.x-p.x)>.044||Math.abs(p.vx)>.003||
      Math.abs(n.x)>4.65||Math.abs(n.vx)>.18||n.run||p.run)
     return why("non-stationary, wall, airborne or changed-facing contact");
   if(e.kind==="block"){
    const realShield=amount>0&&amount<=13&&n.act==="guard"&&p.act==="guard"&&n.left===0&&n.freeze===3&&
      n.hp===p.hp&&n.shield>0&&n.shield<p.shield&&eq(n.shield,p.shield-amount*(source.id===2?3.85:3.4)-4);
    if(!realShield)return why("timed parry or shield-only change not attributable");
   }else if(e.kind==="hit"){
    const realHit=amount>=2&&amount<=13&&["guard","idle"].includes(p.act)&&n.act==="hurt"&&n.freeze>0&&
      n.len===14&&n.left===14&&n.hp===p.hp-amount;
    if(!realHit)return why("not a single light grounded HP hit");
   }else return why("unvalidated counter, parry or break");
   r={kind:e.kind,effectTick:e.tick,sourceSlot:e.i,sourceId:source.id,targetSlot:slot,amount,
    hpBefore:p.hp,hpAfter:n.hp,shieldBefore:p.shield,shieldAfter:n.shield,actualFreeze:n.freeze,referenceVx:Math.abs(n.vx),dir:n.dir,sourceAct:p.act,thrust:Math.sign(n.vx)||Math.sign(n.x-source.x)||-n.dir,age:0};
   return verdict={...r,phase:"contact",force:0,knockbackFraction:1};
  }
  if(!r)return verdict=null;
  if(n.tick!==p.tick+1||!ground(n)||n.dir!==r.dir||n.hp!==r.hpAfter||Math.abs(n.x)>4.65||
    Math.abs(n.x-p.x)>.18||n.run||n.act!==(r.kind==="hit"?"hurt":"guard"))
    return r=null,verdict=null;
  if(stopped(p,n))return verdict={...verdict,phase:"held"};
  // Other-seat hitstops can add a new freeze while this actor still advances.
  // Expose the interval as not covered rather than extrapolate through it.
  if(n.freeze>0||p.freeze>0||n.shield!==r.shieldAfter&&r.kind==="block")
   return why("interrupted by another hit-stop or shield change");
  if(r.kind==="hit"&&(n.len!==14||n.left!==p.left-1||n.left<=0))return why("hurt timer not decaying on the authority");
  if(Math.abs(n.vx)>Math.abs(p.vx)+EPS)return why("pushback did not decay");
  if(++r.age>13)return r=null,verdict=null;
  const fraction=r.referenceVx>EPS?Math.min(1,Math.abs(n.vx)/r.referenceVx):0;
  return verdict={...r,phase:r.age<=3?"absorb":"recover",force:reactionEnvelope(r.age),knockbackFraction:fraction,remaining:n.left};
 }
 return {step,reset,get last(){return verdict;}};
}
