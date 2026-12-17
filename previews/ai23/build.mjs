// Preview-only serving bootstrap. Materialize the verified self-contained entry; never invoke the root release builder.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const html=readFileSync(new URL('./index.html',import.meta.url));
if(createHash('sha256').update(html).digest('hex')!=='36f0b3f20654499c93181a6097d81a53858b1805a27a6313e6970ecee98c2c29')throw Error('unverified preview entry');
mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('./dist/index.html',import.meta.url),html,{flag:'wx'});
