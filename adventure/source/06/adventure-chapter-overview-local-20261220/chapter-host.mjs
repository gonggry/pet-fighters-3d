// The only real host for the chapter UI: a new, explicit loopback route with no live attempt.
import {CHAPTER_ORIGIN,CHAPTERS,createChapterOverviewReader} from './chapter-overview.mjs?chapterOverview=1';
import {mountChapterOverview} from './chapter-view.mjs?chapterOverview=1';
import {readRidgeGate} from '/adventure/ridge/ridge-gate.mjs';
import {readWorkshopGate} from '/adventure/workshop/workshop-gate.mjs';
import {readRidgeReward} from '/adventure/ridge/ridge-settlement.mjs';
import {readWorkshopMaterial} from '/adventure/workshop/workshop-settlement.mjs';
import {projectAdventureExperience} from './chapter-xp.mjs?chapterOverview=1';
import {createStageFourLegacyAdmission,readStageFourWeapon} from '/adventure/dual-seal-yard/authority.mjs?fourJourney=1';
import {readStageFiveArmor,readStageFiveAdmission} from '/adventure/copper-rain-corridor/authority.mjs?fiveJourney=1';
import {readStageSixAdmission,readStageSixTuning} from '/adventure/suspended-lamp-lift/authority.mjs?sixJourney=1';

export const ENTRY='/adventure/chapters/',QUERY='?chapterOverview=1';
const firstThree=Object.freeze({
 windbell:'pet-fighters.adventure.progression:windbell-local-v1',
 ridge:'pet-fighters.adventure.ridge:v1',
 workshop:'pet-fighters.adventure.workshop:v1'
});
const allowedKeys=new Set([...Object.values(firstThree),
 'pet-fighters.adventure.stage4.weapon:v1','pet-fighters.adventure.stage5.armor:v1',
 'pet-fighters.adventure.stage6.tuning:private-journey-v1']);
const roleFrom=hash=>typeof hash==='string'&&/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):null;
const exact=loc=>loc?.origin===CHAPTER_ORIGIN&&loc.pathname===ENTRY&&loc.search===QUERY;
const exactFragment=hash=>hash===''||roleFrom(hash)!==null;
const paths=new Set(CHAPTERS.flatMap(ch=>[0,1,2,3,4,5,6,7].map(role=>ch.path+'#role='+role)));
const allowedNav=path=>typeof path==='string'&&paths.has(path);
const yard=Object.freeze({readWorkshopGate,readWorkshopMaterial});
const readYardAdmission=createStageFourLegacyAdmission(yard);

export function mountLocalChapterHost(win,doc){
 const mount=doc?.getElementById('chapter-mount'),xp=doc?.getElementById('chapter-xp');
 const startup=doc?.getElementById('chapter-startup');
 if(!mount||!xp||!startup||!exact(win?.location))return null;
 if(typeof win.location.assign!=='function'||typeof win.addEventListener!=='function')return null;
 let collection=null,closed=false;
 const live=()=>{
  const loc=win.location;
  return {enabled:!closed&&exact(loc)&&exactFragment(loc.hash),origin:loc.origin,
   mode:'story',transport:'local',ranked:false,seat:0,journey:true,roleId:roleFrom(loc.hash),
   interruptedStage:null,pendingStage:null};
 };
 function memo(name,fn){
  return (...args)=>{
   const value=fn(...args);
   if(collection)collection[name]=value;
   return value;
  };
 }
 function readOnlyStorage(){
  if(!live().enabled)throw Error('Chapter origin not authorized');
  const storage=win.localStorage;
  return Object.freeze({getItem(key){
   if(!allowedKeys.has(key)||!live().enabled)throw Error('Not a licensed chapter receipt');
   return storage.getItem(key);
  }});
 }
 const original=createChapterOverviewReader({readContext:live,getStorage:readOnlyStorage,readers:{
  readRidgeGate:memo('windbell',readRidgeGate),
  readRidgeReward:memo('ridge',readRidgeReward),
  readWorkshopMaterial:memo('workshop',readWorkshopMaterial),
  readWorkshopGate,readYardAdmission,readStageFourWeapon,readStageFiveArmor,
  readStageFiveAdmission,readStageSixAdmission,readStageSixTuning
 }});
 function paintXP(v){
  const ok=v?.status==='ready'&&v.availableTotal===450&&v.confirmed===v.total&&
   Number.isSafeInteger(v.total)&&v.total>=0&&v.total<=450;
  xp.hidden=!ok;xp.textContent=ok?'前三关经验：'+v.total:'';
 }
 const reader=Object.freeze({
  prepare:original.prepare,recheck:original.recheck,
  read(role){
   const previous=collection;
   const sampled={windbell:undefined,ridge:undefined,workshop:undefined};collection=sampled;
   try{
    const view=original.read(role);
    paintXP(view.status==='ready'?projectAdventureExperience(sampled):null);
    return view;
   }finally{collection=previous;}
  }
 });
 function navigate(path){
  const here=live(),role=roleFrom(win.location.hash);
  if(!here.enabled||!allowedNav(path)||role!==null&&!path.endsWith('#role='+role))return;
  win.location.assign(path);
 }
 startup.hidden=true;
 const board=mountChapterOverview(mount,{reader,navigate});
 const controls=board.element.querySelector('.co-navigation');
 if(controls)board.element.insertBefore(xp,controls);
 const refresh=()=>{if(!closed)board.refresh();};
 const whenStorage=e=>{if(e.key===null||allowedKeys.has(e.key))refresh();};
 const whenShown=e=>{if(e.persisted===true)refresh();};
 win.addEventListener('hashchange',refresh);
 win.addEventListener('storage',whenStorage);
 win.addEventListener('pageshow',whenShown);
 return Object.freeze({
  refresh,
  dispose(){
   if(closed)return;
   closed=true;
   win.removeEventListener('hashchange',refresh);
   win.removeEventListener('storage',whenStorage);
   win.removeEventListener('pageshow',whenShown);
   paintXP(null);board.dispose();
  }
 });
}
if(typeof window!=='undefined'&&typeof document!=='undefined')mountLocalChapterHost(window,document);
