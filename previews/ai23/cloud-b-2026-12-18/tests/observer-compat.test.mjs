import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { beginObserverLoad, observerBytes } from "../src/lulu-observer-bytes.js";

const page = new URL("http://127.0.0.1:8031/");
const bytes = Uint8Array.from([91, 18, 33, 240, 9]);
const hash = createHash("sha256").update(bytes).digest("hex");
const payload = {dataset:{
  observerSrc:"./assets/lulu-observer-"+hash+".glb.gz",
  observerSha:hash,observerBytes:String(bytes.length),
}};

test("portable observer opens from embedded bytes without network or any deadline", async () => {
  const inline={textContent:Buffer.from(bytes).toString("base64"),dataset:{}};
  const request=beginObserverLoad(inline,{page,fetchImpl(){throw Error("inline must not fetch");}});
  request.cancel();
  assert.deepEqual(await request.promise,bytes);
});

test("online handle keeps the same abort signal for close and short deadline", async () => {
  const signals=[];
  const fetchImpl=(url,{signal}) => {
    assert.equal(url.origin,page.origin);
    signals.push(signal);
    return new Promise((_, reject) => signal.addEventListener("abort",()=>reject(signal.reason),{once:true}));
  };
  const left=beginObserverLoad(payload,{deadlineMs:150,page,fetchImpl});
  const right=beginObserverLoad(payload,{deadlineMs:28,page,fetchImpl});
  assert.notEqual(signals[0],signals[1],"independent entrypoints cannot cancel each other");
  left.cancel();
  await assert.rejects(left.promise,{name:"AbortError"});
  assert.equal(signals[1].aborted,false,"canceling stale handle must not abort its replacement");
  await assert.rejects(right.promise,{name:"AbortError"});
  assert.equal(signals[1].aborted,true);
});

test("bounded authenticated read works without the AbortSignal prototype helper", async () => {
  const signal={aborted:false};
  const fetchImpl=async(url,options)=>{
    assert.equal(options.signal,signal);
    return {ok:true,url:url.href,redirected:false,headers:new Headers({"content-type":"application/octet-stream","content-length":String(bytes.length)}),
      body:new Response(bytes).body};
  };
  assert.deepEqual(await observerBytes(payload,{page,fetchImpl,signal}),bytes);
  signal.aborted=true;
  await assert.rejects(observerBytes(payload,{page,fetchImpl,signal}),{name:"AbortError"});
});
