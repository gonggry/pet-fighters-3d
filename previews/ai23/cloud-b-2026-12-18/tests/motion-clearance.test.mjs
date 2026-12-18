import { isNative } from "../src/native-only/pins.js";
const legacyIds = Array.from({length:8},(_,id)=>id).filter(id=>!isNative(id));
import test from 'node:test';
import assert from 'node:assert/strict';
import { animal } from '../src/pets.js';

const cheek = [.56,.39,.459,.391,.478,.521,.435,.427];
test('six procedural rigs keep glove centers outside the face proxy through active contact and intermediate frames', () => {
 const sequences = [['idle',16],['guard',17],['hit',18,1],['hit',18,2],['hit',24,3],['two',56],['super',72],['hurt',18],['dash',16],['jump',24],['win',36]];
 let frames = 0;
 for(const id of legacyIds) for(const dir of [-1,1]) {
  const a = animal(id);
  let tick=0;
  for(const [act,len,chain=1] of sequences) for(let t=0;t<len;t+=.5) {
   a.pose({id,x:0,y:act==='jump'?Math.sin(t/len*Math.PI):0,dir,act,chain,len,left:len-Math.floor(t)},tick/120,false,1/120,tick,false,t%1);
   for(const {hand,size} of a.limbs) {
    const {x,y,z} = hand.position.clone().sub(a.head.position);
    const d = Math.hypot(x/(size+cheek[id]),y/(size+.86*cheek[id]),z/(size+.92*cheek[id]));
    assert.ok(d>=.99999,`id=${id}, dir=${dir}, ${act} at ${t}: ${d}`);
   }
   tick++; frames++;
  }
 }
 assert.equal(frames,7560);
});
