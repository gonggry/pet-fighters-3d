export const prompts=Object.freeze({
  tap:"横扫 · 面向守卫，按住防御 L。",
  palm:"重掌 · 面向巡铃卫，按住防御 L。",
  echo:"地波不可防 · 进度条将满时按跳跃 W。",
});

// Read only stage truth. Seven remaining ticks is the earliest *new* jab
// starting next tick with its original age-six contact; still not a hit claim.
export function readCombatCue(state){
  const windup=state.enemies.find(e=>e.active&&e.hp&&e.cast);
  if(windup) return {kind:"warning", enemy:windup.key, text:prompts[windup.cast.move], guardable:windup.cast.guardable};
  const p=state.players[0];
  const recovering=state.enemies.find(e=>e.active&&e.hp&&e.mode==="recover"&&e.until-state.tick>=7);
  if(!recovering)return null;
  const inRange=(recovering.x-p.x)*p.facing>=0&&Math.abs(recovering.x-p.x)<=107&&Math.abs(p.y-recovering.y)<=51;
  if(!inRange)return {kind:"recovering",enemy:recovering.key,text:"敌人正在收招。落地、面向它，靠近后再打。"};
  if(p.act==="hurt"||p.act==="dash"||p.act==="hit")return {kind:"recovering",enemy:recovering.key,text:"敌人正在收招。先等你的动作恢复。"};
  return {kind:"opening",enemy:recovering.key,text:p.act==="guard"?"反打机会：松开防御，再按普攻 J。":"反打机会：按普攻 J。"};
}
export function trueStrikeMessage(move,outcome){
  if(outcome==="blocked")return move==="palm"?"挡住重掌。巡铃卫收招时可反打。":"挡住横扫。守卫收招时可反打。";
  if(outcome==="evaded")return move==="echo"?"你跳过了回声。落地后趁巡铃卫收招反打。":"你跳开了横扫，注意落地时机。";
  if(outcome==="miss")return "走出了危险区，留意对手收招。";
  if(move==="echo")return "地波命中：不能防御，进度条将满时跳。";
  return move==="palm"?"重掌命中：面向巡铃卫按住防御。":"横扫命中：面向守卫按住防御。";
}
