import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { gunzipSync } from "node:zlib";
import { animal } from "../src/pets.js";
import { meshes } from "../src/cartridge.js";
import { arena } from "../server.mjs";
import { nativePins, isNative } from "../src/native-only/pins.js";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
test("exactly the two designated native roles reject procedural construction and decode", () => {
  assert.deepEqual(Array.from({length:8},(_,id)=>id).filter(isNative), [0, 1]);
  assert.deepEqual(nativePins.map(p=>p.id), [0, 1]);
  for(const {id} of nativePins){
    assert.throws(()=>animal(id),{message:"native-only: forbidden legacy constructor "+id});
    assert.throws(()=>meshes(id),{message:"native-only: forbidden legacy geometry "+id});
  }
});

test("loopback serves exactly the pinned native gzip and GLB bytes, not old model keys", async t => {
  const server = arena();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const site = "http://127.0.0.1:" + server.address().port;
  const home = await (await fetch(site)).text();
  for(const pin of nativePins){
    assert.equal(home.split(pin.gzipSha).length, 2, "one bundled browser pin");
    const url = site + pin.path;
    const res = await fetch(url);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "application/octet-stream");
    assert.equal(+res.headers.get("content-length"), pin.gzipBytes);
    assert.equal(res.headers.get("content-encoding"), null);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.length, pin.gzipBytes);
    assert.equal(sha(bytes), pin.gzipSha);
    assert.deepEqual(bytes,readFileSync(new URL("../src/native-only/assets/"+pin.path.slice(8),import.meta.url)));
    const raw = gunzipSync(bytes);
    assert.equal(raw.length,pin.rawBytes);
    assert.equal(sha(raw),pin.assetSha);
    assert.equal(raw.toString("ascii",0,4),"glTF");
    assert.equal(raw.readUInt32LE(4),2);
    assert.equal(raw.readUInt32LE(8),raw.length);
    assert.equal(raw.toString("ascii",16,20),"JSON");
    const gltf = JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)));
    assert.equal(gltf.nodes.filter(n=>n.mesh!==undefined && n.skin!==undefined).length,pin.meshCount);
    const head = await fetch(url,{method:"HEAD"});
    assert.equal(head.status,200);
    assert.equal(+head.headers.get("content-length"),pin.gzipBytes);
    assert.equal((await head.arrayBuffer()).byteLength,0);
    const stale=await fetch(url.replace(pin.gzipSha,(pin.gzipSha[0]==="0"?"1":"0")+pin.gzipSha.slice(1)));
    assert.equal(stale.status,404);
  }
});
