export function makeBossNameplate(root, readAuthorityBoss){
 const title=root?.querySelector('[data-boss-name]');
 const life=root?.querySelector('progress[data-boss-life]');
 if(!title||!life||typeof readAuthorityBoss!=='function')throw new TypeError('需要名牌节点和权威 Boss 快照读取器');
 root.hidden=true;
 return function draw(){
  const boss=readAuthorityBoss(),name=typeof boss?.name==='string'?boss.name.trim():'';
  if(!(boss?.active===true&&typeof boss.id==='string'&&boss.id.trim()&&name&&Number.isFinite(boss.hp)&&Number.isFinite(boss.maxHp)&&boss.hp>0&&boss.hp<=boss.maxHp)){
   root.hidden=true;return false;
  }
  if(title.textContent!==name)title.textContent=name;
  if(life.max!==boss.maxHp)life.max=boss.maxHp;
  if(life.value!==boss.hp)life.value=boss.hp;
  root.hidden=false;return true;
 };
}
