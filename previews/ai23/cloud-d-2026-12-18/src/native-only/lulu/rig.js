/** Pure read-only sampler. Caller owns the host tick, arena position
 * and facing; no new clock is started on a branch change. */
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const clips={hurt:529,stride:737,restart:977,late:993,settle:977,duel:545,team:929};
export async function actor(buffer){
 const asset=await new GLTFLoader().parseAsync(buffer,'');
 const root=new T.Group(),nodes=new Map(),bones={},mixer=new T.AnimationMixer(asset.scene),actions={};
 root.add(asset.scene);
 asset.scene.traverse(o=>{
  if(o.isSkinnedMesh){nodes.set(asset.parser.associations.get(o).nodes,o);o.frustumCulled=false;o.castShadow=true;}
  if(o.isBone)bones[o.name]=o;
 });
 if(nodes.size!==35||Object.keys(bones).length!==19)throw Error('Unexpected skinned actor');
 for(const [k,count] of Object.entries(clips)){
  const a=asset.animations.find(v=>v.name==='LuLu_'+k);
  if(!a||Math.abs((count-1)/960-a.duration)>.000005)throw Error('Motion clock mismatch: '+k);
  actions[k]=mixer.clipAction(a);actions[k].setLoop(T.LoopOnce,1);actions[k].clampWhenFinished=true;
 }
 let live;
 const pose=(k,j,x=0,d=1,y=0,z=0)=>{
  if(!(Number.isFinite(j)&&j>=0&&j<=clips[k]-1))throw Error('Invalid host sample '+k+': '+j);
  const a=actions[k];
  if(live!==a){if(live)live.stop();live=a;live.reset();live.play();live.paused=true;}
  a.enabled=true;a.time=Math.min(j/960,a.getClip().duration);mixer.update(0);
  root.rotation.y=d*Math.PI/2;root.position.set(x,y,z);root.updateMatrixWorld(true);
 };
 const dispose=()=>{mixer.stopAllAction();mixer.uncacheRoot(asset.scene);const owned=new Set();for(const m of nodes.values()){owned.add(m.geometry);owned.add(m.material);owned.add(m.skeleton)}for(const r of owned)r.dispose();root.removeFromParent()};
 return {root,asset,pose,nodes,bones,dispose};
}


