import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
const root=fileURLToPath(new URL('../../',import.meta.url));
const mode=process.argv.slice(2).find(arg=>arg!=='--test')||'esc146';
if(!['original','four','paper','esc146'].includes(mode))throw Error('Unknown version');
const args=['--no-warnings','--experimental-vm-modules','scripts/s2/server.mjs',mode];
console.log('正在核验启动依赖，请稍候。按 Ctrl+C 关闭服务。');
const child=spawn(process.execPath,args,{cwd:root,stdio:['inherit','pipe','inherit']});
const check=process.argv.includes('--test');
let ready=false;
createInterface({input:child.stdout}).on('line',async line=>{
 console.log(line);
 const url=line.match(/http:\/\/127\.0\.0\.1:41774\/adventure\/\S+/)?.[0];
 if(!url||ready)return;
 ready=true;
 try{
  const response=await fetch(url);
  if(!response.ok)throw Error('HTTP '+response.status);
  console.log('HTTP',response.status);
  if(check){child.kill();return}
  if(mode==='four'||mode==='esc146')console.log('章节总览 http://127.0.0.1:41774/adventure/chapters/?chapterOverview=1');
  const browser=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).flatMap(p=>[join(p,'Google/Chrome/Application/chrome.exe'),join(p,'Microsoft/Edge/Application/msedge.exe')]).find(p=>existsSync(p));
  if(browser)spawn(browser,['--user-data-dir='+join(root,'local-assets','Dot-S2','profiles',mode),'--no-first-run','--no-default-browser-check',url],{detached:true,stdio:'ignore'}).unref();
  else console.log('请用独立的浏览器配置打开上述地址。');
 }catch(e){console.error(e);process.exitCode=1;child.kill()}
});
child.on('exit',code=>{if(!ready||code)process.exitCode=code||1});
process.on('SIGINT',()=>child.kill());
