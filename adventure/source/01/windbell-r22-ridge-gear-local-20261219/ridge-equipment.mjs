import {readRidgeReward,RIDGE_ITEM} from './ridge-settlement.mjs';
export const RIDGE_EQUIPMENT_KEY='pet-fighters.adventure.ridge.equipment:v1';
const key=RIDGE_EQUIPMENT_KEY;
const rec=equipped=>JSON.stringify({version:1,itemId:RIDGE_ITEM,equipped});
const res=(status,owned=false,equipped=false)=>Object.freeze({status,owned,equipped});
function view(storage){
 const prize=readRidgeReward(()=>storage);
 if(!prize.owned)return res(prize.status==='invalid-record'?'invalid-reward':prize.status);
 try{
  const raw=storage.getItem(key);
  if(raw===null||raw===rec(false))return res('ready',true);
  if(raw===rec(true))return res('ready',true,true);
  return res('invalid-preference',true);
 }catch{return res('unavailable',true);}
}
export function readRidgeEquipment(getStorage){
 try{return view(getStorage());}catch{return res('unavailable');}
}
export function setRidgeEquipment(getStorage,equip){
 if(typeof equip!=='boolean')return res('invalid-request');
 let storage;try{storage=getStorage();}catch{return res('unavailable');}
 const previous=view(storage);
 if(previous.status!=='ready'||previous.equipped===equip)return previous;
 const raw=rec(equip);
 try{storage.setItem(key,raw);if(storage.getItem(key)===raw)return res('ready',true,equip);}catch{}
 return res('unsaved',true,null);
}
export function captureRidgeGear(getStorage){
 const p=readRidgeEquipment(getStorage);
 return Object.freeze({braceEquipped:p.status==='ready'&&p.equipped===true});
}
