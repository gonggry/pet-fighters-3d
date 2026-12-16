import {build} from "esbuild";
import {mkdirSync,writeFileSync} from "node:fs";
const entry=`
import * as T from "three";
import {animal} from "./src/pets.js";
import {loadCoats} from "./src/atelier.js";
import a from "./src/art/roster-a.webp";
import b from "./src/art/roster-b.webp";
await loadCoats([a,b]);
const names=["0","1","2","3","4","5","6","7"];
const phases=[["idle",48,1,"待机"],["guard",24,1,"格挡"],["hit",18,1,"前手拳"],["hit",18,2,"后手拳"],["hit",24,3,"踢击"],["two",58,1,"角色技"],["hurt",22,1,"受击"],["win",64,1,"胜利"]];
const total=phases.reduce((v,p)=>v+p[1],0);
const cards=document.querySelector("#cards"),slider=document.querySelector("#seek"),label=document.querySelector("#frame"),button=document.querySelector("#play"),angle=document.querySelector("#view");
slider.max=total-1;
const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
render.setPixelRatio(1);render.setSize(260,230);
const scene=new T.Scene();scene.background=new T.Color(0x223449);
const key=new T.DirectionalLight(0xffedd8,2.25),rim=new T.DirectionalLight(0xb9d9ff,1.9);
key.position.set(-3,5,5);rim.position.set(5,6,-4);
scene.add(key,rim,new T.HemisphereLight(0xfffaf5,0x8a96bd,1.65));
const cam=new T.OrthographicCamera(-2,2,1.75,-1.75,.1,30);
cam.position.set(0,1.9,8);cam.lookAt(0,1.52,0);
const pets=names.map((name,id)=>{
 const card=document.createElement("article"), canvas=document.createElement("canvas");
 canvas.width=260;canvas.height=230;
 const title=document.createElement("strong");title.textContent="角色 "+(id+1);
 card.append(title,canvas);cards.append(card);
 return {a:animal(id),ctx:canvas.getContext("2d")};
});
let frame=0,running=true,last=performance.now(),credit=0,changed=true;
function state(f){let t=f;for(const [act,len,chain,title]of phases){if(t<len)return {t,act,len,chain,title};t-=len;}}
function pose(f,reset=f===0){
 const {t,act,len,chain,title}=state(f);
 label.textContent=title+" · "+(f/60).toFixed(2)+" 秒";
 slider.value=f;
 for(const {a} of pets)a.pose({id:pets.findIndex(p=>p.a===a),x:0,y:0,dir:1,act,chain,len,left:len-t},f/60,false,1/60,f,false,0,reset);
}
function paint(){
 for(const {a,ctx} of pets){
  a.root.rotation.y=Number(angle.value);
  scene.add(a.root);render.render(scene,cam);ctx.drawImage(render.domElement,0,0);scene.remove(a.root);
 }
}
function go(f){frame=f;for(let k=0;k<=frame;k++)pose(k);paint();}
button.onclick=()=>{running=!running;button.textContent=running?"暂停":"播放";};
slider.oninput=()=>{running=false;button.textContent="播放";go(Number(slider.value));};
angle.onchange=()=>{changed=true;};
go(0);document.body.dataset.ready="true";
function step(now){
 const dt=Math.min(now-last,120);last=now;
 if(running){
  credit+=dt;
  while(credit>=1000/60){frame=(frame+1)%total;pose(frame);credit-=1000/60;changed=true;}
 }
 if(changed){paint();changed=false;} requestAnimationFrame(step);
}
requestAnimationFrame(step);
`;
const js=(await build({stdin:{contents:entry,resolveDir:process.cwd()},loader:{".webp":"dataurl"},bundle:true,minify:true,format:"esm",write:false})).outputFiles[0].text;
mkdirSync("review",{recursive:true});
const output=process.argv[2]||"review/ai20-motion-preview.html";
writeFileSync(output,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>八宠动作预览</title><style>body{margin:0;background:#101c2b;color:#edf4ff;font:16px/1.45 system-ui}header,main{max-width:1150px;margin:auto;padding:12px 20px}h1{margin:.3em 0;font-size:1.6em}nav{display:flex;gap:.8em;flex-wrap:wrap;align-items:center}input{flex:1;min-width:130px}button,select{padding:.5em}#cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}article{overflow:hidden;border-radius:8px;background:#223449}strong{display:block;padding:8px 12px}canvas{width:100%;display:block}</style><header><h1>八宠动作预览</h1><p>使用游戏的角色与动作系统，以固定 60 Hz 推进姿态；拖动时间轴可逐帧查看。</p><nav><button id="play">暂停</button><select id="view" aria-label="查看角度"><option value="-0.31">战斗角度</option><option value="1.27">侧面</option><option value="2.83">斜背面</option></select><input id="seek" type="range" min="0" value="0" aria-label="时间轴"><output id="frame"></output></nav></header><main id="cards"></main><script type="module">${js.replaceAll("</script","<\\/script")}</script></html>`);
console.log(output);
