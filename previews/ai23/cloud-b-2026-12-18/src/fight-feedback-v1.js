// Display-only feedback for ordinary local matches. It observes stamped
// outcomes and never writes physics, input, attack windows, or the event queue.
export const localFeedback=g=>!!g&&g.phase==='fight'&&[2,4].includes(g.p?.length)&&
 !g.mode&&!g.hazard&&!g.boss&&!g.bench&&!g.drill;
const contact=k=>k==='hit'||k==='block'||k==='break'||k==='counter';
const phase=p=>p.len-p.left;
export function fightVoice(e){
 if(e.kind==='dust')return null;
 if(e.kind==='swish')return 'fightWind';
 if(e.kind==='block')return e.n===0?'fightParry':'fightGuard';
 if(e.kind==='hit'&&e.n<=8)return 'fightHit';
 return e.kind;
}
export function createFightFeedback(){
 let tick=-1,round=-1,own=[],stamped=[];
 const clear=()=>{tick=round=-1;own=[];stamped=[];};
 function update(g,depth,touch){
  if(!localFeedback(g)){clear();return {marks:[],released:[]};}
  if(round!==g.round||g.tick<tick){clear();round=g.round;}
  if(g.tick===tick)return {marks:stamped,released:[]};
  if(tick>=0&&g.tick!==tick+1)own=[]; // A skipped/seek/rollback snapshot cannot establish absence.
  tick=g.tick;
  const exact=g.fx.filter(e=>e.tick===g.tick),outcomes=exact.filter(e=>contact(e.kind)),released=[];
  stamped=stamped.filter(m=>g.tick-m.tick<=m.life);
  const keep=m=>{
   const gone=stamped.findIndex(x=>x.anchor===m.anchor);
   if(gone>=0)stamped.splice(gone,1);
   stamped.push(m);if(stamped.length>g.p.length)stamped.shift();
  };
  for(const e of exact) {
   const p=g.p[e.i],target=g.p[e.t];
   if(e.kind==='swish'&&p?.act==='hit'&&p.chain===e.n&&phase(p)===2)own[e.i]={id:p.id,n:e.n,at:g.tick};
   if(!target||!contact(e.kind))continue;
   if(own[e.i])own[e.i].touched=true;
   if(own[e.t])own[e.t].risk=true; // Counter/interruption with ambiguous phase: never fake a whiff.
   const kind=e.kind==='block'?(e.n===0?'parry':'guard'):e.kind==='hit'?'hit':null;
   if(kind===null||target.hp<=0||target.y>.38||e.y>1.7)continue;
   // The old strike/ring is authoritative and remains. These small lower-edge
   // strokes can coexist on different targets without competing for one slot.
   const x=target.x+Math.sign(p.x-target.x)*.47;
   keep({kind,tick:g.tick,key:e.key,anchor:e.t,x,y:target.y+.49,z:depth(e.t),dir:Math.sign(target.x-p.x)||p.dir,life:kind==='parry'?10:8});
  }
  for(let i=0;i<own.length;i++){
   const q=own[i];if(!q)continue;
   const p=g.p[i],last=q.n===3?9:6;
   if(!p||p.id!==q.id||p.hp<=0||p.act!=='hit'||p.chain!==q.n||g.tick-q.at>18){own[i]=null;continue;}
   const f=phase(p);
   if(f===last){
    own[i]=null;
    // A completed stock active phase with neither contact nor interruption.
    // Old projectile impacts from the same actor suppress this optional cue
    // rather than risk a false "miss" under ambiguous simultaneous events.
    if(!q.touched&&!q.risk&&!outcomes.some(e=>e.i===i||e.t===i)){
     const row={kind:'air',tick:g.tick,anchor:i,x:p.x+p.dir*.74,y:p.y+.84,z:depth(i),dir:p.dir,life:7};
     if(p.y<.42&&!stamped.some(m=>m.kind!=='air'&&Math.abs(m.x-row.x)<.48&&Math.abs(m.z-row.z)<.45))keep(row);
     released.push({slot:i,n:q.n,id:p.id,kind:'fightAir',tick:g.tick});
    }
   }else if(f>last)own[i]=null;
  }
  if(touch)touch({tick:g.tick,beat:stamped.map(x=>({...x})),released:released.map(x=>({...x}))});
  return {marks:stamped,released};
 }
 return {update,clear};
}
