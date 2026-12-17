// Preview-only serving bootstrap. Materialize the verified self-contained entry; never invoke the root release builder.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const html=readFileSync(new URL('./index.html',import.meta.url));
if(createHash('sha256').update(html).digest('hex')!=='3c2340e0704ecdc8952afb590e79cc3863d475ce0b646de1c362ac4269761b4b')throw Error('unverified preview entry');
mkdirSync(new URL('./dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('./dist/index.html',import.meta.url),html,{flag:'wx'});
