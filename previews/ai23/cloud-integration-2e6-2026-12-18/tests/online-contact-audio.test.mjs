import test from 'node:test';
import assert from 'node:assert/strict';
import {onlineContactAudio,contactMaxAge} from '../src/online-contact-audio.js';
import {match,step,K} from '../src/game.js';

function pilot(ids, guardAfter){
 const g=match(ids),b=ids.length/2,heard=[];
 const listen=onlineContactAudio((...v)=>heard.push(v));
 let start,first,contact;
 for(let f=0;f<255;f++){
   const k=ids.map(()=>0);
   if(g.phase==='fight'){
     if(start===undefined&&g.p[b].x-g.p[0].x<1.72)start=f;
     if(start===undefined){k[0]=K.right;k[b]=K.left;}
     else{k[0]=f===start?K.hit:0;k[b]=f>=start+guardAfter?K.guard:0;}
   }
   step(g,k);
   if(f%3===0){
     const packet=JSON.parse(JSON.stringify(g));
     first??=packet;
     listen(packet);
     listen(packet); // duplicate transport acknowledgments must not double-play
     listen(first); // deliberately stale delivery
   }
   contact??=g.fx.find(e=>e.tick===g.tick&&e.i===0&&e.t===b);
 }
 return {contact,heard,hp:g.p[b].hp};
}
for(const ids of [[0,1],[0,2,1,7]])test(ids.length/2+'v'+ids.length/2+'按键对抗：长按格挡、时机格挡、不格挡、重复与倒序回复',()=>{
 const blocks=pilot(ids,0),precise=pilot(ids,3),unblocked=pilot(ids,100);
 assert.deepEqual([blocks.contact.kind,blocks.contact.n,blocks.heard,blocks.hp],['block',5,[['block',5,0]],100]);
 assert.deepEqual([precise.contact.kind,precise.contact.n,precise.heard,precise.hp],['block',0,[['fightParry',0,0]],100]);
 assert.deepEqual([unblocked.contact.kind,unblocked.heard,unblocked.hp],['hit',[['hit',5,0]],95]);
});

const block=(key,tick,n=0)=>({key,tick,kind:'block',n,i:0,t:1});
const packet=(tick,serial,fx,phase='fight',round=1)=>({tick,serial,fx,p:[{id:3},{id:1}],phase,round});

test('首包、重连、隐藏/恢复的旧事件已消耗；只响随后新盖章的接触',()=>{
 const out=[],listen=onlineContactAudio((...e)=>out.push(e));
 listen(packet(150,1,[block(1,149)]));
 listen(packet(200,2,[block(2,199)]),{resumed:true});
 listen(packet(201,2,[block(2,199)]));
 listen(packet(220,3,[block(3,220)]),{audible:false,visibilityEpoch:1});
 listen(packet(221,4,[block(3,220),block(4,221)]),{visibilityEpoch:2});
 listen(packet(222,4,[block(4,221)]),{visibilityEpoch:2});
 assert.deepEqual(out,[]);
 listen(packet(230,5,[block(4,221),block(5,229)]),{visibilityEpoch:2});
 assert.deepEqual(out,[['fightParry',0,3]]);
});
test('超时丢弃、阈值保留、未来/非法事件不触发、结算后的重赛允许新事件编号',()=>{
 const out=[],listen=onlineContactAudio((...e)=>out.push(e));
 listen(packet(200,0,[]));
 let tick=260;
 listen(packet(tick,4,[block(1,tick-contactMaxAge-1),block(2,tick-contactMaxAge,5),block(3,tick+1),block(4,tick,NaN)]));
 listen(packet(261,4,[block(2,tick-contactMaxAge,5)]));
 listen(packet(500,5,[block(5,500)],'end',2));
 listen(packet(0,0,[],'ready'));
 listen(packet(153,1,[block(1,152)]));
 assert.deepEqual(out,[['block',5,3],['fightParry',0,3]]);
});

test('破盾、防反、终结与技能不改走此路，不重复原实时特效音',()=>{
 const out=[],listen=onlineContactAudio((...e)=>out.push(e));
 listen(packet(200,0,[]));
 const evt=(kind,key,n)=>({kind,key,tick:205,n,i:0,t:1});
 const fx=[evt('power',1,0),evt('counter',2,0),evt('break',3,5),evt('ko',4,0),evt('cast',5,0),evt('hit',6,5)];
 listen(packet(205,6,fx,'round'));
 listen(packet(206,6,fx,'round'));
 assert.deepEqual(out,[['hit',5,3]]);
});
