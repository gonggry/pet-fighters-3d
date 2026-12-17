// Preview-only serving bootstrap. Materialize the verified self-contained entry; never invoke the root release builder.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const html=readFileSync(new URL('./index.html',import.meta.url));
if(createHash('sha256').update(html).digest('hex')!=='710ec0e79b2ce3c14156176e9afad9674929d6bc94bad67afb4b1989ab1383d5')throw Error('unverified preview entry');
mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('./dist/index.html',import.meta.url),html,{flag:'wx'});
