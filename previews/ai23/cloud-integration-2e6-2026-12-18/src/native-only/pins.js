const role=(id,rigId,meshCount,assetSha,rawBytes,gzipSha,gzipBytes)=>Object.freeze({id,rigId,meshCount,assetSha,rawBytes,gzipSha,gzipBytes,path:"/assets/native-"+id+"-"+gzipSha+".glb.gz"});
export const nativePins=Object.freeze([
 role(0,"LuLu-19",35,"59ceb7dd1fd5adccd293de9277aecfd24a960d4a2bf9cfa47e5b7a4b673520a4",4064480,"258582ec2be344bf29daefccabd8f0c4114e20c75d02a1aca294e648482ba0d3",2375082),
 role(1,"rongyue-20",8,"238acc5758206c1cfe41c03946301b1343ee8cd00f486921c702785e818fc638",4239488,"9cc246c52f87f1903cb320bc865a19a84737f33dca2fe08c4f49c0c17b12ae90",1921874)
]);
export const isNative=id=>id===0||id===1;
let seq=0;
export function audit(type,data){
  const callback=globalThis.__nativeOnlyAudit?.emit;
  if(typeof callback==="function"){
    try {callback(structuredClone({type,seq:++seq,...data}));} catch {}
  }
}
export function audited(){return typeof globalThis.__nativeOnlyAudit?.emit==="function";}

