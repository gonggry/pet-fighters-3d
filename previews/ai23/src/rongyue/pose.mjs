// The observer never writes to game or input. Frames are counted from actual
// completed engine steps, not wall clock, keyboard edges or simulated guesses.
export const RABBIT_ID = 1;
export const LAST_FRAME = 60, HOLD_FRAME = 32;
const EPS = 2e-7;
const supported = new Set(["idle", "guard"]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function packet(game, seat = 0) {
  const p=game?.p?.[seat];
  if(!p)return null;
  return {tick:game.tick,phase:game.phase,freeze:game.freeze|0,
    id:p.id,act:p.act,x:p.x,y:p.y,vx:p.vx,vy:p.vy,dir:p.dir,run:p.run|0,
    gait:p.gait||0,landed:p.landed|0,left:p.left|0,len:p.len|0,
    prev:p.prev|0,hp:p.hp,shield:p.shield,stride:p.stride};
}

export function shape() {
  let prev=null, frame=1, v=0, entered=false, full=false, settled=0;
  let read={frame:1,prior:1,clean:false,mode:"legacy",reason:"fresh",tick:-1};
  const clear=()=>{prev=null;frame=1;v=0;entered=false;full=false;settled=0;};
  function reset(){clear();read={frame:1,prior:1,clean:false,mode:"legacy",reason:"fresh",tick:-1};}
  function observe(q, validatedTravel = false) {
    if(!q) { reset();return read; }
    if(prev?.tick===q.tick)return read;
    const finish=(mode,reason,prior=frame)=>{
      prev=q;return (read={frame,prior,mode,reason,clean:mode!=="legacy",tick:q.tick});
    };
    const old=prev;
    const frozen=!!(q.freeze||old?.freeze);
    if(old && q.tick!==old.tick+1){clear();return finish("legacy","gap");}
    if(q.id!==RABBIT_ID || q.phase!=="fight" || q.hp<=0 || !supported.has(q.act)){
      clear(); return finish("legacy",q.act||"out");
    }
    // Running guard is real, but this particular clip has fixed shoes. A
    // release while crossing the dummy can change facing on the next tick.
    // Require validated stationary frames on both sides of any change.
    if((!validatedTravel && (q.run || q.gait>EPS)) || q.landed || Math.abs(q.vx)>EPS ||
       Math.abs(q.y)>EPS || Math.abs(q.vy)>EPS ||
       (old && (q.dir!==old.dir || (!validatedTravel && Math.abs(q.x-old.x)>EPS) || Math.abs(q.y-old.y)>EPS))){
      clear();return finish("legacy","stationary-required");
    }
    if(!entered){
      // Never display a sudden deep pose if the key was held before eligibility.
      if(q.act!=="idle" || frozen){settled=0;return finish("legacy","wait-idle");}
      if(++settled<3) return finish("legacy","settle");
      entered=true;
    }
    if(frozen)return finish(read.clean ? read.mode : "ready","freeze",frame);
    // F60 and F1 are the audited common endpoint. Wrap only after a draw can
    // observe F60; never interpolate from end to start across the whole clip.
    if(frame===LAST_FRAME && !full)frame=1;
    const prior=frame;
    const target=q.act==="guard"?HOLD_FRAME:full?LAST_FRAME:1;
    if(frame===target) v=0;
    else {
      const delta=target-frame;
      // Retime the verified Blender trajectory. Ease a reversal instead
      // of jumping from an interrupted raise to a fully lowered posture.
      const wanted=Math.sign(delta)*Math.min(1.25, Math.sqrt(Math.abs(delta)));
      v+=clamp(wanted-v,-.5,.5);
      const n=clamp(frame+v,1,LAST_FRAME);
      if((delta>0&&n>=target)||(delta<0&&n<=target)){ frame=target; v=0; }
      else frame=n;
    }
    if(q.act==="guard" && frame===HOLD_FRAME)full=true;
    if(q.act==="idle" && frame===LAST_FRAME)full=false;
    return finish(q.act==="guard"?(frame===HOLD_FRAME?"hold":"lower"):
      frame===1||frame===LAST_FRAME?"ready":"rise",
      q.act==="guard"?"real-guard":frame===1||frame===LAST_FRAME?"settled":"released",prior);
  }
  function resume(q, f, speed=0){
    prev=q;frame=clamp(f,1,LAST_FRAME);v=speed;entered=true;settled=3;full=q.act==="guard"&&frame===HOLD_FRAME;
    read={frame,prior:frame,clean:true,mode:q.act==="guard"?"hold":"rise",reason:"touchdown-handoff",tick:q.tick};
  }
  return {observe,reset,resume,get current(){return read;}};
}

// Copy a presentation anchor only. Keeping scale positive preserves the
// actual handedness and folded ear on its authored side.
export function yaw(dir){return 1.018 * (dir<0?-1:1);}
export const BODY_SCALE = .68;


