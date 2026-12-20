import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";

export const RIDGE="/adventure/ridge/";
const js="text/javascript; charset=utf-8",css="text/css; charset=utf-8",html="text/html; charset=utf-8";
const noStore={"Cache-Control":"no-store"};
const protection={...noStore,"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
 "Cross-Origin-Resource-Policy":"same-origin",
 "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"};
const hash=b=>createHash("sha256").update(b).digest("hex");
const pins=Object.freeze({
 "lab.html":"791b2f762e90340c00c956109485e3bded75f1731809f50697b404863d903da3",
 "lab.css":"82cf508d780f07f45927b7d51473d09988eb772b879653061856bef2b7810ce7",
 "lab.mjs":"83cca9e179effb6fccbcb039161a81c3e1eed1db80eed89c669becbc275f918c",
 "lantern-ridge-core.mjs":"a62a87f40b9f78e481767b302b38f230e2e7bc5d3527da46f3e55a141502a23b",
 "ridge-input.mjs":"c32b76d8152a709b0cddbe076e1fdd9069fac3d2912fefdc043a4e9fc88196ba",
 "ridge-view-model.mjs":"4077f6b6bcdf39b1821defd8781a5cc0bd6e1cc7c192eca7e9aaecc41aab018d",
 "ridge-player-frame.mjs":"a564b12e6eb4e3fa28442fc8c308c9985474c2efe02d4b5a7a98488c15365c0b",
 "feedback.mjs":"eae4b8537d3bdf52321bd6cc61cc6008b197d4572a75b515f6416477ccda2727"
});
const roleGatePath="adventure-level-alone/src/adventure/level/role-ready-gate.mjs";
const gatePrefix="../r1-first-player-guidance/R2/preview-source/adventure-level-alone/src/adventure/progression/";
function swap(text,from,to){
 const first=text.indexOf(from);assert(first>=0&&text.indexOf(from,first+from.length)<0,"HOLD: expected one exact anchor");
 return text.slice(0,first)+to+text.slice(first+from.length);
}
async function bytes(url,want){
 const st=await lstat(url);assert(st.isFile()&&!st.isSymbolicLink(),"HOLD: not a regular input");
 const b=await readFile(url);assert.equal(hash(b),want,"HOLD: pinned Ridge input mismatch");return b;
}
export async function makeRidgeHandler(base){
 const src=new URL("../recovery-progression/lantern-ridge-lowland-cue-next-20261219/",import.meta.url);
 const localGate=new URL("../windbell-ridge-gate-offline-20261219/ridge-gate.mjs",import.meta.url);
 const map=new Map(),add=(name,b,type)=>map.set(RIDGE+name,{b,type});
 for(const [name,digest] of Object.entries(pins)){
  const b=await bytes(new URL(name,src),digest);
  if(name==="lab.html"){
   let t=b.toString("utf8");
   t=swap(t,"<main>",'<main id="ridge-gateway"><h1>灯笼山脊</h1><p id="ridge-gate-status" role="status">正在核对首关通关记录…</p><a href="/adventure/level/">返回风铃渡口</a></main><main id="ridge-lab" hidden inert>');
   t=swap(t,'<button id="start" type="button">','<button id="start" type="button" disabled>');
   t=swap(t,'L 防御。</p>','L 防御，J 普攻。 <a id="ridge-return" href="/adventure/level/">返回风铃渡口</a></p>');
   t=swap(t,'<button type="button" data-bit="32" disabled>防御</button>','<button type="button" data-bit="32" disabled>防御</button><button type="button" data-bit="16" aria-label="普通攻击" disabled>攻</button>');
   t=swap(t,'<p id="splash">','<div id="boss-plate" role="group" aria-label="首领状态" hidden><span data-boss-name></span><progress data-boss-life max="1" value="0" aria-label="首领生命值"></progress></div><small id="ridge-hearts" hidden></small><p id="splash">');
   t=swap(t,'<button id="retry" type="button" disabled>重新开始</button>','<div class="end-actions"><button id="ridge-charm" type="button" hidden disabled title="每次尝试一次，回复一格生命">青芽回春 +1</button><button id="retry" type="button" disabled>重新开始</button></div>');
   t=swap(t,'<p id="a11y"', '<div id="workshop-entry" hidden></div><p id="ridge-xp" hidden></p><section id="ridge-gear" aria-label="二关装备" hidden></section><p id="a11y"');
   t=swap(t,'src="./lab.mjs"','src="./ridge-bootstrap.mjs"');
   add("",Buffer.from(t),html);
  }else if(name==="lab.css"){
   const extra="\n[hidden]{display:none!important}.pads{grid-template-columns:repeat(auto-fit,minmax(44px,1fr))}.pads button{padding-inline:4px;white-space:nowrap}#boss-plate,#ridge-hearts{position:absolute;top:6px;z-index:2;background:#162131;color:#eef6fa;border-radius:5px;padding:4px 8px;pointer-events:none}#boss-plate{inset-inline:0;width:min(58%,192px);margin-inline:auto;text-align:center}#boss-plate progress{display:block;width:100%;height:4px;accent-color:#c46c70}#ridge-hearts{left:6px}.end-actions{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}#ridge-gear{border:1px solid #456175;border-radius:6px;padding:8px}#ridge-gear p{margin:2px 0 6px}#ridge-gear small{display:block}\n";
   add(name,Buffer.concat([b,Buffer.from(extra)]),css);
  }else if(name!=="lab.mjs"&&name!=="ridge-input.mjs")add(name,b,js);
 }
 add("role-ready-gate.mjs",await bytes(new URL(roleGatePath,base),"833308dd37e6f6c066974a29c77c68774d4a65811dea35cc3b02975ab1195e38"),js);
 let gate=(await bytes(localGate,"931456be0c754b7a388b8a49ffbb582decd1a4bef505f2a7ba78158df8ad38ac")).toString("utf8");
 for(const name of ["index.mjs","windbell-host.mjs"])gate=swap(gate,"'"+gatePrefix+name+"'","'/adventure/progression/"+name+"'");
 add("ridge-gate.mjs",Buffer.from(gate),js);
 add("ridge-bootstrap.mjs",await bytes(new URL("./ridge-bootstrap.mjs",import.meta.url),"bc38b324eb3e312ef6a50c2769c95b2bc09bf57ed91bfec935c4bb2cb132903f"),js);
 add("ridge-entry.mjs",await bytes(new URL("../windbell-ridge-gate-offline-20261219/ridge-entry.mjs",import.meta.url),"e0a3a05532e26f4ac5ba7e7dd3cc6e9d56d6363f5320e676f8564baf1349c0fa"),js);
 const own=new URL("./",import.meta.url);
 const rules=new URL("../windbell-ridge-gate-offline-20261219/",import.meta.url);
 for(const [route,file,h] of [
  ["lab.mjs","lab-with-boss.mjs","34ace54a9b01b81192440a9b4605b3762574323a2670eaecaceafdcc3786022f"],
  ["ridge-input.mjs","ridge-input-boss.mjs","0fbad3a0f49220cc452fbf4383e49811aa365995f7dca5e2e4a2fa6744c8dbd1"],
  ["ridge-lab-steps.mjs","ridge-lab-steps.mjs","4a6da5d1fec51e014b9460f12e9d02fcbc92a96f40b322f34679b86fb9ab485d"],
  ["windbox-stage-view.mjs","windbox-stage-view.mjs","1c28424e5979c5e21f614a616e4db7355095f868c87fc72142ba50ad60f27234"],
  ["ridge-settlement-ui.mjs","ridge-settlement-ui.mjs","0f85a014cf1436ae0095cf3d8f1625d2cecc91ba661a2cbcc152490bd3c8efa9"]
 ])add(route,await bytes(new URL(file,own),h),js);
 for(const [file,h] of [
  ["ridge-boss-nameplate.mjs","d396ccace0b0a37401b862391f50d1ff40d24ad9370b058763e4916987df4c9c"],
  ["ridge-settlement.mjs","9f16d2a1ef989f7259dd52dda5dcd562fae32deaa966d7fec227cd82de5e6e4c"]
 ])add(file,await bytes(new URL(file,rules),h),js);
 add("windbox-lantern-boss.mjs",await bytes(new URL("windbox-lantern-boss-gear.mjs",own),"394ab96db646b4437d1be42a7bfd6e7768ba056b59a44c9a2dbdb58232a0b5e0"),js);
 add("ridge-equipment.mjs",await bytes(new URL("ridge-equipment.mjs",own),"f706059a403630a903591f5117d7d7325a93361693d05b5d79199e346882a8bf"),js);
 add("ridge-equipment-ui.mjs",await bytes(new URL("ridge-equipment-ui.mjs",own),"70d18a6ec01e39df564f167ff250277e11d6bcd8525d84afe1e010dda2f46546"),js);
 add("adventure-xp.mjs",await bytes(new URL("adventure-xp.mjs",own),"c8d2b533a9ddf758426d5803ba35069fe0717339dab25144c8b7fd8739947f3d"),js);
 assert.equal(map.size,21);
 return function handleRidge(req,res){
  const url=req.url??"";if(!url.startsWith(RIDGE))return false;
  const row=map.get(url);
  if(!row){res.writeHead(404,noStore).end();return true;}
  if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{...noStore,Allow:"GET, HEAD"}).end();return true;}
  res.writeHead(200,{...protection,"Content-Type":row.type,"Content-Length":row.b.length});
  res.end(req.method==="HEAD"?undefined:row.b);return true;
 };
}
