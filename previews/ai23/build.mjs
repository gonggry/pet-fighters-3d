// Preview-only serving bootstrap. Materialize the verified self-contained entry; never invoke the root release builder.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const html=readFileSync(new URL('./index.html',import.meta.url));
if(createHash('sha256').update(html).digest('hex')!=='c698b54e99adbad13c7b37047a8eeab1b0c6fa58ca247a66d8f5dfaad504424c')throw Error('unverified preview entry');
mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('./dist/index.html',import.meta.url),html,{flag:'wx'});
