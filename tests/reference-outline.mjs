import { chromium } from "playwright-core";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

// Local, deterministic first-pass silhouette score. This does not grade
// fabric/fur, colors, expression, accessories or animation. Review the
// overlays rather than treating the number as proof of a match.
const file=process.argv[2]||"review/ai21-three-views.png";
const stem=process.argv[3]||"review/ai21-outline";
const embed=p=>"data:image/png;base64,"+readFileSync(p).toString("base64");
const b=await chromium.launch({channel:"chrome",headless:true,args:["--disable-background-networking"]});
try {
 const page=await b.newPage();
 const out=await page.evaluate(async (urls)=>{
  const frames=await Promise.all(urls.map(src=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=src;})));
  const xs=[[0,358,676,1024],[0,355,678,1024]];
  const ys=[[0,365,774,1143,1536],[0,372,738,1108,1536]];
  const labels=["噜噜","绒月","团团","绯绯","年糕","冰宝","小满","凛风"];
  const views=["正面","右侧","背面"],size=144;
  const sheet=document.createElement("canvas"); sheet.width=size*3; sheet.height=(size+22)*8;
  const ctx=sheet.getContext("2d");ctx.font="13px Microsoft YaHei, sans-serif";
  function mask(im,x,y,w,h,source) {
   const c=document.createElement("canvas");c.width=w;c.height=h;
   const c2=c.getContext("2d");c2.drawImage(im,x,y,w,h,0,0,w,h);
   const pix=c2.getImageData(0,0,w,h).data, a=new Uint8Array(w*h);
   const idx=(x,y)=>(y*w+x)*4;
   const median=(r,l,k)=>{let q=[];for(let i=l;i<l+8;i++)q.push(pix[idx(i,r)+k]);return q.sort((a,b)=>a-b)[3];};
   for(let j=2;j<h-3;j++){
    const left=[0,1,2].map(k=>median(j,2,k)),right=[0,1,2].map(k=>median(j,w-10,k));
    for(let i=2;i<w-2;i++){
     const p=idx(i,j),t=i/w;
     const dr=pix[p]-(source?left[0]*(1-t)+right[0]*t:202),
      dg=pix[p+1]-(source?left[1]*(1-t)+right[1]*t:194),
      db=pix[p+2]-(source?left[2]*(1-t)+right[2]*t:202);
     const d=Math.hypot(dr,dg,db), nearFloor=j/h>.91,
       cast=Math.max(dr,dg,db)-Math.min(dr,dg,db)<14;
     a[j*w+i]=d>(source?24:18)&&!(source&&nearFloor&&cast&&d<100)?1:0;
    }
   }
   // Components that would unreasonably shift scale are removed. A
   // separated leaf/accessory is preserved if near the main silhouette.
   let comps=[],used=new Uint8Array(a.length);
   for(let id=0;id<a.length;id++)if(a[id]&&!used[id]){
    let nodes=[id],loX=w,hiX=0,loY=h,hiY=0;used[id]=1;
    for(let f=0;f<nodes.length;f++){
     const k=nodes[f],xx=k%w,yy=(k/w)|0;loX=Math.min(loX,xx);hiX=Math.max(hiX,xx);loY=Math.min(loY,yy);hiY=Math.max(hiY,yy);
     for(const q of [xx>0?k-1:-1,xx<w-1?k+1:-1,k-w,k+w])if(a[q]&&!used[q]){used[q]=1;nodes.push(q);}
    }
    if(nodes.length>=25)comps.push({nodes,loX,hiX,loY,hiY});
   }
   comps.sort((a,b)=>b.nodes.length-a.nodes.length);
   if(!comps.length)throw Error("empty foreground");
   const m=comps[0],picked=comps.filter((u,i)=>!i || (
     u.nodes.length>m.nodes.length*.018&&u.loX>=m.loX-w*.13&&u.hiX<=m.hiX+w*.13&&u.loY>=m.loY-h*.13&&u.hiY<=m.hiY+h*.13));
   const xx=Math.min(...picked.map(n=>n.loX)),yy=Math.min(...picked.map(n=>n.loY)),
    width=Math.max(...picked.map(n=>n.hiX))-xx+1,height=Math.max(...picked.map(n=>n.hiY))-yy+1;
   const bitmap=new Uint8Array(w*h);for(const q of picked)for(const k of q.nodes)bitmap[k]=1;
   return {bitmap,width,height,w,xx,yy};
  }
  const scores=[];
  for(let id=0;id<8;id++)for(let v=0;v<3;v++){
   const group=id>>2,row=id%4;
   const ref=mask(frames[group],xs[group][v],ys[group][row],xs[group][v+1]-xs[group][v],ys[group][row+1]-ys[group][row],true);
   const w=frames[2].naturalWidth/6,h=frames[2].naturalHeight/4;
   if(!Number.isInteger(w)||!Number.isInteger(h))throw Error("expected 6 columns and 4 rows");
   const actual=mask(frames[2],(group*3+v)*w,row*h,w,h,false);
   const scaleHeight=Math.min(122,130/Math.max(ref.width/ref.height,actual.width/actual.height));
   function at(m,x,y){
    const p=Math.floor((x-size/2)/scaleHeight*m.height+m.width/2),q=Math.floor((y-11)/scaleHeight*m.height);
    return q>=0&&p>=0&&q<m.height&&p<m.width&&m.bitmap[(m.yy+q)*m.w+m.xx+p];
   }
   const im=ctx.createImageData(size,size);
   let overlap=0,union=0;
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let a=at(ref,x,y),b=at(actual,x,y);if(a||b)union++;if(a&&b)overlap++;
    let color=a&&b?[231,231,229]:a?[241,139,63]:b?[93,181,245]:[30,37,49];
    im.data.set([...color,255],(y*size+x)*4);
   }
   const score=overlap/Math.max(1,union);
   ctx.putImageData(im,v*size,id*(size+22));
   ctx.fillStyle="#151922";ctx.fillRect(v*size,id*(size+22)+size,size,22);
   ctx.fillStyle="#eee";ctx.fillText(labels[id]+" "+views[v]+" "+Math.round(score*100)+"%",v*size+7,id*(size+22)+size+15);
   scores.push({id,view:views[v],approximateIoU:+score.toFixed(3),widthChange:+((actual.width/actual.height)/(ref.width/ref.height)-1).toFixed(3)});
  }
  return {scores,png:sheet.toDataURL("image/png")};
 },["docs/roster-a.png","docs/roster-b.png",file].map(embed));
 mkdirSync(dirname(stem),{recursive:true});
 writeFileSync(stem+".png",Buffer.from(out.png.split(",")[1],"base64"));
 writeFileSync(stem+".json",JSON.stringify({note:"Approximate, threshold-dependent analysis. Neutral silhouettes only. Orange = reference only, blue = model only, white = overlap. Height-normalized with aspect ratio preserved.",source:file,mean:+(out.scores.reduce((s,r)=>s+r.approximateIoU,0)/24).toFixed(3),views:out.scores},null,2));
 console.log(stem+".json");
}finally{await b.close()}
