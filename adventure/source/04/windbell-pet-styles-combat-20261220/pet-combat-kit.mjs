// Windbell's first solo guard only. This file is not a PvP controller or an item store.
const move=(id,roleId,activeAt,lock,reach,approach,caption)=>Object.freeze({id,roleId,activeAt,lock,reach,approach,caption});
const moves=Object.freeze({
 'lulu-riposte':move('lulu-riposte',0,3,12,104,0,'回铃快拳'),
 'feifei-step':move('feifei-step',3,4,15,84,32,'踏风双刃'),
 'niangao-sweep':move('niangao-sweep',4,10,25,142,0,'横扫木槌'),
});
export const contract=Object.freeze({trial:'bridge-guard-pet-styles-v1',roles:Object.freeze([0,3,4])});
export function enableFirstGuardStyle(option,roleId){
 return option===contract.trial&&contract.roles.includes(roleId);
}
function eligible(s,p){
 return s.petStyleTrial===contract.trial&&s.levelId==='windbell-crossing'&&s.players?.length===1&&s.players[0]===p&&p.seat===0&&s.status==='playing'&&!s.gateOpen&&s.enemies?.[0]?.key==='bridge-guard'&&s.enemies[0].active&&s.enemies[0].hp>0;
}
export function nextPetMove(s,p,when=s.tick){
 if(!eligible(s,p)||!p.grounded)return null;
 const dx=(s.enemies[0].x-p.x)*p.facing;
 if(dx<0||dx>155)return null;
 if(p.id===0&&Number.isInteger(p.petLastBlock)&&when>=p.petLastBlock&&when-p.petLastBlock<=9)return moves['lulu-riposte'];
 if(p.id===3)return moves['feifei-step'];
 if(p.id===4)return moves['niangao-sweep'];
 return null;
}
export function latchPetMove(s,p){
 const m=nextPetMove(s,p);
 if(m){p.petMove=m.id;if(p.id===0)delete p.petLastBlock;}
 return m;
}
export function petMoveFor(p){
 return p.act==='hit'&&p.petMove&&Object.hasOwn(moves,p.petMove)&&moves[p.petMove].roleId===p.id?moves[p.petMove]:null;
}
export function notePetBlock(s,p,attacker,outcome){
 if(p.id===0&&outcome==='blocked'&&attacker===s.enemies[0]&&eligible(s,p))p.petLastBlock=s.tick;
}
export function petHitVelocity(p,d){
 const m=petMoveFor(p);
 if(m?.id==='feifei-step'&&p.age<m.activeAt)return p.facing*8;
 if(m?.id==='niangao-sweep'&&p.age<=m.activeAt)return 0;
 return d*3;
}
