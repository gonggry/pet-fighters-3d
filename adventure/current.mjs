// New authorized development goes here. Leave the frozen inputs untouched.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export async function assemble(mode="esc146"){
const host='127.0.0.1:41774',root=fileURLToPath(new URL('../local-assets/Dot-S2/game/',import.meta.url));
let route,entry='/adventure/level/';
if(mode==='esc146'){
 const {prepareS2Esc146}=await import('../local-assets/Dot-S2/extras/Escape-146-Verified-Private/esc146.mjs');
 const four=fileURLToPath(new URL('../local-assets/Dot-S2/extras/a6d3-Four-Fix-Candidate-Source/',import.meta.url));
 route=(await prepareS2Esc146(root,four,{enable:true})).router;
}else if(mode==='original'){
 const {createSixJourneyRouter}=await import('../local-assets/Dot-S2/game/adventure-six-journey-local-20261220/launch.mjs');
 route=await createSixJourneyRouter({journey:true});
}else if(mode==='four'){
 const {prepareS2FourFixCandidate}=await import('../local-assets/Dot-S2/extras/a6d3-Four-Fix-Candidate-Source/four-fix.mjs');
 const result=await prepareS2FourFixCandidate(root);
 assert.equal(result.compositionSeal,'bcc923782e486cab9e8c29f9c7c859e676a0b4d655c708726fcba43eb71e0208');
 route=result.router;
}else if(mode==='paper'){
 const p=await import('../local-assets/Dot-S2/game/paper-lantern-fork-practice-local-20261220/launch.mjs');
 const parent=await p.createPaperForkPracticeRouter({practice:true});
 entry=p.PAGE+'#role=0';
 const rows=new Map(),sha=b=>createHash('sha256').update(b).digest('hex');
 for(const [url,name,before,after] of [
 [p.VIEW,'candidate/fork-view.mjs','704f3d9b8d2ed4cea50c050f0cec6e17bdaec99e0306b73ed2dcc6d2c602115a','07daa07a686b35834f3de533dbf5807684ae851b5f692c2f83fac63edaf535bf'],
 [p.CONTROLLER,'microstep/practice.mjs','81e4039ed0480897a6121ffd2d893261806a2b6f1630b58528c0a053f636c7d9','cbfa140e9c5a32996e234f3c1dde90b10551aa67e0725fcb49aaf1871005186b']]){
 const old=await p.probe(parent,url);
 const body=await readFile(new URL('../local-assets/Dot-S2/extras/Paper-Fork-FullRoute-QA-v2/'+name,import.meta.url));
 assert.equal(sha(old.body),before);assert.equal(sha(body),after);
 const headers={...old.headers};for(const k in headers)if(k.toLowerCase()==='content-length')delete headers[k];
 rows.set(url,{body,headers:{...headers,'Content-Length':body.length}});
 }
 route=(req,res)=>{const r=rows.get(req.url);if(!r||!['GET','HEAD'].includes(req.method))return parent(req,res);
 res.writeHead(200,r.headers).end(req.method==='HEAD'?undefined:r.body)};
}else throw Error('four, original, esc146 or paper');
return {route,entry,host};
}
