// Pure projection for the isolated Lantern Ridge lab; no browser, storage or requests.
export const RIDGE_VIEWPORT=Object.freeze({width:940,height:414,groundY:313,scrollX:-290});
const line=(x0,x1,y)=>Object.freeze({x0,x1,y});
const text=Object.freeze({
 left:"阵风要来了，向左进入避风区。",
 right:"阵风要来了，向右回到避风区。",
 land:"落在标出的避风区内。",
 approach:"遇到阵风，走到标出的避风区。",
 "exit-reminder":"遇到阵风，走到标出的避风区。",
 safe:"你已躲过阵风。",
 miss:"没进避风区，不扣血。继续向右走。",
 exit:"已到出口。"
});
export function projectRidgeLayout(layout,{scale=1,viewport=RIDGE_VIEWPORT}={}){
 if(!layout||!Number.isFinite(scale)||scale<=0)throw new TypeError("positive scale and layout required");
 const xx=x=>(x-viewport.scrollX)*scale, yy=y=>(viewport.groundY-y)*scale;
 const at=(x,y)=>Object.freeze({x:xx(x),y:yy(y)});
 return Object.freeze({
   viewport:Object.freeze({width:viewport.width*scale,height:viewport.height*scale}),
   ground:Object.freeze([line(xx(layout.min),xx(layout.left),yy(0)),line(xx(layout.right),xx(layout.max),yy(0))]),
   top:line(xx(layout.left),xx(layout.right),yy(layout.top)),
   lee:line(xx(layout.lee[0]),xx(layout.lee[1]),yy(layout.top)),
   cove:at(layout.cove,0),fork:at(layout.fork,0),
   goal:line(xx(layout.exit),xx(layout.max),yy(0)),
   goalMarker:at((layout.exit+layout.max)/2,0),
   foot:frame=>at(frame.x,frame.y)
 });
}
export function ridgeCueCopy(packet,{paused=false,cleared=false}={}){
 if(cleared)return text.exit;
 if(paused)return null;
 if(packet?.sheltered===true)return "留在避风区，等阵风过去。"; // keep current text in the separate frozen view, never announce again on pause
 if(packet?.live?.kind==="move-to-lee"&&Object.hasOwn(text,packet.guidance))return text[packet.guidance];
 const kind=packet?.pending?.kind;
 return (kind==="approach"||kind==="exit-reminder")?text[kind]:null;
}
export function ridgeOutcomeCopy(event,run){
 if(event?.levelId!==run?.levelId||event?.attempt!==run?.attempt)return null;
 return event.kind==="safe"||event.kind==="miss"||event.kind==="exit"?text[event.kind]:null;
}
