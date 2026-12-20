// Lab-only projections to the trusted original renderer, never next step inputs.
export function createRidgePlayerFrame(){
 let attempt=0,tick=-1,x=0,facing=1,act="idle",age=0,travel=0;
 let present=null,owner=null;
 return run=>{
  const f=run.snapshot(),m=run.motion();
  if(f.tick!==m.tick)throw new TypeError("inconsistent step");
  if(present&&owner===run&&f.tick===tick)return present;
  if(owner!==run){
   owner=run;attempt=run.attempt;tick=-1;x=0;facing=1;act="idle";age=0;travel=0;
  }
  if(tick>=0&&f.tick!==tick+1)throw new RangeError("call after each physical step");
  const dir=Number(Boolean(m.mask&2))-Number(Boolean(m.mask&1));
  if(dir)facing=dir;
  const nextAct=m.grounded?f.act:"jump";
  age=tick>=0&&act===nextAct?age+1:0;act=nextAct;
  const dx=tick>=0?f.x-x:0;
  const gait=Number(m.grounded&&act==="run"&&dir*dx>0);
  if(gait)travel+=dx*facing;
  x=f.x;tick=f.tick;
  const p=Object.freeze({id:0,x:f.x,y:f.y,vy:m.vy,facing,act,len:0,age,chain:0,
    grounded:m.grounded,run:dir,gait,travel,landed:f.landed});
  present=Object.freeze({attempt,tick,lastMask:m.mask,players:Object.freeze([p])});
  return present;
 };
}
