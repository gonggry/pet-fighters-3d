// Preview-only serving bootstrap. Materialize the verified self-contained entry; never invoke the root release builder.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const html=readFileSync(new URL('./index.html',import.meta.url));
if(createHash('sha256').update(html).digest('hex')!=='090e0a8eb635734c335dec54f5f2c13a531f696ccaf7d3635eaf9f49c1a0ab7e')throw Error('unverified preview entry');
mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('./dist/index.html',import.meta.url),html,{flag:'wx'});
