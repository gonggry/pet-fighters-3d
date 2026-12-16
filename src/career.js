// Local, non-competitive rewards. Use Beijing calendar days on every device.
const dayMs=86400000;
export function periods(now=Date.now()){
 const day=Math.floor((now+8*3600000)/dayMs);
 return [day,Math.floor((day+3)/7)];
}
export const titles=["橘日守护者","花间月","竹海宗师","流火无踪","金铃猫王","极地领航员","逐浪之星","雷霆之巅"];
export const outfits=[
 ["skin","月光战衣",100],["gloves","鎏金拳套",160],["intro","旋风亮相",220],
 ["pose","逐星庆祝",300],["frame","星耀头像框",380]
];
export function rookie(){
 return {xp:0,mastery:Array(8).fill(0),day:{},week:{},streak:0,medals:[],wear:[],wins:0,total:0};
}
export function tasks(c,id,now){
 const [d,w]=periods(now);
 return [["每日 · 完成 2 场",c.day.key===d?c.day.games:0,2,40],
 ["每周 · 赢下 5 场",c.week.key===w?c.week.wins:0,5,120],
 ["角色 · 熟练度达到 200",c.mastery[id],200,80]];
}
export const level=x=>1+Math.floor(x/100);
export function award(previous,event,now=Date.now()){
 const c=structuredClone(previous),{id,win,perfect,low,comeback}=event;
 const [day,week]=periods(now);
 if(c.day.key!==day)c.day={key:day,games:0};
 if(c.week.key!==week)c.week={key:week,wins:0};
 const before=tasks(c,id,now);
 c.day.games++;c.week.wins+=Number(win);
 c.streak=win?c.streak+1:0;
 c.total++;c.wins+=Number(win);
 c.mastery[id]+=win?40:20;
 const earned=[];
 const medal=(flag,text)=>{
   if(flag&&!c.medals.includes(text)){c.medals.push(text);earned.push(text);c.xp+=30}
 };
 medal(c.streak>=3,"三连胜");medal(comeback&&win,"逆风翻盘");
 medal(perfect,"完美格挡");medal(win&&low&&perfect,"极限反击");
 c.xp+=win?60:35;
 tasks(c,id,now).forEach(([name,value,target,xp],i)=>{
  if(value>=target&&before[i][1]<target){earned.push(i===2?titles[id]:name);c.xp+=xp}
 });
 for(const [,label,threshold] of outfits)if(previous.xp<threshold&&c.xp>=threshold)earned.push(label);
 return {c,earned,gain:c.xp-previous.xp};
}
const cache=new Map();
export function load(owner){
 let c=cache.get(owner);
 try{c=JSON.parse(localStorage.getItem("arena-career-2:"+owner))??c}catch{}
 if(!c || !Array.isArray(c.mastery)||c.mastery.length!==8||!Array.isArray(c.wear)||!Array.isArray(c.medals)||!Number.isFinite(c.xp))return rookie();
 return safeProfile(c)??rookie();
}
export function save(owner,c){
 cache.set(owner,c);
 try{localStorage.setItem("arena-career-2:"+owner,JSON.stringify(c));return true}catch{return false}
}
export function seasonAt(t=Date.now()){
 const d=new Date(t+28800000);
 const quarter=Math.floor(d.getUTCMonth()/3);
 return {name:["春庭花信","珊瑚浪潮","萤火长夜","极光之巅"][quarter],id:d.getUTCFullYear()+"-Q"+(quarter+1)};
}
export function remember(c,event){
 const next=structuredClone(c);
 next.records=[event,...(c.records||[])].slice(0,50);
 next.usage??=Array(8).fill(0);
next.usage[event.id]++;
 next.damage=(next.damage||0)+event.damage;
 next.combo=Math.max(next.combo||0,event.combo);
 return next;
}
export function usable(c){
 return c && Array.isArray(c.mastery) && c.mastery.length===8 &&
 c.mastery.every(Number.isSafeInteger) && Number.isSafeInteger(c.xp) &&
 Array.isArray(c.medals)&&Array.isArray(c.wear)&&c.day&&c.week&&
 Number.isSafeInteger(c.total)&&Number.isSafeInteger(c.wins)&&
 (!c.records || Array.isArray(c.records)&&c.records.every(e=>e&&Number.isInteger(e.id)&&e.id>=0&&e.id<8&&Number.isFinite(e.time)));
}
export function resolution(local,remote,dirty){
 if(!remote.data)return "upload";
 if(!usable(remote.data))return "invalid";
 if(!dirty)return "download";
 if(JSON.stringify(local)===JSON.stringify(remote.data))return "download";
 return "conflict";
}

export function safeProfile(input){
 if(!usable(input))return null;
 const c=rookie();
 for(const k of ["xp","total","wins","streak","damage","combo","revision"])c[k]=Number.isSafeInteger(input[k])?input[k]:0;
 for(const key of ["mastery","usage"]) c[key]=Array.from({length:8},(_,i)=>Number.isSafeInteger(input[key]?.[i])?input[key][i]:0);
 c.day={key:Number(input.day.key),games:Number(input.day.games)||0};
 c.week={key:Number(input.week.key),wins:Number(input.week.wins)||0};
 c.wear=outfits.filter(([key,,threshold])=>input.wear.includes(key)&&threshold<=c.xp).map(([key])=>key);
 c.medals=input.medals.filter(v=>typeof v==="string");
 c.records=(input.records||[]).slice(0,50).map(({id,time,win,damage,combo,rank,draw})=>({id,time,win:!!win,damage:Number(damage)||0,combo:Number(combo)||0,rank:!!rank,draw:!!draw}));
 c.dirty=!!input.dirty;
 return c;
}
