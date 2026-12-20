// XP-lane source-only delta. It does not select an origin, rewrite a router, or export a launcher.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const digest=s=>createHash("sha256").update(s).digest("hex");
export const pinnedStore="ca88e1a9f221ff6011e758efc4231a7cef94cbcf8505aac047e624e40b0fdac6";
export const pinnedHostPreimage="2ece0e16609fefdc3a05befdf352464151ce2811ba61bacfdcc6e5d0ed97718d";
const once=(s,needle,replacement)=>{
 const at=s.indexOf(needle);
 assert(at>=0&&at===s.lastIndexOf(needle),"Pinned durability anchor moved");
 return s.slice(0,at)+replacement+s.slice(at+needle.length);
};
const OLD_COMMIT=`    try { storage.setItem(key, JSON.stringify(next)); } catch { return {status: 'unavailable'}; }
    return {status: 'saved', profile: next};`;
const VERIFIED=`    const expected = JSON.stringify(next);
    let observed;
    try {
      storage.setItem(key, expected);
      observed = storage.getItem(key);
    } catch { return {status: 'unavailable'}; }
    const verified = parseProgression(observed);
    if (observed === expected && verified.status === 'ok')
      return {status: 'saved', profile: verified.profile};
    if (verified.status === 'ok' && verified.profile.revision > priorRevision)
      return {status: 'stale'};
    // Never roll back and never overwrite here: preserve the saved bytes and let the caller retry.
    if (verified.status === 'corrupt' || verified.status === 'unsupported-version') return verified;
    return {status: 'unavailable'};`;
export function wireWindbellDurableStore(text){
 assert.equal(typeof text,"string");assert.equal(digest(text),pinnedStore,"Unexpected Windbell store bytes");
 return once(text,OLD_COMMIT,VERIFIED);
}
export function wireWindbellDurableHost(text){
 assert.equal(typeof text,"string");
 const originLine=text.match(/^export const WINDBELL_GROWTH_ORIGIN=(['"])[^'"\r\n]+\1;$/gm);
 assert.equal(originLine?.length,1,"Existing origin export is required");
 // Normalize only to identify the pinned source; the supplied origin line is not edited in output.
 const canonical=once(text,originLine[0],"export const WINDBELL_GROWTH_ORIGIN='http://127.0.0.1:41774';");
 assert.equal(digest(canonical),pinnedHostPreimage,"Unexpected Windbell host bytes");
 const next=once(text,"if(latest.status==='ok') {","if(latest.status==='ok'&&latest.profile.revision>profile.revision) {");
 assert(next.includes(originLine[0]));
 return next;
}
