import {K} from "./game.js";

const GOAL=3;
export const jumpAllowed=g=>!!g?.drill && !g.trial && !g.drill.block &&
  !g.drill.pace && !g.hazard && !("returnFire" in g.drill) && g.p.length===2;
const guide = Object.freeze({
  ready:["jump","点按跳跃"], held:["jump","松开跳跃键再跳"], air:[null,"空中 · 等待落地"],
  stand:[null,"松开移动键站稳"], recover:[null,"等待动作恢复"], retry:[null,"可点「再练」重来"],
  finish:[null,"已完成 · 可再练"], other:[null,"等待落地后再跳"],
});
export function jumpSession(g){
 const hero=g.p[0], inAir=hero.y>0;
 return {tick:g.tick, wasAir:inAir, phase:inAir?"other":"ready", n:0,
   result:["jump-ready","跳跃 0 / "+GOAL], cue:inAir?guide.other:guide.ready};
}
export function readJump(s,g){
  if(!s || !jumpAllowed(g) || s.tick===g.tick || s.n===GOAL) return false;
  const p=g.p[0], airborne=p.y>0, up=p.vy>0;
  // Observe real simulation state, not browser input. A normal voluntary jump
  // enters the jump action while rising from the floor. A hit, launch, dash,
  // or activation mid-flight is not a qualifying take-off.
  s.tick=g.tick;
  if(!s.wasAir && airborne) s.phase=up && p.act==="jump" && !p.bounced ? "air" : "other";
  if(airborne && (p.act==="hurt" || p.bounced)) s.phase="other";
  if(s.wasAir && !airborne)
    s.phase=s.phase==="air" && p.landed>0 && p.act!=="hurt" ? "settle" : "ready";
  const justLanded=s.wasAir&&!airborne;
  s.wasAir=airborne;
  if(s.phase==="settle" && !justLanded && !p.run && Math.abs(p.vx)<.022 &&
      !p.left && (p.act==="idle" || p.act==="guard")){
    s.n++;
    s.phase=s.n===GOAL?"done":"rest";
  }
  let kind="jump-ready", label="跳跃 "+s.n+" / "+GOAL;
  let cue=p.prev & K.jump ? guide.held : guide.ready;
  if(s.phase==="air"){kind="jump-air";label="已起跳";cue=guide.air;}
  else if(s.phase==="other"){kind="jump-air";label="当前在空中";cue=guide.other;}
  else if(s.phase==="settle"){
    kind="jump-land";label="已落地";cue=p.run || Math.abs(p.vx)>=.022 ? guide.stand : guide.recover;
  } else if(s.phase==="rest"){kind="jump-plant";label="站稳 "+s.n+" / "+GOAL;}
  else if(s.phase==="done"){kind="jump-done";label="完成 "+s.n+" / "+GOAL;cue=guide.finish;}
  const changed=s.result[0]!==kind || s.result[1]!==label || s.cue!==cue;
  if(changed){s.result=[kind,label];s.cue=cue;}
  return changed;
}